import AVFoundation
import CarPlay
import CoreLocation
import MapKit
import MapLibre
import UIKit

// Evpark's own navigation on the car screen: CarPlay's navigation category (com.apple.developer.carplay-maps; Evpark applied
// to Apple for it on 21 Dec 2026). Our map, the same OpenFreeMap map as on the phone, is drawn in the car's window; routes come
// from our route server (route.vardan.systems, Valhalla answering in OSRM format), and the guidance works like the phone's
// navigation in index.html: the same maneuver texts, voice timing, rerouting and speed camera warnings.
// Turn-by-turn guidance on the car screen is part of Evpark Plus (decision of 21 Dec 2026); the first 3 trips are free (21 Dec,
// so drivers and App Review can try it). Plus is never sold on the car screen (a CarPlay rule): the car only says where to turn it on.
// CarPlay hands a window to templateApplicationScene(_:didConnect:to:) only in apps with the navigation entitlement, so none
// of this runs in builds signed with App.entitlements or CarPlay.entitlements (EV charging). CarPlayNav.entitlements turns it on.

// MARK: - What the phone part of the app tells the car screen (written by EvparkCarPlugin)

struct NavPlace {
    let c: CLLocationCoordinate2D
    let name: String
    var at = 0.0
    var fields: [String: Any] { ["la": c.latitude, "lo": c.longitude, "n": name, "at": at] }

    init(_ c: CLLocationCoordinate2D, _ name: String) { self.c = c; self.name = name }

    init?(_ o: [String: Any]) {
        guard let la = o["la"] as? Double, let lo = o["lo"] as? Double, abs(la) <= 90, abs(lo) <= 180 else { return nil }
        self.init(CLLocationCoordinate2D(latitude: la, longitude: lo), String((o["n"] as? String ?? "").prefix(60)))
        at = o["at"] as? Double ?? 0
    }
}

enum CarState {
    static let defaults = UserDefaults.standard

    static func save(_ o: [String: Any]) {
        let d = defaults
        if let v = o["plus"] as? Bool { d.set(v, forKey: "evp.car.plus") }
        if let v = o["until"] as? NSNumber { d.set(v.doubleValue, forKey: "evp.car.until") }
        if let v = o["lang"] as? String, CarText.langs.contains(v) { d.set(v, forKey: "evp.car.lang") }
        if let v = o["pack"] as? String { d.set(v, forKey: "evp.car.pack") }
        if let v = o["packUntil"] as? NSNumber { d.set(v.doubleValue, forKey: "evp.car.packUntil") }
        if let v = o["voice"] as? String { d.set(v, forKey: "evp.car.voice") }
        if let v = o["speed"] as? String { d.set(v, forKey: "evp.car.speed") }
        if let v = o["mi"] as? Bool { d.set(v, forKey: "evp.car.mi") }
        if let v = o["ctry"] as? String, v.count == 2 { d.set(v, forKey: "evp.car.ctry") }
        if let v = o["askFav"] as? Bool { d.set(v, forKey: "evp.car.askFav") }
        if let v = o["cam"] as? Bool { d.set(v, forKey: "evp.car.cam") }
        if let v = o["navu"] as? String, v.hasPrefix("https://") { d.set(v, forKey: "evp.car.navu") }
        if let v = o["navk"] as? String, v == "valhalla" || v == "osrm" { d.set(v, forKey: "evp.car.navk") }
        if let v = o["nav"] as? String, v.count == 1 { d.set(v, forKey: "evp.car.nav") }
        if let v = o["recent"] as? [[String: Any]] {
            d.set(v.prefix(8).compactMap { NavPlace($0)?.fields }, forKey: "evp.car.recent")
        }
        if let v = o["favs"] as? [[String: Any]] {
            let favs: [[String: Any]] = v.prefix(50).compactMap { f in
                guard let la = (f["la"] as? NSNumber)?.doubleValue, let lo = (f["lo"] as? NSNumber)?.doubleValue else { return nil }
                return ["la": la, "lo": lo, "n": String((f["n"] as? String ?? "").prefix(60)), "op": String((f["op"] as? String ?? "").prefix(40))]
            }
            d.set(favs, forKey: "evp.car.favs")
            let saved = places("favs")
            let pending = places("pendingFavs").filter { x in !saved.contains { same($0.c, x.c) } }
            d.set(pending.map { $0.fields }, forKey: "evp.car.pendingFavs")
        }
    }

    static var pack: String {
        // The phone sends an empty pack once it knows Plus is over; without a network it keeps the last known one.
        let until = defaults.double(forKey: "evp.car.packUntil") / 1000
        guard until == 0 || Date().timeIntervalSince1970 < until else { return "" }
        return defaults.string(forKey: "evp.car.pack") ?? ""
    }

    /// Plus as the phone last saw it. The phone refreshes the end date whenever the app opens; a week of grace covers a renewal
    /// it has not seen yet.
    static var plus: Bool {
        guard defaults.bool(forKey: "evp.car.plus") else { return false }
        let until = defaults.double(forKey: "evp.car.until") / 1000
        return until <= 0 || Date().timeIntervalSince1970 < until + 7 * 86400
    }
    /// Trips a driver without Plus may guide on the car screen, so drivers (and App Review) can try it; counted on this phone
    static let freeTrips = 3
    static var freeLeft: Int { max(0, freeTrips - defaults.integer(forKey: "evp.car.free")) }
    /// The free trip under way. The car screen coming back during it (a loose cable) goes on with it: that is not another trip
    private static var free: (to: CLLocationCoordinate2D, at: Date)?
    private static func going(_ c: CLLocationCoordinate2D) -> Bool {
        guard let f = free else { return false }
        return NavRoute.m(f.to, c) < 50 && Date().timeIntervalSince(f.at) < 3 * 3600
    }
    static func places(_ key: String) -> [NavPlace] {
        (defaults.array(forKey: "evp.car." + key) as? [[String: Any]] ?? []).compactMap { NavPlace($0) }
    }
    static func remember(_ p: NavPlace) {
        var p = p
        p.at = Date().timeIntervalSince1970 * 1000
        let other = places("carRecent").filter { NavRoute.m($0.c, p.c) > 0 }
        defaults.set(([p] + Array(other.prefix(5))).map { $0.fields }, forKey: "evp.car.carRecent")
    }
    static func retarget(from old: CLLocationCoordinate2D, to c: CLLocationCoordinate2D) {
        if going(old), let f = free { free = (c, f.at) }
    }
    static func freeOver() { free = nil }
    /// Guidance may start: Plus, a free trip left, or the one under way
    static func mayGuide(to c: CLLocationCoordinate2D) -> Bool { plus || freeLeft > 0 || going(c) }
    /// Counts a free trip and returns its number, 1 to freeTrips (nil: still the same trip)
    static func useFree(to c: CLLocationCoordinate2D) -> Int? {
        if going(c) { return nil }
        free = (c, Date())
        let n = min(freeTrips, defaults.integer(forKey: "evp.car.free") + 1)
        defaults.set(n, forKey: "evp.car.free")
        return n
    }
    static var miles: Bool {
        if defaults.object(forKey: "evp.car.mi") != nil { return defaults.bool(forKey: "evp.car.mi") }
        return Locale.current.measurementSystem != .metric
    }
    static var feet: Bool { (defaults.string(forKey: "evp.car.ctry") ?? Locale.current.region?.identifier.lowercased() ?? "") == "us" }
    /// Speed camera warnings: on unless the driver switched the camera layer off on the phone.
    static var cams: Bool { defaults.object(forKey: "evp.car.cam") == nil || defaults.bool(forKey: "evp.car.cam") }
    /// The car screen's own mute button.
    static var muted: Bool {
        get { defaults.bool(forKey: "evp.car.mute") }
        set { defaults.set(newValue, forKey: "evp.car.mute") }
    }
    static var flat: Bool {
        get { defaults.bool(forKey: "evp.car.flat") }
        set { defaults.set(newValue, forKey: "evp.car.flat") }
    }

    private static func same(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Bool {
        abs(a.latitude - b.latitude) < 1e-4 && abs(a.longitude - b.longitude) < 1e-4
    }

    static func canAdd(_ c: CLLocationCoordinate2D) -> Bool {
        guard defaults.object(forKey: "evp.car.askFav") as? Bool != false else { return false }
        let all = places("favs") + places("pendingFavs")
        return all.count < (plus ? 50 : 3) && !all.contains { same($0.c, c) }
    }

    @MainActor static func addFavourite(_ p: NavPlace) {
        guard canAdd(p.c) else { return }
        defaults.set((places("pendingFavs") + [p]).map { $0.fields }, forKey: "evp.car.pendingFavs")
        CarLink.shared.listener?(CarLink.shared.guiding, "favourite")
    }

    static var favs: [(name: String, op: String, lat: Double, lon: Double)] {
        let saved = defaults.array(forKey: "evp.car.favs") as? [[String: Any]] ?? []
        return (places("pendingFavs").reversed().map { $0.fields } + saved).compactMap { f in
            guard let la = f["la"] as? Double, let lo = f["lo"] as? Double else { return nil }
            return (f["n"] as? String ?? "", f["op"] as? String ?? "", la, lo)
        }
    }
    static var routeURL: String { defaults.string(forKey: "evp.car.navu") ?? "https://route.vardan.systems" }
    static var routeKind: String { defaults.string(forKey: "evp.car.navk") ?? "valhalla" }
}

/// The phone and the car screen: the page hands its trip to the car screen, and the car screen says when it is guiding,
/// so the phone stays quiet (EvparkCarPlugin passes both ways).
@MainActor
final class CarLink {
    static let shared = CarLink()
    weak var nav: CarNav? { didSet { if let n = nav, n !== oldValue { listener?(guiding, "opened") } } }
    /// guiding, and why the car says so. "opened": the car screen came up, a trip already running on the phone is handed over.
    /// "ended": the trip was ended in the car, the phone ends it too. "arrived": the car has said so, the phone need not.
    var listener: ((Bool, String) -> Void)?
    var edited: ((NavPlace, NavPlace?) -> Void)?
    private(set) var guiding = false

    func set(_ on: Bool, _ why: String = "") {
        if why == "ended" || why == "arrived" { CarState.freeOver() }
        guard on != guiding else { return }
        guiding = on
        listener?(on, why)
    }

    /// A trip started on the phone (nil: the phone ended its trip). False when no car screen shows Evpark's navigation.
    func navigate(_ c: CLLocationCoordinate2D?, name: String, route: String?, at: Double, via: NavPlace?, edit: Bool, trip: String?) -> Bool {
        if c == nil { CarState.freeOver() }
        guard let n = nav else { return false }
        if let c = c {
            if edit && (trip == nil || trip != n.phoneTrip) { return true }
            n.phoneTrip = trip
            n.go(to: c, name: name, start: true, fromPhone: true, route: route, at: at, via: via, edit: edit)
        } else { n.phoneEnded() }
        return true
    }
}

// MARK: - Texts: the phone's navigation strings (from i18n.js) and the car screen's own

extension CarText {
    // English key: [tr, de, es, fr, it, pt, nl, pl, ru, ar, ko, zh, ja]; the same words as the phone's navigation
    static let nav: [String: [String]] = [
        "Fastest": ["En hızlı", "Am schnellsten", "Más rápida", "La plus rapide", "Più veloce", "Mais rápida", "Snelste", "Najszybsza", "Самый быстрый", "الأسرع", "가장 빠름", "最快", "最速"],
        "No": ["Hayır", "Nein", "No", "Non", "No", "Não", "Nee", "Nie", "Нет", "لا", "아니요", "不用", "いいえ"],
        "Add to favourites": ["Favorilere ekle", "Zu Favoriten hinzufügen", "Añadir a favoritos", "Ajouter aux favoris", "Aggiungi ai preferiti", "Adicionar aos favoritos", "Toevoegen aan favorieten", "Dodaj do ulubionych", "Добавить в избранное", "إضافة إلى المفضلة", "즐겨찾기에 추가", "加入最愛", "お気に入りに追加"],
        "Recentre": ["Ortala", "Zentrieren", "Centrar", "Recentrer", "Centra", "Centrar", "Centreren", "Wyśrodkuj", "По центру", "توسيط", "현재 위치로", "置中", "現在地"],
        "Search places": ["Yer ara", "Ort suchen", "Buscar lugar", "Rechercher un lieu", "Cerca luogo", "Procurar lugar", "Plaats zoeken", "Szukaj miejsca", "Поиск мест", "ابحث عن مكان", "장소 검색", "搜尋地點", "場所を検索"],
        "Recent places": ["Son yerler", "Letzte Orte", "Lugares recientes", "Lieux récents", "Luoghi recenti", "Locais recentes", "Recente plaatsen", "Ostatnie miejsca", "Недавние места", "الأماكن الأخيرة", "최근 장소", "最近地點", "最近の場所"],
        "Add stop": ["Durak ekle", "Zwischenstopp hinzufügen", "Añadir parada", "Ajouter un arrêt", "Aggiungi tappa", "Adicionar paragem", "Stop toevoegen", "Dodaj przystanek", "Добавить остановку", "إضافة محطة", "경유지 추가", "新增停靠點", "経由地を追加"],
        "Go here": ["Buraya git", "Hierhin fahren", "Ir aquí", "Y aller", "Vai qui", "Ir para aqui", "Hierheen rijden", "Jedź tutaj", "Ехать сюда", "الذهاب إلى هنا", "여기로 이동", "前往這裡", "ここへ行く"],
        "Remove stop": ["Durağı kaldır", "Stopp entfernen", "Quitar parada", "Supprimer l’arrêt", "Rimuovi tappa", "Remover paragem", "Stop verwijderen", "Usuń przystanek", "Убрать остановку", "إزالة المحطة", "경유지 삭제", "移除停靠點", "経由地を削除"],
        "Stop": ["Durak", "Zwischenstopp", "Parada", "Arrêt", "Tappa", "Paragem", "Stop", "Przystanek", "Остановка", "محطة", "경유지", "停靠點", "経由地"],
        "You have reached the stop": ["Durağa vardınız", "Sie haben den Zwischenstopp erreicht", "Has llegado a la parada", "Vous êtes à l’arrêt prévu", "Hai raggiunto la tappa", "Chegou à paragem", "Je bent bij de tussenstop", "Jesteś na przystanku", "Вы прибыли на остановку", "وصلت إلى المحطة", "경유지에 도착했습니다", "已抵達停靠點", "経由地に到着しました"],
        "Your destination is on the left": ["Varış noktanız solda", "Ihr Ziel ist links", "Tu destino está a la izquierda", "Votre destination est à gauche", "La destinazione è a sinistra", "O destino fica à esquerda", "Je bestemming ligt links", "Cel jest po lewej stronie", "Пункт назначения слева", "وجهتك على اليسار", "목적지는 왼쪽에 있습니다", "目的地在左側", "目的地は左側です"],
        "Your destination is on the right": ["Varış noktanız sağda", "Ihr Ziel ist rechts", "Tu destino está a la derecha", "Votre destination est à droite", "La destinazione è a destra", "O destino fica à direita", "Je bestemming ligt rechts", "Cel jest po prawej stronie", "Пункт назначения справа", "وجهتك على اليمين", "목적지는 오른쪽에 있습니다", "目的地在右側", "目的地は右側です"],
        "You have arrived": ["Varış noktasına ulaştınız", "Sie haben Ihr Ziel erreicht", "Has llegado a tu destino", "Vous êtes à destination", "Hai raggiunto la destinazione", "Chegou ao destino", "Je bent op je bestemming", "Jesteś na miejscu", "Вы прибыли", "لقد وصلت إلى وجهتك", "목적지에 도착했습니다", "你已抵達目的地", "目的地に到着しました"],
        "Start the route": ["Rotaya başlayın", "Route starten", "Inicia la ruta", "Démarrez l'itinéraire", "Inizia il percorso", "Inicie o percurso", "Start de route", "Rozpocznij trasę", "Начните движение по маршруту", "ابدأ المسار", "경로 안내를 시작합니다", "開始沿路線行駛", "ルート案内を開始します"],
        "At the roundabout, take exit %s": ["Dönel kavşakta %s. çıkıştan çıkın", "Im Kreisverkehr die %s. Ausfahrt nehmen", "En la rotonda, toma la salida %s", "Au rond-point, prenez la sortie %s", "Alla rotonda, prendi l'uscita %s", "Na rotunda, tome a saída %s", "Neem op de rotonde afslag %s", "Na rondzie zjedź %s. zjazdem", "На круговом движении — съезд %s", "في الدوار، اسلك المخرج %s", "회전교차로에서 %s번째 출구로 나가세요", "在圓環從第%s個出口駛出", "ロータリーで%s番目の出口を出てください"],
        "Enter the roundabout": ["Dönel kavşağa girin", "In den Kreisverkehr fahren", "Entra en la rotonda", "Entrez dans le rond-point", "Entra nella rotonda", "Entre na rotunda", "Rij de rotonde op", "Wjedź na rondo", "Въезжайте на круговое движение", "ادخل الدوار", "회전교차로에 진입하세요", "駛入圓環", "ロータリーに入ってください"],
        "Exit the roundabout": ["Dönel kavşaktan çıkın", "Den Kreisverkehr verlassen", "Sal de la rotonda", "Sortez du rond-point", "Esci dalla rotonda", "Saia da rotunda", "Verlaat de rotonde", "Zjedź z ronda", "Съезжайте с кругового движения", "اخرج من الدوار", "회전교차로를 빠져나가세요", "駛出圓環", "ロータリーを出てください"],
        "Keep left": ["Soldan devam edin", "Links halten", "Mantente a la izquierda", "Restez à gauche", "Tieni la sinistra", "Mantenha-se à esquerda", "Houd links aan", "Trzymaj się lewej strony", "Держитесь левее", "الزم اليسار", "왼쪽 방향을 유지하세요", "靠左行駛", "左方向です"],
        "Keep right": ["Sağdan devam edin", "Rechts halten", "Mantente a la derecha", "Restez à droite", "Tieni la destra", "Mantenha-se à direita", "Houd rechts aan", "Trzymaj się prawej strony", "Держитесь правее", "الزم اليمين", "오른쪽 방향을 유지하세요", "靠右行駛", "右方向です"],
        "Merge left": ["Soldan yola katılın", "Links einfädeln", "Incorpórate por la izquierda", "Insérez-vous par la gauche", "Immettiti a sinistra", "Entre na via pela esquerda", "Voeg links in", "Włącz się do ruchu z lewej strony", "Перестройтесь влево", "اندمج إلى اليسار", "왼쪽으로 합류하세요", "向左匯入", "左から合流してください"],
        "Merge right": ["Sağdan yola katılın", "Rechts einfädeln", "Incorpórate por la derecha", "Insérez-vous par la droite", "Immettiti a destra", "Entre na via pela direita", "Voeg rechts in", "Włącz się do ruchu z prawej strony", "Перестройтесь вправо", "اندمج إلى اليمين", "오른쪽으로 합류하세요", "向右匯入", "右から合流してください"],
        "Go straight on": ["Düz devam edin", "Geradeaus weiterfahren", "Sigue recto", "Continuez tout droit", "Prosegui dritto", "Siga em frente", "Ga rechtdoor", "Jedź prosto", "Двигайтесь прямо", "استمر للأمام", "직진하세요", "直行", "直進です"],
        "Take the ramp on the left": ["Soldaki bağlantı yoluna girin", "Links auf die Auffahrt fahren", "Toma el acceso de la izquierda", "Prenez la bretelle à gauche", "Prendi la rampa a sinistra", "Siga pelo acesso à esquerda", "Neem de oprit links", "Wjedź na łącznicę po lewej", "Поверните на въезд слева", "اسلك المنحدر على اليسار", "왼쪽 진입로로 들어가세요", "從左側匝道駛入", "左側の入口から入ってください"],
        "Take the ramp on the right": ["Sağdaki bağlantı yoluna girin", "Rechts auf die Auffahrt fahren", "Toma el acceso de la derecha", "Prenez la bretelle à droite", "Prendi la rampa a destra", "Siga pelo acesso à direita", "Neem de oprit rechts", "Wjedź na łącznicę po prawej", "Поверните на въезд справа", "اسلك المنحدر على اليمين", "오른쪽 진입로로 들어가세요", "從右側匝道駛入", "右側の入口から入ってください"],
        "Take the exit on the left": ["Soldaki çıkışı kullanın", "Links die Ausfahrt nehmen", "Toma la salida de la izquierda", "Prenez la sortie à gauche", "Prendi l'uscita a sinistra", "Saia pela saída à esquerda", "Neem de afrit links", "Zjedź zjazdem po lewej", "Сверните на съезд слева", "اسلك المخرج على اليسار", "왼쪽 출구로 나가세요", "從左側出口駛出", "左側の出口を出てください"],
        "Take the exit on the right": ["Sağdaki çıkışı kullanın", "Rechts die Ausfahrt nehmen", "Toma la salida de la derecha", "Prenez la sortie à droite", "Prendi l'uscita a destra", "Saia pela saída à direita", "Neem de afrit rechts", "Zjedź zjazdem po prawej", "Сверните на съезд справа", "اسلك المخرج على اليمين", "오른쪽 출구로 나가세요", "從右側出口駛出", "右側の出口を出てください"],
        "At the end of the road, turn left": ["Yolun sonunda sola dönün", "Am Ende der Straße links abbiegen", "Al final de la calle, gira a la izquierda", "Au bout de la route, tournez à gauche", "Alla fine della strada, svolta a sinistra", "No fim da estrada, vire à esquerda", "Sla aan het einde van de weg linksaf", "Na końcu drogi skręć w lewo", "В конце дороги поверните налево", "في نهاية الطريق، انعطف يسارًا", "길 끝에서 좌회전하세요", "在道路盡頭左轉", "突き当たりを左折です"],
        "At the end of the road, turn right": ["Yolun sonunda sağa dönün", "Am Ende der Straße rechts abbiegen", "Al final de la calle, gira a la derecha", "Au bout de la route, tournez à droite", "Alla fine della strada, svolta a destra", "No fim da estrada, vire à direita", "Sla aan het einde van de weg rechtsaf", "Na końcu drogi skręć w prawo", "В конце дороги поверните направо", "في نهاية الطريق، انعطف يمينًا", "길 끝에서 우회전하세요", "在道路盡頭右轉", "突き当たりを右折です"],
        "Make a U-turn": ["U dönüşü yapın", "Wenden", "Cambia de sentido", "Faites demi-tour", "Fai inversione a U", "Faça inversão de marcha", "Keer om", "Zawróć", "Развернитесь", "استدر للخلف", "유턴하세요", "迴轉", "Uターンしてください"],
        "Turn sharp left": ["Keskin sola dönün", "Scharf links abbiegen", "Gira bruscamente a la izquierda", "Tournez franchement à gauche", "Svolta decisamente a sinistra", "Vire acentuadamente à esquerda", "Sla scherp linksaf", "Skręć ostro w lewo", "Резко поверните налево", "انعطف بحدة إلى اليسار", "왼쪽으로 급하게 꺾으세요", "向左急轉", "大きく左方向です"],
        "Turn sharp right": ["Keskin sağa dönün", "Scharf rechts abbiegen", "Gira bruscamente a la derecha", "Tournez franchement à droite", "Svolta decisamente a destra", "Vire acentuadamente à direita", "Sla scherp rechtsaf", "Skręć ostro w prawo", "Резко поверните направо", "انعطف بحدة إلى اليمين", "오른쪽으로 급하게 꺾으세요", "向右急轉", "大きく右方向です"],
        "Turn slightly left": ["Hafif sola dönün", "Leicht links abbiegen", "Gira ligeramente a la izquierda", "Tournez légèrement à gauche", "Svolta leggermente a sinistra", "Vire ligeiramente à esquerda", "Sla flauw linksaf", "Skręć lekko w lewo", "Плавно поверните налево", "انعطف قليلًا إلى اليسار", "왼쪽으로 살짝 꺾으세요", "微向左轉", "斜め左方向です"],
        "Turn slightly right": ["Hafif sağa dönün", "Leicht rechts abbiegen", "Gira ligeramente a la derecha", "Tournez légèrement à droite", "Svolta leggermente a destra", "Vire ligeiramente à direita", "Sla flauw rechtsaf", "Skręć lekko w prawo", "Плавно поверните направо", "انعطف قليلًا إلى اليمين", "오른쪽으로 살짝 꺾으세요", "微向右轉", "斜め右方向です"],
        "Turn left": ["Sola dönün", "Links abbiegen", "Gira a la izquierda", "Tournez à gauche", "Svolta a sinistra", "Vire à esquerda", "Sla linksaf", "Skręć w lewo", "Поверните налево", "انعطف يسارًا", "좌회전하세요", "左轉", "左折です"],
        "Turn right": ["Sağa dönün", "Rechts abbiegen", "Gira a la derecha", "Tournez à droite", "Svolta a destra", "Vire à direita", "Sla rechtsaf", "Skręć w prawo", "Поверните направо", "انعطف يمينًا", "우회전하세요", "右轉", "右折です"],
        "Then %s": ["Ardından %s", "Dann %s", "Después, %s", "Puis %s", "Poi %s", "Depois, %s", "Daarna: %s", "Następnie %s", "Затем %s", "ثم %s", "그다음 %s", "然後%s", "その先、%s"],
        "In %s, %s": ["%s sonra %s", "In %s %s", "En %s, %s", "Dans %s, %s", "Tra %s, %s", "Daqui a %s, %s", "Over %s, %s", "Za %s %s", "Через %s %s", "بعد %s، %s", "%s 앞에서 %s", "%s後，%s", "%s先、%s"],
        "%s metres": ["%s metre", "%s Metern", "%s metros", "%s mètres", "%s metri", "%s metros", "%s meter", "%s metrów", "%s метров", "%s متر", "%s미터", "%s公尺", "%sメートル"],
        "%s kilometres": ["%s kilometre", "%s Kilometern", "%s kilómetros", "%s kilomètres", "%s chilometri", "%s quilómetros", "%s kilometer", "%s kilometry", "%s километра", "%s كيلومتر", "%s킬로미터", "%s公里", "%sキロ"],
        "%s yards": ["%s yarda", "%s Yards", "%s yardas", "%s yards", "%s iarde", "%s jardas", "%s yard", "%s jardów", "%s ярдов", "%s ياردة", "%s야드", "%s碼", "%sヤード"],
        "%s miles": ["%s mil", "%s Meilen", "%s millas", "%s miles", "%s miglia", "%s milhas", "%s mijl", "%s mili", "%s мили", "%s ميل", "%s마일", "%s英里", "%sマイル"],
        "Speed camera": ["Hız kamerası", "Blitzer", "Radar", "Radar", "Autovelox", "Radar", "Flitspaal", "Fotoradar", "Камера", "كاميرا سرعة", "과속 단속 카메라", "測速照相", "オービス"],
        "Speed camera ahead": ["İleride hız kamerası var", "Achtung, Blitzer voraus", "Radar más adelante", "Radar en approche", "Autovelox più avanti", "Radar à frente", "Flitspaal verderop", "Uwaga, fotoradar", "Впереди камера", "كاميرا سرعة أمامك", "전방에 과속 단속 카메라가 있습니다", "前方有測速照相", "この先、オービスがあります"],
        "Speed limit %s": ["Hız sınırı %s", "Tempolimit %s", "Límite de velocidad %s", "Vitesse limitée à %s", "Limite di velocità %s", "Limite de velocidade %s", "Maximumsnelheid %s", "Ograniczenie prędkości %s", "Ограничение скорости %s", "الحد الأقصى للسرعة %s", "제한 속도 %s", "速限 %s", "制限速度%s"],
        "Rerouting…": ["Rota yeniden hesaplanıyor…", "Route wird neu berechnet …", "Recalculando la ruta…", "Recalcul de l'itinéraire…", "Ricalcolo del percorso…", "A recalcular o percurso…", "Route wordt herberekend…", "Wyznaczam nową trasę…", "Перестраиваю маршрут…", "جارٍ إعادة حساب المسار…", "경로를 다시 찾는 중…", "正在重新規劃路線…", "ルートを再検索しています…"],
        "Could not get a route. Check your connection and try again.": ["Rota alınamadı. Bağlantınızı kontrol edip yeniden deneyin.", "Keine Route gefunden. Prüfen Sie die Verbindung und versuchen Sie es noch einmal.", "No se pudo obtener la ruta. Revisa la conexión e inténtalo de nuevo.", "Impossible d'obtenir l'itinéraire. Vérifiez la connexion et réessayez.", "Impossibile ottenere il percorso. Controlla la connessione e riprova.", "Não foi possível obter o percurso. Verifique a ligação e tente novamente.", "Geen route gevonden. Controleer je verbinding en probeer het opnieuw.", "Nie udało się wyznaczyć trasy. Sprawdź połączenie i spróbuj ponownie.", "Не удалось построить маршрут. Проверьте подключение и попробуйте снова.", "تعذّر الحصول على مسار. تحقّق من الاتصال وحاول مرة أخرى.", "경로를 가져오지 못했습니다. 연결을 확인하고 다시 시도하세요.", "無法取得路線，請檢查網路後再試一次。", "ルートを取得できませんでした。接続を確認して、もう一度お試しください。"],
        "Evpark cannot guide this route yet. Your map app can.": ["Evpark bu rotada henüz yol tarifi veremiyor; harita uygulamanız verebilir.", "Für diese Route kann Evpark noch nicht navigieren, Ihre Karten-App schon.", "Evpark aún no puede guiarte en esta ruta; tu app de mapas sí.", "Evpark ne peut pas encore vous guider sur cet itinéraire ; votre app de cartes, si.", "Evpark non può ancora guidarti su questo percorso; la tua app di mappe sì.", "A Evpark ainda não consegue guiá-lo neste percurso; a sua app de mapas consegue.", "Evpark kan je op deze route nog niet de weg wijzen; je kaarten-app wel.", "Evpark nie poprowadzi jeszcze tą trasą; Twoja aplikacja z mapami tak.", "Evpark пока не может вести по этому маршруту, а ваше приложение с картами может.", "لا يستطيع Evpark إرشادك في هذا المسار بعد، لكن تطبيق الخرائط لديك يستطيع.", "Evpark는 아직 이 경로를 안내할 수 없습니다. 지도 앱에서는 가능합니다.", "Evpark 目前還無法為這條路線導航，你的地圖 App 可以。", "このルートはまだEvparkで案内できません。地図アプリなら案内できます。"],
        "Open in %s": ["%s ile aç", "In %s öffnen", "Abrir en %s", "Ouvrir dans %s", "Apri in %s", "Abrir no %s", "Openen in %s", "Otwórz w %s", "Открыть в %s", "افتح في %s", "%s에서 열기", "在 %s 開啟", "%sで開く"],
        "End": ["Bitir", "Beenden", "Finalizar", "Terminer", "Termina", "Terminar", "Stoppen", "Zakończ", "Завершить", "إنهاء", "종료", "結束", "終了"],
        "Waiting for GPS…": ["GPS bekleniyor…", "Warte auf GPS …", "Esperando al GPS…", "En attente du GPS…", "In attesa del GPS…", "A aguardar o GPS…", "Wachten op gps…", "Czekam na GPS…", "Ожидание GPS…", "بانتظار GPS…", "GPS 신호를 기다리는 중…", "正在等待 GPS…", "GPSを待っています…"],
        "%s without traffic": ["trafiksiz %s", "%s ohne Verkehr", "%s sin tráfico", "%s hors trafic", "%s senza traffico", "%s sem trânsito", "%s zonder verkeer", "%s bez korków", "%s без пробок", "%s دون ازدحام", "%s(교통 미반영)", "%s（未計路況）", "%s（渋滞考慮なし）"],
        "min": ["dk", "Min.", "min", "min", "min", "min", "min", "min", "мин", "د", "분", "分", "分"],
        "h": ["sa", "Std.", "h", "h", "h", "h", "u", "godz.", "ч", "س", "시간", "小時", "時間"],
        "Favourites": ["Favoriler", "Favoriten", "Favoritos", "Favoris", "Preferiti", "Favoritos", "Favorieten", "Ulubione", "Избранное", "المفضلة", "즐겨찾기", "收藏", "お気に入り"],
        "Chargers": ["Şarj noktaları", "Ladepunkte", "Cargadores", "Bornes", "Colonnine", "Carregadores", "Laadpunten", "Ładowarki", "Зарядки", "الشواحن", "충전소", "充電站", "充電スポット"],
        "Cancel": ["Vazgeç", "Abbrechen", "Cancelar", "Annuler", "Annulla", "Cancelar", "Annuleren", "Anuluj", "Отмена", "إلغاء", "취소", "取消", "キャンセル"],
        "Start": ["Başla", "Los geht's", "Empezar", "Commencer", "Inizia", "Começar", "Beginnen", "Zaczynamy", "Начать", "ابدأ", "시작하기", "開始", "はじめる"],
        "Route": ["Rota", "Route", "Ruta", "Itinéraire", "Percorso", "Rota", "Route", "Trasa", "Маршрут", "المسار", "경로", "路線", "ルート"],
        // The car screen only (written for it, 21 Dec 2026)
        "Navigation on the car screen comes with Evpark Plus.": ["Araç ekranında navigasyon Evpark Plus’a dahildir.", "Die Navigation auf dem Autodisplay gehört zu Evpark Plus.", "La navegación en la pantalla del coche forma parte de Evpark Plus.", "La navigation sur l’écran de la voiture fait partie d’Evpark Plus.", "La navigazione sullo schermo dell’auto fa parte di Evpark Plus.", "A navegação no ecrã do carro faz parte do Evpark Plus.", "Navigatie op het autoscherm hoort bij Evpark Plus.", "Nawigacja na ekranie samochodu jest częścią Evpark Plus.", "Навигация на экране автомобиля входит в Evpark Plus.", "التنقل على شاشة السيارة جزء من Evpark Plus.", "차량 화면 내비게이션은 Evpark Plus에 포함됩니다.", "車機螢幕導航包含在 Evpark Plus 中。", "車の画面でのナビは Evpark Plus に含まれます。"],
        // The first trips without Plus (21 Dec 2026: drivers and the App Review can try guidance in the car)
        "Free trip %s of %s": ["Ücretsiz yolculuk: %s/%s", "Kostenlose Fahrt %s von %s", "Viaje gratis %s de %s", "Trajet gratuit %s sur %s", "Viaggio gratuito %s di %s", "Viagem gratuita %s de %s", "Gratis rit %s van %s", "Darmowa trasa %s z %s", "Бесплатная поездка %s из %s", "رحلة مجانية %s من %s", "무료 주행 %s/%s", "免費導航 %s/%s", "無料ナビ %s/%s"],
        "You have used the 3 free trips on the car screen.": ["Araç ekranındaki 3 ücretsiz yolculuğu kullandınız.", "Sie haben die 3 kostenlosen Fahrten auf dem Autodisplay genutzt.", "Has usado los 3 viajes gratis en la pantalla del coche.", "Vous avez utilisé les 3 trajets gratuits sur l’écran de la voiture.", "Hai usato i 3 viaggi gratuiti sullo schermo dell’auto.", "Já usou as 3 viagens gratuitas no ecrã do carro.", "Je hebt de 3 gratis ritten op het autoscherm gebruikt.", "Wykorzystano 3 darmowe trasy na ekranie samochodu.", "Вы использовали 3 бесплатные поездки на экране автомобиля.", "لقد استخدمت الرحلات المجانية الثلاث على شاشة السيارة.", "차량 화면의 무료 주행 3회를 모두 사용했습니다.", "您已用完車機螢幕上的 3 次免費導航。", "車の画面での無料ナビ3回を使い切りました。"],
    ]
}

enum NavText {
    static let tts = ["en": "en-GB", "tr": "tr-TR", "de": "de-DE", "es": "es-ES", "fr": "fr-FR", "it": "it-IT", "pt": "pt-PT",
                      "nl": "nl-NL", "pl": "pl-PL", "ru": "ru-RU", "ar": "ar-SA", "ko": "ko-KR", "zh": "zh-TW", "ja": "ja-JP"]
    static var voiceLang: String { CarText.lang == "en" && CarState.feet ? "en-US" : tts[CarText.lang] ?? "en-GB" }

    /// What to do at a maneuver (navTxt in index.html; the road's name is shown, not spoken)
    static func instruction(_ s: NavStep) -> String {
        let t = s.type, m = s.mod, L = m.contains("left"), R = m.contains("right")
        if t == "arrive" { return CarText.t(L ? "Your destination is on the left" : R ? "Your destination is on the right" : "You have arrived") }
        if t == "depart" { return CarText.t("Start the route") }
        if t == "roundabout" || t == "rotary" { return s.exit > 0 ? CarText.t("At the roundabout, take exit %s", s.exit) : CarText.t("Enter the roundabout") }
        if t == "exit roundabout" || t == "exit rotary" { return CarText.t("Exit the roundabout") }
        if t == "fork" { return CarText.t(L ? "Keep left" : "Keep right") }
        if t == "merge" { return CarText.t(L ? "Merge left" : R ? "Merge right" : "Go straight on") }
        if t == "on ramp" { return CarText.t(L ? "Take the ramp on the left" : "Take the ramp on the right") }
        if t == "off ramp" { return CarText.t(L ? "Take the exit on the left" : "Take the exit on the right") }
        if t == "end of road" { return CarText.t(L ? "At the end of the road, turn left" : "At the end of the road, turn right") }
        switch m {
        case "uturn": return CarText.t("Make a U-turn")
        case "sharp left": return CarText.t("Turn sharp left")
        case "sharp right": return CarText.t("Turn sharp right")
        case "slight left": return CarText.t(t == "turn" ? "Turn slightly left" : "Keep left")
        case "slight right": return CarText.t(t == "turn" ? "Turn slightly right" : "Keep right")
        case "left": return CarText.t("Turn left")
        case "right": return CarText.t("Turn right")
        default: return CarText.t("Go straight on")
        }
    }

    /// A picture of exactly the size CarPlay shows it at. A bare symbol is drawn by the car's own rules: the next maneuver's
    /// arrow came out 3 points tall, the speed camera black and cut off by its circle.
    static func picture(_ img: UIImage, side: CGFloat, on back: UIColor? = nil) -> UIImage {
        let f = UIGraphicsImageRendererFormat()
        f.scale = 3
        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: f).image { _ in
            if let b = back { b.setFill(); UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: side, height: side)).fill() }
            let room = back == nil ? side : side * 0.56, k = min(room / max(1, img.size.width), room / max(1, img.size.height))
            let w = img.size.width * k, h = img.size.height * k
            img.draw(in: CGRect(x: (side - w) / 2, y: (side - h) / 2, width: w, height: h))
        }.withRenderingMode(.alwaysOriginal)
    }

    /// The maneuver's picture on the guidance card: 50 points for the maneuver ahead, 18 for the one after it
    static func symbol(_ s: NavStep, side: CGFloat) -> UIImage {
        let name: String
        switch (s.type, s.mod) {
        case ("arrive", _), ("stop", _): name = "mappin.and.ellipse"
        case (_, "uturn"): name = "arrow.uturn.left"
        case ("roundabout", _), ("rotary", _), ("exit roundabout", _), ("exit rotary", _): name = "arrow.triangle.turn.up.right.circle"
        case ("merge", _): name = "arrow.merge"
        case (_, "sharp left"): name = "arrow.turn.down.left"
        case (_, "sharp right"): name = "arrow.turn.down.right"
        case (_, "left"): name = "arrow.turn.up.left"
        case (_, "right"): name = "arrow.turn.up.right"
        case (_, "slight left"): name = "arrow.up.left"
        case (_, "slight right"): name = "arrow.up.right"
        default: name = "arrow.up"
        }
        let cfg = UIImage.SymbolConfiguration(pointSize: 40, weight: .bold)
        let img = UIImage(systemName: name, withConfiguration: cfg) ?? UIImage(systemName: "arrow.up", withConfiguration: cfg) ?? UIImage()
        return picture(img.withTintColor(.white, renderingMode: .alwaysOriginal), side: side)
    }

    /// Lower-cases the first letter, for an instruction in the middle of a sentence ("In 300 metres, turn left")
    static func lc(_ t: String) -> String {
        guard let f = t.first else { return t }
        return String(f).lowercased(with: Locale(identifier: voiceLang)) + t.dropFirst()
    }

    /// Numbers as the app's language writes them, with the digits the page uses in every language (0 to 9)
    static var numbers: Locale { Locale(identifier: voiceLang + "@numbers=latn") }

    static func fx(_ v: Double, _ digits: Int) -> String {
        let f = NumberFormatter()
        f.locale = numbers
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = digits
        return f.string(from: NSNumber(value: v)) ?? String(v)
    }

    /// Spoken distances (navVd in index.html): metres (2 km once, on fast roads), or yards and miles where the map uses miles
    static func spoken(_ m: Double) -> String {
        if CarState.miles {
            let y = m * 1.09361
            if y < 450 { return CarText.t("%s yards", max(50, Int((y / 50).rounded()) * 50)) }
            return CarText.t("%s miles", fx((m / 160.934).rounded() / 10, 1))
        }
        if m >= 1750 { return CarText.t("%s kilometres", 2) }
        let r = m < 100 ? max(10, Int((m / 10).rounded()) * 10) : Int((m / (m < 1000 ? 50 : 100)).rounded()) * (m < 1000 ? 50 : 100)
        return CarText.t("%s metres", r)
    }

    /// Distances for the guidance card and the trip estimates; CarPlay writes them out in the car's language
    static func measure(_ m: Double) -> Measurement<UnitLength> {
        if CarState.miles {
            let mi = m / 1609.344
            if mi < 0.1 {
                return CarState.feet ? Measurement(value: max(10, (m * 3.28084 / 10).rounded() * 10), unit: UnitLength.feet)
                    : Measurement(value: max(10, (m * 1.09361 / 10).rounded() * 10), unit: UnitLength.yards)
            }
            return Measurement(value: (mi * 10).rounded() / 10, unit: UnitLength.miles)
        }
        if m < 1000 { return Measurement(value: max(10, (m / 10).rounded() * 10), unit: UnitLength.meters) }
        return Measurement(value: (m / 100).rounded() / 10, unit: UnitLength.kilometers)
    }

    /// A short distance for a list row: "850 m", "4.2 km", "0.8 mi"
    static func short(_ km: Double) -> String {
        if CarState.miles { return fx((km / 1.609344 * 10).rounded() / 10, 1) + " mi" }
        return km < 1 ? "\(Int((km * 1000).rounded())) m" : fx((km * 10).rounded() / 10, 1) + " km"
    }

    /// Minutes as on the phone (fmtMin): "25 min", "1 h 10 min"
    static func minutes(_ s: Double) -> String {
        let total = max(1, Int((s / 60).rounded()))
        if total < 60 { return "\(total) " + CarText.t("min") }
        return "\(total / 60) " + CarText.t("h") + (total % 60 > 0 ? " \(total % 60) " + CarText.t("min") : "")
    }
}

// MARK: - Routes (navParse, navSnap and navCamsFit in index.html)

struct NavStep {
    var at: Double
    let type: String, mod: String, exit: Int, name: String, ref: String, dur: Double
}

struct NavRoute {
    let id = UUID()
    let co: [CLLocationCoordinate2D]
    let cum: [Double]
    let st: [NavStep]
    let dist: Double
    let stopIndex: Int

    var duration: Double { time(from: 0, to: dist) }

    func approach(_ step: Int, _ si: Int, _ along: Double, _ speed: Double) -> Double {
        let s = st[step], near: Double = speed > 25 ? 700 : speed > 14 ? 350 : 160
        if s.at - along < near, !["arrive", "depart", "new name"].contains(s.type), s.mod != "straight",
           s.type != "continue" || ["left", "right", "uturn"].contains(where: { s.mod.contains($0) }) { return 1 }
        let end = along + max(150, speed * 10)
        var i = si, prev: Double?, sum = 0.0
        while i + 1 < co.count && cum[i] < end {
            defer { i += 1 }
            if cum[i + 1] - cum[i] < 5 { continue }
            let b = Self.bearing(co[i], co[i + 1])
            if let last = prev { sum += abs((b - last + 540).truncatingRemainder(dividingBy: 360) - 180) }
            prev = b
        }
        return sum > 40 ? 0.6 : 0
    }

    /// Metres between two points (the same short-distance sum as nvM in index.html)
    static func m(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Double {
        let x = (b.longitude - a.longitude) * cos((a.latitude + b.latitude) * .pi / 360), y = b.latitude - a.latitude
        return sqrt(x * x + y * y) * 111195
    }

    static func bearing(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Double {
        let k = Double.pi / 180
        let y = sin((b.longitude - a.longitude) * k) * cos(b.latitude * k)
        let x = cos(a.latitude * k) * sin(b.latitude * k) - sin(a.latitude * k) * cos(b.latitude * k) * cos((b.longitude - a.longitude) * k)
        return (atan2(y, x) / k + 360).truncatingRemainder(dividingBy: 360)
    }

    static func polyline(_ s: String, _ f: Double) -> [CLLocationCoordinate2D] {
        let b = Array(s.utf8)
        var i = 0, la = 0, lo = 0, out: [CLLocationCoordinate2D] = []
        while i < b.count {
            var r = [0, 0]
            for j in 0..<2 {
                var sh = 0, v = 0, c = 32
                while c >= 32 && i < b.count { c = Int(b[i]) - 63; i += 1; v |= (c & 31) << sh; sh += 5 }
                r[j] = (v & 1) != 0 ? ~(v >> 1) : v >> 1
            }
            la += r[0]; lo += r[1]
            out.append(CLLocationCoordinate2D(latitude: Double(la) / f, longitude: Double(lo) / f))
        }
        return out
    }

    static func num(_ a: Any?) -> Double? { (a as? NSNumber)?.doubleValue }

    /// A route with its maneuvers placed along the line: st[i].at is how far along the route maneuver i is
    static func parse(_ json: Any, kind: String, via: NavPlace?) -> NavRoute? {
        guard let o = json as? [String: Any], let r = (o["routes"] as? [[String: Any]])?.first else { return nil }
        var co: [CLLocationCoordinate2D] = []
        if let g = r["geometry"] as? [String: Any], let cs = g["coordinates"] as? [[Double]] {
            co = cs.compactMap { $0.count >= 2 ? CLLocationCoordinate2D(latitude: $0[1], longitude: $0[0]) : nil }
        } else if let s = r["geometry"] as? String {
            co = polyline(s, kind == "valhalla" ? 1e6 : 1e5)
        }
        guard co.count >= 2 else { return nil }
        var cum = [0.0]
        for i in 1..<co.count { cum.append(cum[i - 1] + m(co[i - 1], co[i])) }
        let tot = cum[cum.count - 1], rd = num(r["distance"]) ?? 0, sc = rd > 0 ? tot / rd : 1
        var S = 0.0, p = 0, stopIndex = -1, st: [NavStep] = []
        let legs = r["legs"] as? [[String: Any]] ?? []
        for (index, lg) in legs.enumerated() {
            for s in lg["steps"] as? [[String: Any]] ?? [] {
                let mv = s["maneuver"] as? [String: Any] ?? [:]
                let e = S * sc
                var bi = -1, bd = 1e9
                while p < co.count - 1 && cum[p] < e - 400 { p += 1 }
                var loc: CLLocationCoordinate2D?
                if let l = mv["location"] as? [Double], l.count >= 2 { loc = CLLocationCoordinate2D(latitude: l[1], longitude: l[0]) }
                var k = p
                while k < co.count && cum[k] <= e + 400 {
                    let d = loc.map { m(co[k], $0) } ?? abs(cum[k] - e)
                    if d < bd || (d == bd && bi >= 0 && abs(cum[k] - e) < abs(cum[bi] - e)) { bd = d; bi = k }
                    k += 1
                }
                var a = bi < 0 ? min(e, tot) : cum[bi]
                if let last = st.last, a < last.at { a = last.at }
                S += num(s["distance"]) ?? 0
                var type = mv["type"] as? String ?? "turn"
                if type == "arrive" && index + 1 < legs.count {
                    guard index == 0, let via = via, let loc = loc, bi >= 0,
                          m(loc, via.c) <= 500, m(co[bi], via.c) <= 500 else { return nil }
                    stopIndex = bi
                    type = "stop"
                }
                st.append(NavStep(at: a, type: type, mod: mv["modifier"] as? String ?? "",
                                  exit: Int(num(mv["exit"]) ?? 0), name: s["name"] as? String ?? "", ref: s["ref"] as? String ?? "",
                                  dur: num(s["duration"]) ?? 0))
            }
        }
        if st.last?.type != "arrive" { st.append(NavStep(at: tot, type: "arrive", mod: "", exit: 0, name: "", ref: "", dur: 0)) }
        if via != nil && stopIndex < 0 { return nil }
        return NavRoute(co: co, cum: cum, st: st, dist: tot, stopIndex: stopIndex)
    }

    struct Snap {
        var d = 1e9, i = 0, at = 0.0
        var c = CLLocationCoordinate2D()
        var b = 0.0
    }

    /// Where you are on the route: the nearest point of the line just around the last one, or anywhere when you have left it
    func snap(_ p: CLLocationCoordinate2D, from si: Int, legStart: Int, pending: Bool, upTo lim: Double) -> Snap {
        let end = pending ? stopIndex : co.count - 1
        if end == 0 { return Snap(d: NavRoute.m(p, co[0]), c: co[0]) }
        var best = Snap(c: p)
        let kx = cos(p.latitude * .pi / 180) * 111195
        func scan(_ a: Int, _ lim: Double) {
            var i = a
            while i < end && cum[i] <= lim {
                let A = co[i], B = co[i + 1]
                let ax = (A.longitude - p.longitude) * kx, ay = (A.latitude - p.latitude) * 111195
                let dx = (B.longitude - A.longitude) * kx, dy = (B.latitude - A.latitude) * 111195
                let L = dx * dx + dy * dy, t = L > 0 ? max(0, min(1, -(ax * dx + ay * dy) / L)) : 0
                let d = sqrt(pow(ax + t * dx, 2) + pow(ay + t * dy, 2))
                if d < best.d {
                    best = Snap(d: d, i: i, at: cum[i] + t * (cum[i + 1] - cum[i]),
                                c: CLLocationCoordinate2D(latitude: A.latitude + t * (B.latitude - A.latitude), longitude: A.longitude + t * (B.longitude - A.longitude)),
                                b: NavRoute.bearing(A, B))
                }
                i += 1
            }
        }
        scan(max(legStart, si - 2), lim)
        if best.d > 100 { scan(legStart, .infinity) }
        return best
    }

    /// Driving time between two points of the route, from the time of each step (navRemT in index.html)
    func time(from a0: Double, to b0: Double) -> Double {
        var t = 0.0
        for i in 0..<st.count {
            let a = st[i].at, b = i + 1 < st.count ? st[i + 1].at : dist
            let lo = max(a, a0), hi = min(b, b0)
            if hi > lo && b > a { t += st[i].dur * (hi - lo) / (b - a) }
        }
        return t
    }

    /// Speed cameras on the route; two within 100 m of each other (two on one pole) are one warning
    func cams(_ list: [(Double, Double, String)]) -> [(at: Double, ms: String, c: CLLocationCoordinate2D)] {
        var lo0 = 180.0, la0 = 90.0, lo1 = -180.0, la1 = -90.0
        for q in co { lo0 = min(lo0, q.longitude); la0 = min(la0, q.latitude); lo1 = max(lo1, q.longitude); la1 = max(la1, q.latitude) }
        var out: [(at: Double, ms: String, c: CLLocationCoordinate2D)] = []
        for (la, lo, ms) in list {
            if lo < lo0 - 0.01 || lo > lo1 + 0.01 || la < la0 - 0.01 || la > la1 + 0.01 { continue }
            let kx = cos(la * .pi / 180) * 111195
            var best = 1e9, at = 0.0
            for i in 0..<(co.count - 1) {
                let A = co[i], B = co[i + 1]
                if min(A.longitude, B.longitude) - lo > 0.004 || lo - max(A.longitude, B.longitude) > 0.004
                    || min(A.latitude, B.latitude) - la > 0.003 || la - max(A.latitude, B.latitude) > 0.003 { continue }
                let ax = (A.longitude - lo) * kx, ay = (A.latitude - la) * 111195
                let dx = (B.longitude - A.longitude) * kx, dy = (B.latitude - A.latitude) * 111195
                let L = dx * dx + dy * dy, t = L > 0 ? max(0, min(1, -(ax * dx + ay * dy) / L)) : 0
                let d = sqrt(pow(ax + t * dx, 2) + pow(ay + t * dy, 2))
                if d < best { best = d; at = cum[i] + t * (cum[i + 1] - cum[i]) }
            }
            if best < 25 { out.append((at, ms, CLLocationCoordinate2D(latitude: la, longitude: lo))) }
        }
        out.sort { $0.at < $1.at }
        var merged: [(at: Double, ms: String, c: CLLocationCoordinate2D)] = []
        for c in out {
            if let p = merged.last, c.at - p.at < 100 {
                if p.ms.isEmpty { merged[merged.count - 1].ms = c.ms }
                continue
            }
            merged.append(c)
        }
        return merged
    }
}

enum NavError: Error { case noRoute, failed }

enum NavRouter {
    /// A route from our server with an optional stop. noRoute: the server's map does not cover this trip (a 4xx answer, or a route that ends more than 500 m short).
    static func request(from: CLLocationCoordinate2D, to: CLLocationCoordinate2D, heading: Double?, via: NavPlace?, alternatives: Bool = false, wide: Bool = false, done: @escaping (Result<[NavRoute], NavError>) -> Void) {
        let base = CarState.routeURL, kind = CarState.routeKind
        var url: URL?
        if kind == "osrm" {
            let points = [from, via?.c, to].compactMap { $0 }
            let path = points.map { "\($0.longitude),\($0.latitude)" }.joined(separator: ";")
            var s = base + "/route/v1/driving/" + path + "?overview=full&geometries=geojson&steps=true"
            if alternatives { s += "&alternatives=2" }
            if let h = heading { s += "&bearings=\(Int(h.rounded())),60;" + (via == nil ? "" : ";") }
            url = URL(string: s)
        } else {
            var a: [String: Any] = ["lat": from.latitude, "lon": from.longitude, "search_cutoff": 2000]
            if let h = heading { a["heading"] = Int(h.rounded()); a["heading_tolerance"] = 60 }
            var locations = [a]
            if let v = via { locations.append(["lat": v.c.latitude, "lon": v.c.longitude, "search_cutoff": 2000]) }
            locations.append(["lat": to.latitude, "lon": to.longitude, "search_cutoff": 2000])
            if wide { for i in locations.indices { locations[i]["radius"] = 60 } }
            var q: [String: Any] = ["locations": locations, "costing": "auto",
                                    "format": "osrm", "shape_format": "geojson", "units": "kilometers"]
            if alternatives { q["alternates"] = 2 }
            if let d = try? JSONSerialization.data(withJSONObject: q), let j = String(data: d, encoding: .utf8),
               let e = j.addingPercentEncoding(withAllowedCharacters: .alphanumerics) {
                url = URL(string: base + "/route?json=" + e)
            }
        }
        guard let u = url else { done(.failure(.failed)); return }
        let req = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12)
        URLSession.shared.dataTask(with: req) { data, resp, _ in
            var res: Result<[NavRoute], NavError> = .failure(.failed)
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            if code >= 400 && code < 500 && code != 429 {
                if code == 400, !wide, kind == "valhalla", let d = data,
                   let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], j["code"] as? String == "NoRoute" {
                    DispatchQueue.main.async { request(from: from, to: to, heading: heading, via: via, alternatives: alternatives, wide: true, done: done) }
                    return
                }
                res = .failure(.noRoute)
            } else if code == 200, let d = data, let j = try? JSONSerialization.jsonObject(with: d), let r = NavRoute.parse(j, kind: kind, via: via) {
                var options = [r]
                if alternatives, let routes = (j as? [String: Any])?["routes"] as? [[String: Any]] {
                    for item in routes.dropFirst().prefix(2) {
                        if let other = NavRoute.parse(["routes": [item]], kind: kind, via: via),
                           let end = other.co.last, NavRoute.m(end, to) <= 500 { options.append(other) }
                    }
                    options.sort { $0.duration < $1.duration }
                }
                res = NavRoute.m(r.co[r.co.count - 1], to) > 500 ? .failure(.noRoute) : .success(options)
            }
            DispatchQueue.main.async { done(res) }
        }.resume()
    }

    /// The phone's route, handed over with its trip (nil: it cannot be read)
    static func handed(_ s: String, via: NavPlace?, done: @escaping (NavRoute?) -> Void) {
        let kind = CarState.routeKind
        DispatchQueue.global(qos: .userInitiated).async {
            let r = (try? JSONSerialization.jsonObject(with: Data(s.utf8))).flatMap { NavRoute.parse($0, kind: kind, via: via) }
            DispatchQueue.main.async { done(r) }
        }
    }
}

// MARK: - Voice: short prompts over the car's audio, music turned down meanwhile

@MainActor
final class NavVoice: NSObject, @preconcurrency AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
    private let synth = AVSpeechSynthesizer()
    private var cue: AVAudioPlayer?
    private var interrupted = false
    private struct Prompt {
        let speech: AVSpeechUtterance
        let pack: String?
        let until: Double
        let language: String
        let parts: [String]
    }
    private var queue: [Prompt] = []
    private var clips: [AVAudioPlayer] = []
    private var active: AVSpeechUtterance?
    private static weak var owner: NavVoice?

    override init() {
        super.init()
        synth.delegate = self
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterruption(_:)),
            name: AVAudioSession.interruptionNotification, object: AVAudioSession.sharedInstance())
    }

    private static func choose(_ lang: String, _ preference: String?) -> AVSpeechSynthesisVoice? {
        let normal = AVSpeechSynthesisVoice(language: lang)
        let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.prefix(2) == lang.prefix(2) }
        if preference == "female" {
            let women = voices.filter { $0.gender == .female }
            if let voice = women.first(where: { $0.language == lang }) ?? women.first { return voice }
        }
        // Keep the original male preference, including the exclusion of the system voice.
        let males = voices.filter { $0.gender == .male && $0.identifier != normal?.identifier }
        return males.first { $0.language == lang } ?? males.first ?? normal
    }

    // Only the phone supplies a language explicitly. It has its own mute switch.
    func say(_ text: String, after: Bool = false, language: String? = nil,
             voice: String? = nil, speed: String? = nil, pack: String? = nil, until: Double = 0, parts: [String]? = nil) {
        guard !text.isEmpty, language != nil || !CarState.muted else { return }
        if !after { hush() }
        let lang = language ?? NavText.voiceLang
        let u = AVSpeechUtterance(string: text)
        u.voice = Self.choose(lang, voice ?? CarState.defaults.string(forKey: "evp.car.voice"))
        switch speed ?? CarState.defaults.string(forKey: "evp.car.speed") {
        case "slow": u.rate = AVSpeechUtteranceDefaultSpeechRate * 0.8
        case "fast": u.rate = AVSpeechUtteranceDefaultSpeechRate * 1.2
        default: break
        }
        queue.append(Prompt(speech: u, pack: pack, until: until, language: lang, parts: parts ?? [text]))
        next()
    }

    private func next() {
        guard active == nil else { return }
        guard !interrupted, !queue.isEmpty else { release(); return }
        Self.owner = self
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
        try? s.setActive(true)
        let prompt = queue.removeFirst(), u = prompt.speech
        let valid = prompt.until == 0 || Date().timeIntervalSince1970 * 1000 < prompt.until
        clips = valid ? VoicePack.players(prompt.pack ?? CarState.pack, prompt.language, prompt.parts,
                                          u.rate / AVSpeechUtteranceDefaultSpeechRate) : []
        active = u
        let url = Bundle.main.bundleURL.appendingPathComponent("public/evpark.wav")
        cue = try? AVAudioPlayer(contentsOf: url)
        cue?.delegate = self
        if cue?.play() != true { cue = nil; startSpeech(u) }
    }

    @objc private func audioInterruption(_ notification: Notification) {
        guard let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        if type == .began, let player = cue ?? clips.first {
            interrupted = true
            if player === cue { finishCue(player) }
            else if let u = active { clearClips(); finished(u) }
        } else if type == .ended, interrupted {
            interrupted = false
            next()
        }
    }

    private func finishCue(_ player: AVAudioPlayer) {
        guard player === cue, let u = active else { return }
        cue = nil
        player.delegate = nil
        player.stop()
        if interrupted { finished(u) }
        else { startSpeech(u) }
    }

    private func clearClips() {
        for player in clips { player.delegate = nil; player.stop() }
        clips.removeAll()
    }

    private func startSpeech(_ u: AVSpeechUtterance) {
        if let player = clips.first {
            player.delegate = self
            if player.play() { return }
            clearClips()
        }
        synth.speak(u)
    }

    private func finishClip(_ player: AVAudioPlayer, _ success: Bool) {
        guard player === clips.first, let u = active else { return }
        if !success { clearClips(); synth.speak(u); return }
        clips.removeFirst()
        if clips.isEmpty { finished(u) } else { startSpeech(u) }
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        if player === cue { finishCue(player) } else { finishClip(player, flag) }
    }

    func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        if player === cue { finishCue(player) } else { finishClip(player, false) }
    }

    func hush() {
        queue.removeAll()
        clearClips()
        interrupted = false
        active = nil
        cue?.stop()
        cue = nil
        if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
        release()
    }

    private func finished(_ u: AVSpeechUtterance) {
        guard active === u else { return }
        active = nil
        clearClips()
        next()
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { finished(utterance) }
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { finished(utterance) }

    private func release() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            guard Self.owner === self, self.active == nil, !self.synth.isSpeaking else { return }
            Self.owner = nil
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }
}

/// One trip: the destination, the route and where the driver is on it
final class NavGuide {
    let dest: CLLocationCoordinate2D, name: String, fromPhone: Bool
    var via: NavPlace?
    var r: NavRoute?
    var options: [NavRoute] = []
    var stopped = false, offered = false
    var stopFix: Date?
    var si = 0, legStart = 0, along = 0.0, step = 1, said = Set<String>(), off = 0, wrong = 0
    var req = Date.distantPast, busy = false, v = 0.0, hd: Double?, hdm: Double?, last: CLLocation?
    var noRoute = false, arrived = false, guiding = false, freeTrip = false
    var holdUntil = Date.distantPast
    var cams: [(at: Double, ms: String, c: CLLocationCoordinate2D)] = []
    var camSaid = Set<Int>()

    init(dest: CLLocationCoordinate2D, name: String, fromPhone: Bool) {
        self.dest = dest
        self.name = name
        self.fromPhone = fromPhone
    }
}

// MARK: - The map in the car's window

final class CarMapVC: UIViewController, MLNMapViewDelegate {
    let map = MLNMapView(frame: .zero)
    private let puck = UIImageView()
    private let credit = UILabel()
    private var alternatives: [[CLLocationCoordinate2D]] = []
    private var approach = 0.0
    private var routeCo: [CLLocationCoordinate2D] = []
    private var camCo: [CLLocationCoordinate2D] = []
    private(set) var follow = true
    private var me: CLLocationCoordinate2D?
    private(set) var heading = 0.0
    private var speed = 0.0
    private var dark = false
    private var whole: [CLLocationCoordinate2D] = []  // the route a trip preview shows, until the map is moved by hand
    private(set) var wide = 1.0  // the driver's own zoom while following: 2 shows twice as far
    private var sized = CGSize.zero
    private var until = Date.distantPast  // when the camera move under way ends

    override func viewDidLoad() {
        super.viewDidLoad()
        map.frame = view.bounds
        map.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        map.delegate = self
        map.logoView.isHidden = true
        map.attributionButton.isHidden = true
        map.compassView.isHidden = true
        map.automaticallyAdjustsContentInset = false
        map.minimumZoomLevel = 4
        map.maximumZoomLevel = 18
        view.addSubview(map)
        let blue = UIColor(red: 0.184, green: 0.42, blue: 1, alpha: 1)
        puck.image = UIImage(systemName: "location.north.circle.fill",
                             withConfiguration: UIImage.SymbolConfiguration(pointSize: 36, weight: .bold).applying(UIImage.SymbolConfiguration(paletteColors: [.white, blue])))
        puck.sizeToFit()
        puck.isHidden = true
        view.addSubview(puck)
        // The map's credits, as on the phone; a plain label, the car's base view takes no controls
        credit.text = "© OpenStreetMap · OpenFreeMap"
        credit.font = .systemFont(ofSize: 9, weight: .medium)
        credit.textColor = .secondaryLabel
        credit.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(credit)
        NSLayoutConstraint.activate([
            credit.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -6),
            credit.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -3)
        ])
        dark = traitCollection.userInterfaceStyle == .dark
        map.styleURL = styleURL()
    }

    private func styleURL() -> URL {
        URL(string: dark ? "https://tiles.openfreemap.org/styles/dark" : "https://tiles.openfreemap.org/styles/liberty")!
    }

    /// The car switches to its night look: the map follows
    override func traitCollectionDidChange(_ previous: UITraitCollection?) {
        super.traitCollectionDidChange(previous)
        let d = traitCollection.userInterfaceStyle == .dark
        if d != dark { dark = d; map.styleURL = styleURL() }
    }

    func mapViewDidFailLoadingMap(_ mapView: MLNMapView, withError error: Error) {
        if dark { dark = false; map.styleURL = styleURL() }
    }

    // The same expressions and layer selectors as CarMap.java and scripts/night-preview.mjs.
    private func night(_ style: MLNStyle, casing: MLNLineStyleLayer, route: MLNLineStyleLayer) {
        let url = Bundle.main.bundleURL.appendingPathComponent("public/night-map.json")
        guard let data = try? Data(contentsOf: url),
              let table = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        func value(_ key: String) -> NSExpression { NSExpression(mglJSONObject: table[key]!) }
        if let id = table["hide"] as? String, let layer = style.layer(withIdentifier: id) { style.removeLayer(layer) }
        casing.lineColor = value("casing")
        casing.lineWidth = value("casingWidth")
        route.lineColor = value("route")
        route.lineWidth = value("routeWidth")
        let opaque = NSExpression(forConstantValue: 1)
        for layer in style.layers {
            let source = (layer as? MLNVectorStyleLayer)?.sourceLayerIdentifier ?? ""
            let key = (layer.identifier + " " + source).lowercased()
            func matches(_ name: String) -> Bool {
                guard let pattern = table[name] as? String else { return false }
                return key.range(of: pattern, options: .regularExpression) != nil
            }
            let roads = matches("roadPattern") && !matches("excludePattern")
            if let bg = layer as? MLNBackgroundStyleLayer {
                bg.backgroundColor = value("land")
            } else if let fill = layer as? MLNFillStyleLayer, matches("waterPattern") {
                fill.fillColor = value("water")
                fill.fillOpacity = opaque
            } else if let line = layer as? MLNLineStyleLayer, roads {
                line.lineColor = value("roadColor")
                line.lineWidth = value("roadWidth")
                line.lineOpacity = opaque
            } else if let label = layer as? MLNSymbolStyleLayer, roads || matches("placePattern") {
                label.textColor = value("text")
                label.textOpacity = opaque
                label.textHaloColor = value("halo")
                label.textHaloWidth = value("haloWidth")
                label.textFontSize = value(matches("placePattern") ? "placeSize" : "roadSize")
            }
        }
    }

    private func houseNumbers(_ style: MLNStyle) {
        guard let source = style.source(withIdentifier: "openmaptiles"),
              let labels = style.layer(withIdentifier: dark ? "water_name" : "waterway_line_label"),
              !style.layers.contains(where: { ($0 as? MLNSymbolStyleLayer)?.sourceLayerIdentifier == "housenumber" }) else { return }
        let numbers = MLNSymbolStyleLayer(identifier: "evp-housenumber", source: source)
        numbers.sourceLayerIdentifier = "housenumber"
        numbers.minimumZoomLevel = 17
        numbers.text = NSExpression(forKeyPath: "housenumber")
        numbers.textFontNames = NSExpression(forConstantValue: ["Noto Sans Regular"])
        numbers.textFontSize = NSExpression(forConstantValue: 13)
        numbers.textColor = NSExpression(forConstantValue: dark ? UIColor.white : UIColor.darkGray)
        numbers.textHaloColor = NSExpression(forConstantValue: dark ? UIColor.black : UIColor.white)
        numbers.textHaloWidth = NSExpression(forConstantValue: 1.5)
        style.insertLayer(numbers, below: labels)
    }

    /// A new style has no route on it: the route and the cameras go back on
    func mapView(_ mapView: MLNMapView, didFinishLoading style: MLNStyle) {
        houseNumbers(style)
        let blue = UIColor(red: 0.184, green: 0.42, blue: 1, alpha: 1)
        let rt = MLNShapeSource(identifier: "rt", shape: nil, options: nil)
        style.addSource(rt)
        let casing = MLNLineStyleLayer(identifier: "rt-cs", source: rt)
        casing.lineColor = NSExpression(forConstantValue: UIColor.white)
        casing.lineWidth = NSExpression(forConstantValue: 12)
        casing.lineCap = NSExpression(forConstantValue: "round")
        casing.lineJoin = NSExpression(forConstantValue: "round")
        let line = MLNLineStyleLayer(identifier: "rt-ln", source: rt)
        line.lineColor = NSExpression(forConstantValue: blue)
        line.lineWidth = NSExpression(forConstantValue: 7)
        line.lineCap = NSExpression(forConstantValue: "round")
        line.lineJoin = NSExpression(forConstantValue: "round")
        if dark { night(style, casing: casing, route: line) }
        for i in 0..<2 {
            let src = MLNShapeSource(identifier: "alt\(i)", shape: nil, options: nil)
            style.addSource(src)
            let alt = MLNLineStyleLayer(identifier: "alt\(i)-ln", source: src)
            alt.lineColor = NSExpression(forConstantValue: UIColor(white: dark ? 0.72 : 0.44, alpha: 1))
            alt.lineWidth = NSExpression(forConstantValue: 8)
            alt.lineJoin = NSExpression(forConstantValue: "round")
            style.addLayer(alt)
        }
        style.addLayer(casing)
        style.addLayer(line)
        let cam = MLNShapeSource(identifier: "cam", shape: nil, options: nil)
        style.addSource(cam)
        let dot = MLNCircleStyleLayer(identifier: "cam-pt", source: cam)
        dot.circleColor = NSExpression(forConstantValue: UIColor(red: 0.863, green: 0.149, blue: 0.149, alpha: 1))
        dot.circleRadius = NSExpression(forConstantValue: 7)
        dot.circleStrokeColor = NSExpression(forConstantValue: UIColor.white)
        dot.circleStrokeWidth = NSExpression(forConstantValue: 2)
        style.addLayer(dot)
        drawRoute()
        drawCams()
    }

    func setRoute(_ co: [CLLocationCoordinate2D], others: [[CLLocationCoordinate2D]] = []) {
        routeCo = co
        alternatives = others
        approach = 0
        drawRoute()
    }
    func setCams(_ co: [CLLocationCoordinate2D]) { camCo = co; drawCams() }

    private func drawRoute() {
        for i in 0..<2 {
            guard let src = map.style?.source(withIdentifier: "alt\(i)") as? MLNShapeSource else { continue }
            if i >= alternatives.count { src.shape = nil; continue }
            var line = alternatives[i]
            src.shape = MLNPolylineFeature(coordinates: &line, count: UInt(line.count))
        }
        guard let src = map.style?.source(withIdentifier: "rt") as? MLNShapeSource else { return }
        if routeCo.count < 2 { src.shape = nil; return }
        var c = routeCo
        src.shape = MLNPolylineFeature(coordinates: &c, count: UInt(c.count))
    }

    private func drawCams() {
        guard let src = map.style?.source(withIdentifier: "cam") as? MLNShapeSource else { return }
        let pts: [MLNPointFeature] = camCo.map { c in
            let f = MLNPointFeature()
            f.coordinate = c
            return f
        }
        src.shape = MLNShapeCollectionFeature(shapes: pts)
    }

    /// The point the map turns around: the middle of the part of the screen the car's panels leave free
    private var focus: CGPoint {
        let i = map.contentInset, b = map.bounds
        return CGPoint(x: i.left + (b.width - i.left - i.right) / 2, y: i.top + (b.height - i.top - i.bottom) / 2)
    }

    func show(_ c: CLLocationCoordinate2D, course: Double, speed v: Double, approach: Double = 0) {
        self.approach = approach
        let first = me == nil
        me = c
        heading = course
        speed = v
        if follow { aim(first ? 0 : 1) }
        placePuck()
    }

    /// Following: the map turns the way you drive, you sit low on the screen with the road ahead above you (as on the phone)
    private func aim(_ time: TimeInterval) {
        guard let c = me else { return }
        until = Date().addingTimeInterval(time)
        let across: Double = (speed > 25 ? 1800 : speed > 14 ? 1000 : 500) * wide / pow(2, approach)
        map.setCamera(MLNMapCamera(lookingAtCenter: c, acrossDistance: across, pitch: CarState.flat ? 0 : 45, heading: heading),
                      withDuration: time, animationTimingFunction: CAMediaTimingFunction(name: .linear))
    }

    func setFollow(_ on: Bool) {
        follow = on
        whole = []
        if on { until = Date().addingTimeInterval(1) }
        applyInsets()
        if on { aim(1); placePuck() }
    }

    /// The whole route on the screen, north up
    func overview(_ co: [CLLocationCoordinate2D]) {
        guard co.count > 1 else { return }
        whole = co
        fit(true)
    }

    private func fit(_ animated: Bool) {
        let co = whole
        var s = co[0], n = co[0]
        for c in co {
            s.latitude = min(s.latitude, c.latitude); s.longitude = min(s.longitude, c.longitude)
            n.latitude = max(n.latitude, c.latitude); n.longitude = max(n.longitude, c.longitude)
        }
        map.camera = MLNMapCamera(lookingAtCenter: map.centerCoordinate, acrossDistance: 5000, pitch: 0, heading: 0)
        let cam = map.cameraThatFitsCoordinateBounds(MLNCoordinateBounds(sw: s, ne: n), edgePadding: UIEdgeInsets(top: 36, left: 36, bottom: 36, right: 36))
        map.setCamera(cam, animated: animated)
        placePuck()
    }

    func zoom(_ by: Double, remember: Bool, animated: Bool) {
        whole = []
        if remember { wide = min(max(wide * pow(2, -by), 0.125), 16) }
        map.setZoomLevel(map.zoomLevel + by, animated: animated)
    }

    func panBy(_ dx: CGFloat, _ dy: CGFloat, animated: Bool = true) {
        whole = []
        let f = focus
        map.setCenter(map.convert(CGPoint(x: f.x + dx, y: f.y + dy), toCoordinateFrom: map), animated: animated)
    }

    private func placePuck() {
        guard let c = me else { puck.isHidden = true; return }
        puck.isHidden = false
        if follow {
            puck.center = focus
            puck.transform = .identity
        } else {
            puck.center = map.convert(c, toPointTo: view)
            puck.transform = CGAffineTransform(rotationAngle: CGFloat((heading - map.direction) * .pi / 180))
        }
    }

    func mapViewRegionIsChanging(_ mapView: MLNMapView) { if !follow { placePuck() } }
    func mapView(_ mapView: MLNMapView, regionDidChangeAnimated animated: Bool) { if !follow { placePuck() } }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        applyInsets()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        applyInsets()
    }

    /// The car's panels (the guidance card, the buttons) set the safe area; while following, the free part's top 40 % is
    /// road ahead, so you sit lower
    private func applyInsets() {
        let s = view.safeAreaInsets, h = view.bounds.height
        let top = follow ? s.top + max(0, (h - s.top - s.bottom) * 0.4) : s.top
        let inset = UIEdgeInsets(top: top, left: s.left, bottom: s.bottom, right: s.right)
        if map.contentInset != inset || sized != view.bounds.size {
            sized = view.bounds.size
            map.setContentInset(inset, animated: false, completionHandler: nil)
            // New insets stop a camera move halfway (the car's bars come and go all the time): it goes on from there
            if follow { aim(max(0, until.timeIntervalSinceNow)) } else if whole.count > 1 { fit(false) }
        }
        placePuck()
    }
}

// MARK: - The car screen: map template, charger list, trip preview and guidance

@MainActor
final class CarNav: NSObject, CPMapTemplateDelegate, CPSearchTemplateDelegate, CLLocationManagerDelegate {
    /// Countries where speed camera positions may be shown to drivers (CAMC in index.html; not Germany or France)
    static let camsOK: Set<String> = ["ar", "au", "ca", "en", "es", "it", "ja", "ko", "nl", "pl", "pt", "ru", "sg", "tr", "us", "zh"]

    private static let camPicture = NavText.picture((UIImage(systemName: "camera.fill") ?? UIImage()).withTintColor(.white, renderingMode: .alwaysOriginal),
                                                    side: 28, on: UIColor(red: 0.863, green: 0.149, blue: 0.149, alpha: 1))

    private weak var ic: CPInterfaceController?
    private weak var scene: CPTemplateApplicationScene?
    private let window: CPWindow
    private let mapVC = CarMapVC()
    private let mapT = CPMapTemplate()
    private let loc = CLLocationManager()
    private let voice = NavVoice()
    private var here: CLLocation?
    private var g: NavGuide?
    private var trip: CPTrip?
    private var session: CPNavigationSession?
    private var shown: [CPManeuver] = []
    private var shownStep = -1
    private var alerted = false
    private var held: CGSize?  // the way a held pan arrow moves the map
    private var pending: (CLLocationCoordinate2D, String, Bool, Bool, String?, Double, NavPlace?, Bool)?
    private var planID = 0
    fileprivate var phoneTrip: String?

    init(interfaceController: CPInterfaceController, window: CPWindow, scene: CPTemplateApplicationScene) {
        ic = interfaceController
        self.window = window
        self.scene = scene
        super.init()
        window.rootViewController = mapVC
        mapT.mapDelegate = self
        mapT.guidanceBackgroundColor = UIColor(red: 0.07, green: 0.086, blue: 0.106, alpha: 1)
        mapT.tripEstimateStyle = .dark
        setButtons()
        root(3)
        loc.delegate = self
        loc.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        loc.activityType = .automotiveNavigation
        loc.distanceFilter = kCLDistanceFilterNone
        loc.pausesLocationUpdatesAutomatically = false
        loc.allowsBackgroundLocationUpdates = true  // Info.plist UIBackgroundModes has location
        loc.requestWhenInUseAuthorization()
        loc.startUpdatingLocation()
        CarLink.shared.nav = self
    }

    /// The map as the first screen; a car that is not ready yet gets it a little later (CarPlay throws when a call fails unanswered).
    private func root(_ tries: Int) {
        ic?.setRootTemplate(mapT, animated: false) { [weak self] ok, _ in
            guard !ok, tries > 0 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { self?.root(tries - 1) }
        }
    }

    func disconnect() {
        centerTask?.cancel()
        held = nil
        dismissArrival()
        searchRevision += 1
        searchTask?.cancel()
        loc.stopUpdatingLocation()
        voice.hush()
        session?.cancelTrip()
        session = nil
        g = nil
        CarLink.shared.set(false)
        if CarLink.shared.nav === self { CarLink.shared.nav = nil }
    }

    // MARK: Buttons

    private var shownLang = ""

    /// The phone changed its settings: the buttons on the screen change language too
    func refresh() {
        if shownLang != CarText.lang { setButtons() }
        if let gd = g, gd.arrived, !CarState.canAdd(gd.dest) { dismissArrival() }
    }

    private func setButtons() {
        shownLang = CarText.lang
        mapT.automaticallyHidesNavigationBar = mapVC.follow
        let mute = CPBarButton(image: UIImage(systemName: CarState.muted ? "speaker.slash.fill" : "speaker.wave.2.fill") ?? UIImage()) { [weak self] _ in
            CarState.muted.toggle()
            if CarState.muted { self?.voice.hush() }
            self?.setButtons()
        }
        let search = CPBarButton(image: UIImage(systemName: "magnifyingglass") ?? UIImage()) { [weak self] _ in self?.openSearch() }
        if session != nil {
            mapT.leadingNavigationBarButtons = [search, mute]
            mapT.trailingNavigationBarButtons = [CPBarButton(title: CarText.t("End")) { [weak self] _ in self?.endHere() }]
        } else if trip != nil {
            mapT.leadingNavigationBarButtons = [CPBarButton(title: CarText.t("Cancel")) { [weak self] _ in self?.end() }]
            mapT.trailingNavigationBarButtons = []
        } else {
            mapT.leadingNavigationBarButtons = [search, CPBarButton(title: CarText.t("Chargers")) { [weak self] _ in self?.openChargers() }]
            mapT.trailingNavigationBarButtons = [mute]
        }
        if !mapVC.follow {
            mapT.trailingNavigationBarButtons.append(CPBarButton(title: CarText.t("Recentre")) { [weak self] _ in self?.recenter() })
        }
        var b: [CPMapButton] = []
        b.append(mapButton("plus.magnifyingglass") { [weak self] in self?.zoom(1) })
        b.append(mapButton("minus.magnifyingglass") { [weak self] in self?.zoom(-1) })
        b.append(mapButton("arrow.up.and.down.and.arrow.left.and.right") { [weak self] in
            guard let self = self else { return }
            if self.mapT.isPanningInterfaceVisible { self.mapT.dismissPanningInterface(animated: true) } else { self.mapT.showPanningInterface(animated: true) }
        })
        let dimension = CPMapButton { [weak self] _ in
            CarState.flat.toggle()
            self?.recenter()
        }
        let label = (CarState.flat ? "2" : "3") + (CarText.lang == "tr" ? "B" : "D")
        dimension.image = UIGraphicsImageRenderer(size: CGSize(width: 30, height: 26)).image { _ in
            let text = label as NSString
            let attrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 19), .foregroundColor: UIColor.white]
            let size = text.size(withAttributes: attrs)
            text.draw(at: CGPoint(x: (30 - size.width) / 2, y: (26 - size.height) / 2), withAttributes: attrs)
        }.withRenderingMode(.alwaysTemplate)
        b.append(dimension)
        mapT.mapButtons = b
    }

    private func mapButton(_ symbol: String, _ f: @escaping () -> Void) -> CPMapButton {
        let b = CPMapButton { _ in f() }
        b.image = UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 22, weight: .semibold))
        return b
    }

    private var centerTask: DispatchWorkItem?
    private var lastScale = 1.0

    private func touched() {
        if mapVC.follow { mapVC.setFollow(false); setButtons() }
        centerTask?.cancel()
        guard g?.guiding == true else { return }
        let task = DispatchWorkItem { [weak self] in
            guard let self = self, self.g?.guiding == true, !self.mapVC.follow else { return }
            self.follow()
        }
        centerTask = task
        DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: task)
    }

    private func zoom(_ by: Double, animated: Bool = true) {
        touched()
        mapVC.zoom(by, remember: trip == nil || session != nil, animated: animated)
    }

    @available(iOS 26.0, *)
    func mapTemplateDidBeginZoomGesture(_ mapTemplate: CPMapTemplate) { lastScale = 1; touched() }

    @available(iOS 26.0, *)
    func mapTemplate(_ mapTemplate: CPMapTemplate, didUpdateZoomGestureWithCenter center: CGPoint, scale: CGFloat, velocity: CGFloat) {
        guard scale.isFinite, scale > 0 else { return }
        zoom(log2(Double(scale) / lastScale), animated: false)
        lastScale = Double(scale)
    }

    private func follow() {
        centerTask?.cancel()
        held = nil
        if mapT.isPanningInterfaceVisible { mapT.dismissPanningInterface(animated: true) }
        mapVC.setFollow(true)
        setButtons()
    }

    private func recenter() {
        follow()
    }

    // MARK: Destinations: favourites from the phone and the chargers around you

    // Only the navigation scene owns this controller. The charging scene uses CPPointOfInterestTemplate.
    private var searchTask: URLSessionDataTask?
    private var searchRevision = 0

    private func openSearch() {
        let search = CPSearchTemplate()
        search.delegate = self
        ic?.pushTemplate(search, animated: true) { _, _ in }
    }

    private func result(_ p: NavPlace, _ detail: String) -> CPListItem {
        let item = CPListItem(text: p.name, detailText: detail)
        item.userInfo = p
        return item
    }

    func searchTemplate(_ searchTemplate: CPSearchTemplate, updatedSearchText searchText: String,
                        completionHandler done: @escaping ([CPListItem]) -> Void) {
        searchTask?.cancel()
        searchRevision += 1
        let revision = searchRevision
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        let c = here?.coordinate
        if query.count < 2 {
            let data = CarData.shared
            data.queue.async { [weak self] in
                let stations = c.map { data.sites(near: $0.latitude, $0.longitude, max: 6).1 } ?? []
                DispatchQueue.main.async {
                    guard let self = self, self.searchRevision == revision else { done([]); return }
                    var items: [CPListItem] = []
                    var seen: [CLLocationCoordinate2D] = []
                    @MainActor func add(_ places: [NavPlace], _ group: String, max count: Int) {
                        let limit = items.count + count
                        for p in places where items.count < limit {
                            if seen.contains(where: { NavRoute.m($0, p.c) < 5 }) { continue }
                            seen.append(p.c)
                            items.append(self.result(p, CarText.t(group)))
                        }
                    }
                    add(CarState.favs.map { NavPlace(CLLocationCoordinate2D(latitude: $0.lat, longitude: $0.lon),
                        $0.name.isEmpty ? CarText.t("Charging station") : $0.name) }, "Favourites", max: 3)
                    let recent = CarState.places("recent") + CarState.places("carRecent")
                    add(recent.sorted { $0.at > $1.at }, "Recent places", max: 2)
                    add(stations.map { NavPlace(CLLocationCoordinate2D(latitude: $0.lat, longitude: $0.lon),
                        $0.name.isEmpty ? ($0.ops.first ?? CarText.t("Charging station")) : $0.name) }, "Chargers", max: 6 - items.count)
                    done(items)
                }
            }
            return
        }
        var parts = URLComponents(string: "https://photon.komoot.io/api/")
        var args = [URLQueryItem(name: "limit", value: "6"), URLQueryItem(name: "q", value: query)]
        if let c = c {
            args.append(URLQueryItem(name: "lat", value: String(c.latitude)))
            args.append(URLQueryItem(name: "lon", value: String(c.longitude)))
        }
        if ["de", "en", "fr", "it"].contains(CarText.lang) { args.append(URLQueryItem(name: "lang", value: CarText.lang)) }
        parts?.queryItems = args
        guard let url = parts?.url else { done([]); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.22) { [weak self] in
            guard let self = self, revision == self.searchRevision else { done([]); return }
            let req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 6)
            let task = URLSession.shared.dataTask(with: req) { [weak self] data, _, _ in
                DispatchQueue.main.async {
                    guard let self = self, self.searchRevision == revision, let data = data,
                          let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                          let features = obj["features"] as? [[String: Any]] else { done([]); return }
                    done(features.compactMap { feature -> CPListItem? in
                        guard let geometry = feature["geometry"] as? [String: Any], let xy = geometry["coordinates"] as? [Double], xy.count >= 2,
                              let p = feature["properties"] as? [String: Any] else { return nil }
                        let street = [p["street"], p["housenumber"]].compactMap { $0 as? String }.joined(separator: " ")
                        let city = p["city"] as? String ?? p["state"] as? String ?? ""
                        var name = p["name"] as? String ?? (street.isEmpty ? city : street)
                        if name.isEmpty { return nil }
                        if !street.isEmpty && name != street { name += ", " + street }
                        return self.result(NavPlace(CLLocationCoordinate2D(latitude: xy[1], longitude: xy[0]), name),
                                           name == city ? (p["country"] as? String ?? "") : city)
                    })
                }
            }
            self.searchTask = task
            task.resume()
        }
    }

    func searchTemplate(_ searchTemplate: CPSearchTemplate, selectedResult item: CPListItem, completionHandler done: @escaping () -> Void) {
        guard let p = item.userInfo as? NavPlace, let ic = ic else { done(); return }
        let active = g?.guiding == true
        var items: [CPListItem] = []
        func choice(_ title: String, _ stop: Bool, _ via: NavPlace?) {
            let row = CPListItem(text: CarText.t(title), detailText: nil)
            row.handler = { [weak self] _, finish in
                finish()
                self?.ic?.popToRootTemplate(animated: true) { [weak self] _, _ in
                    guard let self = self else { return }
                    if stop {
                        guard let gd = self.g, gd.guiding else { return }
                        self.go(to: gd.dest, name: gd.name, start: true, fromPhone: false, via: via, edit: true)
                    } else {
                        let editing = self.g?.guiding == true
                        self.go(to: p.c, name: p.name, start: editing, fromPhone: false, edit: editing)
                    }
                }
            }
            items.append(row)
        }
        if active { choice("Add stop", true, p) }
        choice("Go here", false, nil)
        if active && g?.via != nil { choice("Remove stop", true, nil) }
        ic.pushTemplate(CPListTemplate(title: p.name, sections: [CPListSection(items: items)]), animated: true) { _, _ in done() }
    }

    private func openChargers() {
        guard let ic = ic else { return }
        guard let c = here?.coordinate else {
            let off = loc.authorizationStatus == .denied || loc.authorizationStatus == .restricted
            alert(CarText.t(off ? "Location is not available." : "Waiting for GPS…"))
            return
        }
        let data = CarData.shared
        data.queue.async { [weak self] in
            let fast = data.sites(near: c.latitude, c.longitude, max: 6, fast: true).1
            let near = data.sites(near: c.latitude, c.longitude, max: 6).1
            DispatchQueue.main.async {
                guard let self = self else { return }
                var left = Int(CPListTemplate.maximumItemCount)
                var sections: [CPListSection] = []
                func add(_ items: [CPListItem], _ header: String) {
                    let use = Array(items.prefix(max(0, left)))
                    if use.isEmpty { return }
                    left -= use.count
                    sections.append(CPListSection(items: use, header: header, sectionIndexTitle: nil))
                }
                add(CarState.favs.prefix(4).map { f in
                    let km = CarData.km(c.latitude, c.longitude, f.lat, f.lon)
                    return self.row(f.name.isEmpty ? (f.op.isEmpty ? CarText.t("Charging station") : f.op) : f.name, NavText.short(km),
                                    CLLocationCoordinate2D(latitude: f.lat, longitude: f.lon), "star.fill")
                }, CarText.t("Favourites"))
                add(fast.map { self.site($0) }, CarText.t("Fast charger"))
                add(near.filter { s in !fast.contains { $0.lat == s.lat && $0.lon == s.lon } }.map { self.site($0) }, CarText.t("Nearest charger"))
                if sections.isEmpty { self.alert(CarText.t("No stations here. Move the map.")); return }
                ic.pushTemplate(CPListTemplate(title: CarText.t("Chargers"), sections: sections), animated: true) { _, _ in }
            }
        }
    }

    private func site(_ s: CarSite) -> CPListItem {
        let op = s.ops.first ?? ""
        let title = s.name.isEmpty ? (op.isEmpty ? CarText.t("Charging station") : op) : s.name
        let power = s.kw > 0 ? "\(Int(s.kw)) kW" + (s.dc > 0 ? " DC" : " AC") : "AC"
        return row(title, NavText.short(s.dist) + " · " + power + (op.isEmpty || op == title ? "" : " · " + op),
                   CLLocationCoordinate2D(latitude: s.lat, longitude: s.lon), s.dc > 0 ? "bolt.fill" : "powerplug.fill")
    }

    private func row(_ title: String, _ detail: String, _ c: CLLocationCoordinate2D, _ symbol: String) -> CPListItem {
        let item = CPListItem(text: title, detailText: detail, image: UIImage(systemName: symbol))
        item.handler = { [weak self] _, done in
            self?.ic?.popToRootTemplate(animated: true) { _, _ in }
            self?.go(to: c, name: title, start: false, fromPhone: false)
            done()
        }
        return item
    }

    // MARK: Trip: preview, then guidance

    /// Plans the route and shows it; start: straight into guidance (a trip handed over by the phone), when Plus is on.
    /// route: the phone's own, and at metres along it, as the driver may have chosen another way there than the fastest
    func go(to dest: CLLocationCoordinate2D, name: String, start: Bool, fromPhone: Bool, route: String? = nil, at: Double = 0, via: NavPlace? = nil, edit: Bool = false) {
        let previous = edit && g?.guiding == true ? g : nil
        dismissArrival()
        if !fromPhone && previous == nil { phoneTrip = nil }
        if previous == nil && (session != nil || trip != nil) { end() }
        planID += 1
        let id = planID
        guard let me = here else { pending = (dest, name, start, fromPhone, route, at, via, edit); return }
        let gd = NavGuide(dest: dest, name: name, fromPhone: fromPhone || previous?.fromPhone == true)
        gd.via = via
        gd.freeTrip = previous?.freeTrip ?? false
        if previous == nil || fromPhone { g = gd }
        if let old = previous, fromPhone {
            // The phone has already committed the edit. Retry with the new guide if routing fails.
            gd.guiding = true
            if gd.freeTrip { CarState.retarget(from: old.dest, to: dest) }
            voice.hush()
            session?.pauseTrip(for: .rerouting, description: CarText.t("Rerouting…"))
            mapVC.setRoute([])
            mapVC.setCams([])
        }
        let expected = g
        gd.busy = true
        gd.req = Date()
        let got: (Result<[NavRoute], NavError>) -> Void = { [weak self] res in
            guard let self = self, id == self.planID, self.g === expected, previous?.guiding != false else { return }
            gd.busy = false
            switch res {
            case .success(let options):
                let r = options[0]
                gd.options = options
                gd.r = r
                self.g = gd
                self.loadCams(gd)
                if let old = previous {
                    if !fromPhone && gd.freeTrip { CarState.retarget(from: old.dest, to: dest) }
                    let target = NavPlace(dest, name)
                    CarState.remember(via ?? target)
                    if !fromPhone && gd.fromPhone { CarLink.shared.edited?(target, via) }
                    self.voice.hush()
                    self.installEdit(gd, r)
                } else { self.preview(gd, start: start) }
            case .failure(let e):
                if previous == nil { self.g = nil }
                else if fromPhone { gd.req = .distantPast } // Retry on the next fix.
                self.noRoute(dest, gd.guiding ? .failed : e)
            }
        }
        let ask = { NavRouter.request(from: me.coordinate, to: dest, heading: me.course >= 0 && me.speed > 2 ? me.course : nil, via: via, alternatives: !start && via == nil && previous == nil, done: got) }
        guard let route = route, !route.isEmpty else { ask(); return }
        NavRouter.handed(route, via: via) { [weak self] r in
            guard let self = self, self.planID == id, self.g === expected else { return }
            guard let r = r else { ask(); return }
            gd.along = via == nil ? at : min(at, r.cum[r.stopIndex])
            gd.si = r.cum.lastIndex { $0 <= gd.along } ?? 0
            got(.success([r]))
        }
    }

    private func installEdit(_ gd: NavGuide, _ r: NavRoute) {
        if let tr = trip, NavRoute.m(tr.destination.placemark.coordinate, gd.dest) < 1 {
            mapVC.setRoute(r.co)
            resume(gd)
        } else {
            // CPTrip's destination is immutable. Replace its session without starting a new free trip.
            session?.cancelTrip()
            session = nil
            preview(gd, start: true, continuing: true)
        }
    }

    private func preview(_ gd: NavGuide, start: Bool, continuing: Bool = false) {
        guard let r = gd.r else { return }
        mapVC.setRoute(r.co)
        let dest = MKMapItem(placemark: MKPlacemark(coordinate: gd.dest))
        dest.name = gd.name
        let time = r.time(from: gd.along, to: r.dist)
        if gd.options.isEmpty { gd.options = [r] }
        let fastest = gd.options[0].duration
        let choices = gd.options.enumerated().map { index, route -> CPRouteChoice in
            let duration = route.time(from: gd.along, to: route.dist)
            let diff = duration <= fastest ? CarText.t("Fastest") : "+" + NavText.minutes(duration - fastest)
            let summary = gd.options.count == 1 ? (gd.name.isEmpty ? CarText.t("Route") : gd.name)
                : NavText.minutes(duration) + " · " + diff
            let detail = CarText.t("%s without traffic", NavText.minutes(duration)) + " · " + NavText.short(route.dist / 1000)
            // the second line of a row in the list of ways: the length, not the title again
            let second = gd.options.count == 1 ? summary : NavText.short(route.dist / 1000)
            let choice = CPRouteChoice(summaryVariants: [summary], additionalInformationVariants: [detail], selectionSummaryVariants: [second])
            choice.userInfo = index
            return choice
        }
        let tr = CPTrip(origin: MKMapItem.forCurrentLocation(), destination: dest, routeChoices: choices)
        tr.userInfo = planID
        trip = tr
        if continuing {
            session = mapT.startNavigationSession(for: tr)
            resume(gd)
            return
        }
        if start && CarState.mayGuide(to: gd.dest) { startGuidance(tr); return }
        showChoice(gd, r)
        let config = CPTripPreviewTextConfiguration(startButtonTitle: CarText.t("Start"), additionalRoutesButtonTitle: nil, overviewButtonTitle: nil)
        if choices.count > 1 { mapT.showRouteChoicesPreview(for: tr, textConfiguration: config) }
        else { mapT.showTripPreviews([tr], textConfiguration: config) }
        // Whole minutes, rounded like the line above it: CarPlay cuts the seconds off and showed a minute less
        mapT.updateEstimates(CPTravelEstimates(distanceRemaining: NavText.measure(max(0, r.dist - gd.along)), timeRemaining: (time / 60).rounded() * 60), for: tr)
    }

    private func showChoice(_ gd: NavGuide, _ r: NavRoute) {
        mapVC.setFollow(false)
        mapVC.setRoute(r.co, others: gd.options.filter { $0.id != r.id }.map { $0.co })
        mapVC.overview(gd.options.flatMap { $0.co })
        setButtons()
    }

    private func select(_ tr: CPTrip, _ choice: CPRouteChoice) -> Bool {
        guard tr.userInfo as? Int == planID, let gd = g, !gd.guiding, !gd.arrived,
              let index = choice.userInfo as? Int, gd.options.indices.contains(index) else { return false }
        let r = gd.options[index]
        if gd.r?.id != r.id {
            gd.r = r
            loadCams(gd)
            showChoice(gd, r)
            let seconds = r.time(from: gd.along, to: r.dist)
            mapT.updateEstimates(CPTravelEstimates(distanceRemaining: NavText.measure(max(0, r.dist - gd.along)),
                                                 timeRemaining: (seconds / 60).rounded() * 60), for: tr)
        }
        return true
    }

    func mapTemplate(_ mapTemplate: CPMapTemplate, selectedPreviewFor trip: CPTrip, using routeChoice: CPRouteChoice) {
        _ = select(trip, routeChoice)
    }

    func mapTemplate(_ mapTemplate: CPMapTemplate, startedTrip trip: CPTrip, using routeChoice: CPRouteChoice) {
        if select(trip, routeChoice) { startGuidance(trip) }
    }

    private func startGuidance(_ tr: CPTrip) {
        guard let gd = g, gd.r != nil else { return }
        guard CarState.mayGuide(to: gd.dest) else {
            alert(CarText.t("You have used the 3 free trips on the car screen.") + " " + CarText.t("Navigation on the car screen comes with Evpark Plus."))
            return
        }
        mapT.hideTripPreviews()
        session = mapT.startNavigationSession(for: tr)
        gd.freeTrip = !CarState.plus
        if gd.freeTrip, let n = CarState.useFree(to: gd.dest) {
            let ok = CPAlertAction(title: CarText.t("OK"), style: .cancel) { _ in }
            mapT.present(navigationAlert: CPNavigationAlert(titleVariants: [CarText.t("Free trip %s of %s", n, CarState.freeTrips)], subtitleVariants: [],
                                                            image: nil, primaryAction: ok, secondaryAction: nil, duration: 6), animated: true)
        }
        CarState.remember(NavPlace(gd.dest, gd.name))
        resume(gd)
    }

    private func resume(_ gd: NavGuide) {
        gd.options.removeAll()
        if let r = gd.r { mapVC.setRoute(r.co) }
        gd.guiding = true
        gd.step = 1
        gd.said = []
        shownStep = -1
        CarLink.shared.set(true)
        follow()
        if let l = here { fix(l) }
    }

    /// End pressed in the car: the trip ends on the phone too, or the phone would go on talking
    private func endHere() {
        CarLink.shared.set(false, "ended")
        end()
    }

    /// Ends the trip, or the preview
    private func end() {
        session?.cancelTrip()
        session = nil
        voice.hush()
        clear()
    }

    /// The phone ended the trip it handed over
    func phoneEnded() {
        if pending?.3 == true { pending = nil }
        if g?.fromPhone == true && g?.arrived != true { end() }
    }

    private func clear() {
        dismissArrival()
        mapT.hideTripPreviews()
        g = nil
        trip = nil
        shown = []
        shownStep = -1
        CarLink.shared.set(false)
        mapVC.setRoute([])
        mapVC.setCams([])
        follow()
    }

    /// The car's own navigation has started. Ending our session is left to us, or its card stays on the screen
    func mapTemplateDidCancelNavigation(_ mapTemplate: CPMapTemplate) { endHere() }

    // MARK: Guidance, one position at a time (navFix and navStep in index.html)

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let l = locations.last else { return }
        here = l
        if let p = pending { pending = nil; go(to: p.0, name: p.1, start: p.2, fromPhone: p.3, route: p.4, at: p.5, via: p.6, edit: p.7) }
        fix(l)
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .denied, .restricted:
            if !alerted { alerted = true; alert(CarText.t("Location is not available.")) }
        case .authorizedWhenInUse, .authorizedAlways:
            manager.startUpdatingLocation()
        default:
            break
        }
    }

    private func fix(_ l: CLLocation) {
        let p = l.coordinate, acc = l.horizontalAccuracy
        guard let gd = g, gd.guiding else {
            if let gd = g, gd.arrived { checkStop(gd, l) }
            mapVC.show(p, course: l.course >= 0 && l.speed > 2 ? l.course : mapVC.heading, speed: max(0, l.speed))
            return
        }
        guard acc >= 0 && acc < 200 else { return }
        let now = Date()
        if gd.last == nil { gd.v = max(0, l.speed) }
        if let last = gd.last {
            let dt = l.timestamp.timeIntervalSince(last.timestamp), dd = NavRoute.m(last.coordinate, p)
            if dt > 0 {
                let v = l.speed >= 0 ? l.speed : dd / dt
                gd.v = gd.v > 0 ? gd.v * 0.5 + v * 0.5 : v
            }
            if dd > 3 { gd.hdm = NavRoute.bearing(last.coordinate, p) }
        }
        gd.last = l
        if l.course >= 0 && gd.v > 2 { gd.hd = l.course } else if gd.v > 2, let h = gd.hdm { gd.hd = h }
        guard let r = gd.r else {
            if !gd.busy && !gd.noRoute && now.timeIntervalSince(gd.req) > 10 { reroute(gd, l) }
            mapVC.show(p, course: gd.hd ?? mapVC.heading, speed: gd.v)
            return
        }
        let s = r.snap(p, from: gd.si, legStart: gd.legStart, pending: gd.via != nil, upTo: gd.along + max(1000, gd.v * 60))
        let on = s.d <= max(30, min(80, acc * 1.5))
        gd.off = on ? 0 : gd.off + 1
        if on && gd.v > 4, let hd = gd.hd, abs((hd - s.b + 540).truncatingRemainder(dividingBy: 360) - 180) > 150 { gd.wrong += 1 } else { gd.wrong = 0 }
        if (gd.off >= 3 || gd.wrong >= 4) && !gd.busy && !gd.arrived && !gd.noRoute && now.timeIntervalSince(gd.req) > 10 {
            session?.pauseTrip(for: .rerouting, description: CarText.t("Rerouting…"))
            if now >= gd.holdUntil { voice.say(CarText.t("Rerouting…")) }
            reroute(gd, l)
        }
        if on {
            gd.si = s.i
            gd.along = s.at
            gd.noRoute = false
        }
        step(gd, r)
        mapVC.show(on ? s.c : p, course: on ? s.b : gd.hd ?? s.b, speed: gd.v,
                   approach: on && gd.guiding ? r.approach(gd.step, gd.si, gd.along, gd.v) : 0)
        guard gd.guiding else { return }
        camCheck(gd)
        estimates(gd, r)
    }

    private func reroute(_ gd: NavGuide, _ l: CLLocation) {
        gd.busy = true
        gd.req = Date()
        let via = gd.via
        NavRouter.request(from: l.coordinate, to: gd.dest, heading: gd.hd, via: via) { [weak self] res in
            guard let self = self, self.g === gd, !gd.arrived else { return }
            gd.busy = false
            if via != nil && gd.via == nil { return }
            switch res {
            case .success(let options):
                let r = options[0]
                let pendingEdit = gd.r == nil
                gd.r = r
                gd.si = 0; gd.legStart = 0; gd.along = 0; gd.step = 1; gd.said = []; gd.off = 0; gd.wrong = 0; gd.noRoute = false
                self.shownStep = -1
                self.loadCams(gd)
                if pendingEdit { self.installEdit(gd, r); return }
                self.mapVC.setRoute(r.co)
                if let last = gd.last { self.fix(last) }
            case .failure(let e):
                // Off our map: say so once and offer Apple Maps. A failed connection tries again with a later position.
                if gd.r == nil || (via != nil && e == .failed) { self.noRoute(gd.dest, .failed) }
                else if e == .noRoute && !gd.noRoute { gd.noRoute = true; self.noRoute(gd.dest, e) }
            }
        }
    }

    /// Voice once when the maneuver is far (a long stretch before it), once when it is near, and the arrival
    private func step(_ gd: NavGuide, _ r: NavRoute) {
        let st = r.st
        var i = max(1, gd.step)
        while i < st.count - 1 {
            if st[i].type == "stop" {
                if gd.off != 0 || gd.along > st[i].at || st[i].at - gd.along >= 30 { break }
                // Do not snap back onto the inbound leg after a U-turn at the stop.
                gd.legStart = min(r.stopIndex, r.cum.count - 2)
                i += 1
                if st[i].type == "depart" { i += 1 }
                if gd.via != nil {
                    gd.via = nil
                    gd.holdUntil = Date().addingTimeInterval(3)
                    let text = CarText.t("You have reached the stop")
                    voice.say(text)
                    let ok = CPAlertAction(title: CarText.t("OK"), style: .cancel) { _ in }
                    mapT.present(navigationAlert: CPNavigationAlert(titleVariants: [text], subtitleVariants: [], image: nil,
                                  primaryAction: ok, secondaryAction: nil, duration: 5), animated: true)
                    break
                }
            } else if st[i].at <= gd.along + 3 { i += 1 } else { break }
        }
        i = min(i, st.count - 1)
        gd.step = i
        let s = st[i], dd = s.at - gd.along, v = max(gd.v, 8)
        let far: Double = v > 25 ? 2000 : v > 14 ? 1000 : 400, near: Double = v > 25 ? 500 : v > 14 ? 300 : 120, k = "\(i):"
        if Date() < gd.holdUntil || s.type == "stop" {
            // Keep the session active, including estimates to the final destination.
        } else if s.type == "arrive" {
            if dd < 30 && !gd.arrived {
                voice.say(CarText.t("You have arrived"))
                arrive(gd)
                return
            } else if dd < near && dd >= 30 && !gd.said.contains(k + "n") {
                gd.said.insert(k + "n")
                // The side it is on. Without one this text is "You have arrived": too early here, and said again on arrival
                if s.mod.contains("left") || s.mod.contains("right") { voice.say(NavText.instruction(s)) }
            }
        } else if dd <= far && dd > near + 100 && !gd.said.contains(k + "f") && s.at - st[i - 1].at > far * 0.6 {
            gd.said.insert(k + "f")
            sayStep(r, i, dd)
        } else if dd <= near && !gd.said.contains(k + "n") {
            gd.said.insert(k + "n")
            gd.said.insert(k + "f")
            sayStep(r, i, dd > 35 ? dd : nil)
        }
        if shownStep != i { shownStep = i; showManeuvers(gd, r, i) }
    }

    private func sayStep(_ r: NavRoute, _ i: Int, _ d: Double?) {
        let s = r.st[i], t = NavText.instruction(s)
        var then = ""
        if i + 1 < r.st.count, r.st[i + 1].type != "arrive", r.st[i + 1].type != "stop", r.st[i + 1].at - s.at < 150 { then = CarText.t("Then %s", NavText.lc(NavText.instruction(r.st[i + 1]))) }
        let head = d.map { CarText.t("In %s, %s", NavText.spoken($0), NavText.lc(t)) } ?? t
        var parts = [String]()
        if let d = d { parts.append(CarText.t("In %s, %s", NavText.spoken(d), "")) }
        parts.append(t)
        if !then.isEmpty { parts.append(then) }
        voice.say(head + (then.isEmpty ? "" : ". " + then), parts: parts)
    }

    /// The guidance card: this maneuver and the one after it
    private func showManeuvers(_ gd: NavGuide, _ r: NavRoute, _ i: Int) {
        guard let ss = session else { return }
        var ms: [CPManeuver] = []
        for j in i..<min(i + 2, r.st.count) {
            let s = r.st[j], m = CPManeuver()
            let txt = s.type == "stop" ? (gd.via?.name ?? CarText.t("Stop")) : NavText.instruction(s)
            let road = s.type == "arrive" ? gd.name : [s.name, s.ref].filter { !$0.isEmpty }.joined(separator: " · ")
            // On the way there with the side not known, the text would say "You have arrived": the destination's name instead
            let named = s.type == "arrive" && !s.mod.contains("left") && !s.mod.contains("right")
            m.instructionVariants = road.isEmpty ? [txt] : named ? [road] : [txt + " · " + road, txt]
            m.symbolImage = NavText.symbol(s, side: j == i ? 50 : 18)
            m.initialTravelEstimates = CPTravelEstimates(distanceRemaining: NavText.measure(max(0, s.at - gd.along)), timeRemaining: r.time(from: gd.along, to: s.at))
            ms.append(m)
        }
        shown = ms
        // CPNavigationSession.h: from iOS 17.4 a maneuver must be added to the session before it is set as upcoming
        if #available(iOS 17.4, *) { ss.add(ms) }
        ss.upcomingManeuvers = ms
    }

    private func estimates(_ gd: NavGuide, _ r: NavRoute) {
        guard let ss = session, let tr = trip, let m = shown.first else { return }
        let s = r.st[min(gd.step, r.st.count - 1)]
        ss.updateEstimates(CPTravelEstimates(distanceRemaining: NavText.measure(max(0, s.at - gd.along)), timeRemaining: r.time(from: gd.along, to: s.at)), for: m)
        mapT.update(CPTravelEstimates(distanceRemaining: NavText.measure(max(0, r.dist - gd.along)), timeRemaining: r.time(from: gd.along, to: r.dist)), for: tr, with: .default)
    }

    private func arrive(_ gd: NavGuide) {
        gd.arrived = true
        gd.guiding = false
        session?.finishTrip()
        session = nil
        trip = nil
        CarLink.shared.set(false, "arrived")
        setButtons()
        if let l = here { checkStop(gd, l) }
        if !gd.stopped {
            let wait: TimeInterval = CarState.canAdd(gd.dest) ? 90 : 15
            DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
                if self?.g === gd && !gd.stopped { self?.clear() }
            }
        }
    }

    private var arrivalAlert: CPNavigationAlert?

    private func dismissArrival() {
        if let alert = arrivalAlert, mapT.currentNavigationAlert === alert {
            mapT.dismissNavigationAlert(animated: false) { _ in }
        }
        arrivalAlert = nil
    }

    private func checkStop(_ gd: NavGuide, _ l: CLLocation) {
        let age = -l.timestamp.timeIntervalSinceNow
        guard age >= 0, age <= 10, l.horizontalAccuracy >= 0, l.horizontalAccuracy < 50 else {
            gd.stopFix = nil
            return
        }
        if let previous = gd.stopFix, l.timestamp <= previous { return }
        let still = l.speed >= 0 && l.speed < 0.5 && NavRoute.m(l.coordinate, gd.dest) < 80
        let stopped = still && (gd.stopped || l.timestamp.timeIntervalSince(gd.stopFix ?? .distantPast) <= 10)
        gd.stopFix = still ? l.timestamp : nil
        guard gd.stopped != stopped else { return }
        gd.stopped = stopped
        if !stopped { dismissArrival(); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in
            if self?.g === gd { self?.clear() }
        }
        guard !gd.offered, CarState.canAdd(gd.dest) else { return }
        gd.offered = true
        let add = CPAlertAction(title: CarText.t("Add to favourites"), style: .default) { [weak self] _ in
            guard self?.g === gd, gd.stopped else { return }
            CarState.addFavourite(NavPlace(gd.dest, gd.name))
        }
        let no = CPAlertAction(title: CarText.t("No"), style: .cancel) { _ in }
        let alert = CPNavigationAlert(titleVariants: [CarText.t("You have arrived")], subtitleVariants: [gd.name],
                                      image: nil, primaryAction: add, secondaryAction: no, duration: 15)
        let present = { [weak self] in
            guard let self = self, self.g === gd, gd.stopped, CarState.canAdd(gd.dest) else { return }
            self.arrivalAlert = alert
            self.mapT.present(navigationAlert: alert, animated: true)
        }
        if mapT.currentNavigationAlert != nil { mapT.dismissNavigationAlert(animated: false) { _ in present() } }
        else { present() }
    }

    // MARK: Speed cameras (navCamsLoad and navCamCheck in index.html)

    private func loadCams(_ gd: NavGuide) {
        gd.cams = []
        gd.camSaid.removeAll()
        mapVC.setCams([])
        guard CarState.cams, let r = gd.r else { return }
        let mid = r.co[r.co.count / 2], data = CarData.shared, ok = CarNav.camsOK
        data.queue.async { [weak self] in
            let l = data.country(near: mid.latitude, mid.longitude)
            let fit = ok.contains(l) ? r.cams(data.cams(l)) : []
            DispatchQueue.main.async {
                guard let self = self, self.g === gd, gd.r?.id == r.id else { return }
                gd.cams = fit
                self.mapVC.setCams(fit.map { $0.c })
            }
        }
    }

    private func camCheck(_ gd: NavGuide) {
        guard CarState.cams, let c = gd.cams.first(where: { $0.at > gd.along - 15 }) else { return }
        let dd = c.at - gd.along, k = Int(c.at.rounded())
        guard dd <= max(400, gd.v * 25), !gd.camSaid.contains(k) else { return }
        gd.camSaid.insert(k)
        let limit = c.ms.isEmpty ? "" : CarText.t("Speed limit %s", c.ms)
        let camera = CarText.t("Speed camera ahead")
        let parts = limit.isEmpty ? [camera] : [camera, limit]
        voice.say(parts.joined(separator: ". "), after: true, parts: parts)
        let ok = CPAlertAction(title: CarText.t("OK"), style: .cancel) { _ in }
        mapT.present(navigationAlert: CPNavigationAlert(titleVariants: [CarText.t("Speed camera")], subtitleVariants: limit.isEmpty ? [] : [limit],
                                                        image: CarNav.camPicture, primaryAction: ok, secondaryAction: nil, duration: 10), animated: true)
    }

    // MARK: Messages

    private func alert(_ text: String, extra: CPAlertAction? = nil) {
        guard let ic = ic, ic.presentedTemplate == nil else { return }
        var actions = [CPAlertAction(title: CarText.t("OK"), style: .cancel) { _ in ic.dismissTemplate(animated: true) { _, _ in } }]
        if let e = extra { actions.insert(e, at: 0) }
        ic.presentTemplate(CPAlertTemplate(titleVariants: [text], actions: actions), animated: true) { _, _ in }
    }

    /// No route from our server (its map does not cover this trip yet): the driver's map app can take it
    private func noRoute(_ dest: CLLocationCoordinate2D, _ e: NavError) {
        guard e == .noRoute else { alert(CarText.t("Could not get a route. Check your connection and try again.")); return }
        let open = CPAlertAction(title: CarText.t("Open in %s", "Apple Maps"), style: .default) { [weak self] _ in
            guard let self = self else { return }
            self.ic?.dismissTemplate(animated: true) { _, _ in }
            self.end()
            if let u = URL(string: "maps://?daddr=\(dest.latitude),\(dest.longitude)&dirflg=d") { self.scene?.open(u, options: nil, completionHandler: nil) }
        }
        alert(CarText.t("Evpark cannot guide this route yet. Your map app can."), extra: open)
    }

    // MARK: Moving the map by hand: following stops until Recentre

    func mapTemplateDidShowPanningInterface(_ mapTemplate: CPMapTemplate) {
        touched()
    }

    func mapTemplateDidDismissPanningInterface(_ mapTemplate: CPMapTemplate) { held = nil }

    /// An arrow tapped: a third of the screen
    func mapTemplate(_ mapTemplate: CPMapTemplate, panWith direction: CPMapTemplate.PanDirection) {
        let t = third(direction)
        touched()
        mapVC.panBy(t.width, t.height)
    }

    /// An arrow held down: the map keeps moving until it is let go
    func mapTemplate(_ mapTemplate: CPMapTemplate, panBeganWith direction: CPMapTemplate.PanDirection) {
        let run = held != nil
        held = third(direction)
        if !run { glide() }
    }

    func mapTemplate(_ mapTemplate: CPMapTemplate, panEndedWith direction: CPMapTemplate.PanDirection) { held = nil }

    private func third(_ d: CPMapTemplate.PanDirection) -> CGSize {
        let w = mapVC.view.bounds.width / 3, h = mapVC.view.bounds.height / 3
        return CGSize(width: d.contains(.right) ? w : d.contains(.left) ? -w : 0, height: d.contains(.down) ? h : d.contains(.up) ? -h : 0)
    }

    private func glide() {
        guard let t = held else { return }
        touched()
        mapVC.panBy(t.width / 18, t.height / 18, animated: false)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0 / 30) { [weak self] in self?.glide() }
    }

    func mapTemplateDidBeginPanGesture(_ mapTemplate: CPMapTemplate) {
        touched()
    }

    /// The finger on the car's screen. CarPlay gives its way since the last call, not since the pan began
    func mapTemplate(_ mapTemplate: CPMapTemplate, didUpdatePanGestureWithTranslation translation: CGPoint, velocity: CGPoint) {
        touched()
        mapVC.panBy(-translation.x, -translation.y, animated: false)
    }
}
