import CarPlay
import CoreLocation
import MapKit
import UIKit

// CarPlay screen for Evpark: a home grid with one large picture button per tool (nearest, fast, free now, favourites),
// each opening charging places on the car's map, with live free/busy status where the country publishes it
// (France, Netherlands) and the operator's list price where we have one.
// Uses the same files as the app: https://evpark.si/stations/<country>.json, tariffs.json and the live branch.
// Shows only in builds signed with CarPlay.entitlements (com.apple.developer.carplay-charging, granted by Apple on
// 21 December 2026); see store-kit/carplay/APPLE-IZIN-BASVURUSU.md.

// MARK: - Labels in the app's 14 languages

enum CarText {
    static let langs = ["en", "tr", "de", "es", "fr", "it", "pt", "nl", "pl", "ru", "ar", "ko", "zh", "ja"]
    static let deviceLang: String = {
        for p in Locale.preferredLanguages {
            let c = String(p.prefix(2)).lowercased()
            if langs.contains(c) { return c }
        }
        return "en"
    }()
    /// The language chosen in the app (sent by the phone part, see CarNav.swift), else the phone's
    static var lang: String {
        if let l = UserDefaults.standard.string(forKey: "evp.car.lang"), langs.contains(l) { return l }
        return deviceLang
    }
    // English key: [tr, de, es, fr, it, pt, nl, pl, ru, ar, ko, zh, ja]
    static let table: [String: [String]] = [
        "Nearest charger": ["En yakın şarj", "Nächste Ladestation", "Cargador más cercano", "Borne la plus proche", "Colonnina più vicina", "Carregador mais próximo", "Dichtstbijzijnde lader", "Najbliższa ładowarka", "Ближайшая зарядка", "أقرب شاحن", "가장 가까운 충전소", "最近的充電站", "最寄りの充電器"],
        "Cheap DC": ["Ucuz DC", "Günstig DC laden", "DC económico", "DC à bas prix", "DC economica", "DC económico", "Goedkoop DC-laden", "Tanie DC", "DC недорого", "شحن DC اقتصادي", "저렴한 DC", "平價直流充電", "格安DC充電"],
        "No DC prices nearby.": ["Yakında fiyatı bilinen DC istasyonu yok.", "Keine DC-Preise in der Nähe.", "No hay precios de DC cerca.", "Aucun tarif DC à proximité.", "Nessun prezzo DC nelle vicinanze.", "Sem preços DC nas proximidades.", "Geen DC-prijzen in de buurt.", "Brak cen DC w pobliżu.", "Рядом нет известных цен на DC.", "لا تتوفر أسعار شحن DC بالقرب منك.", "주변에 요금 정보가 있는 DC 충전소가 없습니다.", "附近沒有已知價格的直流充電站。", "付近に料金がわかるDC充電所はありません。"],
        "Fast charger": ["Hızlı şarj", "Schnelllader", "Carga rápida", "Recharge rapide", "Ricarica rapida", "Carregamento rápido", "Snellader", "Szybka ładowarka", "Быстрая зарядка", "شحن سريع", "급속 충전", "快充", "急速充電"],
        "Free now": ["Şu an boş", "Jetzt frei", "Libre ahora", "Libre maintenant", "Libero ora", "Livre agora", "Nu vrij", "Wolne teraz", "Свободно сейчас", "متاح الآن", "지금 사용 가능", "目前空閒", "空きあり"],
        "Directions": ["Yol tarifi", "Route", "Cómo llegar", "Itinéraire", "Indicazioni", "Direções", "Route", "Trasa", "Маршрут", "الاتجاهات", "길찾기", "路線", "経路"],
        "Free now: %d of %d": ["Şu an boş: %d / %d", "Jetzt frei: %d von %d", "Libres ahora: %d de %d", "Libres maintenant : %d sur %d", "Liberi ora: %d su %d", "Livres agora: %d de %d", "Nu vrij: %d van %d", "Wolne teraz: %d z %d", "Свободно сейчас: %d из %d", "متاح الآن: %d من %d", "지금 빈자리: %d / %d", "目前空位：%d / %d", "今空き：%d / %d"],
        "Free: %d of %d": ["Boş: %d / %d", "Frei: %d von %d", "Libres: %d de %d", "Libres : %d sur %d", "Liberi: %d su %d", "Livres: %d de %d", "Vrij: %d van %d", "Wolne: %d z %d", "Свободно: %d из %d", "متاح: %d من %d", "빈자리: %d / %d", "空位：%d / %d", "空き：%d / %d"],
        "Fast DC free: %d of %d": ["Hızlı DC boş: %d / %d", "DC-Schnelllader frei: %d von %d", "DC rápidos libres: %d de %d", "DC rapides libres : %d sur %d", "DC veloci liberi: %d su %d", "DC rápidos livres: %d de %d", "Snelladers vrij: %d van %d", "Szybkie DC wolne: %d z %d", "Быстрые DC свободно: %d из %d", "شواحن DC السريعة المتاحة: %d من %d", "DC 급속 빈자리: %d / %d", "直流快充空位：%d / %d", "DC急速の空き：%d / %d"],
        "Live status, %d min ago": ["Canlı durum, %d dk önce", "Live-Status, vor %d Min.", "Estado en directo, hace %d min", "État en direct, il y a %d min", "Stato in tempo reale, %d min fa", "Estado em direto, há %d min", "Live status, %d min geleden", "Stan na żywo, %d min temu", "Статус онлайн, %d мин назад", "الحالة المباشرة، قبل %d دقيقة", "실시간 상태, %d분 전", "即時狀態，%d 分鐘前", "リアルタイム状況、%d分前"],
        "No stations here. Move the map.": ["Burada istasyon yok. Haritayı kaydırın.", "Hier keine Ladestationen. Karte verschieben.", "No hay estaciones aquí. Mueve el mapa.", "Aucune borne ici. Déplacez la carte.", "Nessuna stazione qui. Sposta la mappa.", "Sem estações aqui. Mova o mapa.", "Hier geen laadpalen. Verschuif de kaart.", "Brak stacji w tym miejscu. Przesuń mapę.", "Здесь нет станций. Сдвиньте карту.", "لا توجد محطات هنا. حرّك الخريطة.", "여기에는 충전소가 없습니다. 지도를 옮겨 주세요.", "這裡沒有充電站，請移動地圖。", "ここに充電スポットはありません。地図を動かしてください。"],
        "No matching stations nearby.": ["Yakında uygun istasyon yok.", "Keine passende Ladestation in der Nähe.", "No hay estaciones adecuadas cerca.", "Aucune borne adaptée à proximité.", "Nessuna stazione adatta nelle vicinanze.", "Nenhuma estação adequada por perto.", "Geen passende laadpaal in de buurt.", "Brak odpowiedniej stacji w pobliżu.", "Поблизости нет подходящих станций.", "لا توجد محطات مناسبة بالقرب منك.", "근처에 맞는 충전소가 없습니다.", "附近沒有合適的充電站。", "近くに該当する充電スポットがありません。"],
        "Looking for stations…": ["İstasyonlar aranıyor…", "Ladestationen werden gesucht…", "Buscando estaciones…", "Recherche de bornes…", "Ricerca delle stazioni…", "A procurar estações…", "Laadpalen zoeken…", "Szukanie stacji…", "Ищем станции…", "جارٍ البحث عن محطات…", "충전소를 찾는 중…", "正在尋找充電站…", "充電スポットを探しています…"],
        "Location is not available.": ["Konum kullanılamıyor.", "Standort ist nicht verfügbar.", "La ubicación no está disponible.", "La localisation n'est pas disponible.", "La posizione non è disponibile.", "A localização não está disponível.", "Locatie is niet beschikbaar.", "Lokalizacja jest niedostępna.", "Геолокация недоступна.", "الموقع غير متاح.", "위치를 사용할 수 없습니다.", "無法取得位置。", "位置情報を利用できません。"],
        "%d charge points": ["%d şarj noktası", "%d Ladepunkte", "%d puntos de carga", "%d points de charge", "%d punti di ricarica", "%d pontos de carregamento", "%d laadpunten", "%d punktów ładowania", "Точек зарядки: %d", "%d نقاط شحن", "충전기 %d기", "%d 個充電樁", "充電口 %d 口"],
        "Charging station": ["Şarj istasyonu", "Ladestation", "Estación de carga", "Borne de recharge", "Stazione di ricarica", "Posto de carregamento", "Laadstation", "Stacja ładowania", "Зарядная станция", "محطة شحن", "충전소", "充電站", "充電スポット"],
        "OK": ["Tamam", "OK", "OK", "OK", "OK", "OK", "OK", "OK", "ОК", "حسنًا", "확인", "確定", "OK"],
    ]
    /// Translated label; %d, %@ and %s (the page's placeholder) are filled in order from args.
    static func t(_ key: String, _ args: CustomStringConvertible...) -> String {
        var s = key
        let l = lang
        if l != "en", let row = table[key] ?? nav[key], let i = langs.firstIndex(of: l), i - 1 < row.count { s = row[i - 1] }
        var out = "", rest = Substring(s), k = 0
        while let r = rest.range(of: "%") {
            out += rest[..<r.lowerBound]
            let after = rest[r.upperBound...]
            if let c = after.first, c == "d" || c == "@" || c == "s", k < args.count {
                out += args[k].description; k += 1; rest = after.dropFirst()
            } else { out += "%"; rest = after }
        }
        return out + rest
    }
}

// MARK: - Diary

/// The car screen's last steps (when it connected, what was tapped, what CarPlay answered), kept only on the phone. No place in it.
/// A car that behaves unlike the simulator can be understood from it afterwards.
enum CarDiary {
    private static let queue = DispatchQueue(label: "si.evpark.cardiary", qos: .utility)
    private static let file = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("car-diary.txt")

    static func add(_ step: String) {
        let at = Date()
        queue.async {
            var lines = ((try? String(contentsOf: file, encoding: .utf8)) ?? "").split(separator: "\n").suffix(199).map(String.init)
            lines.append(ISO8601DateFormatter().string(from: at) + " " + step)
            try? lines.joined(separator: "\n").write(to: file, atomically: true, encoding: .utf8)
        }
    }

    /// The same for an answer of CarPlay's: ok, or the error's name and number
    static func add(_ step: String, _ ok: Bool, _ error: Error?) {
        if ok { add(step + " ok"); return }
        let e = error as NSError?
        add("\(step) failed \(e?.domain ?? "") \(e?.code ?? 0)")
    }
}

// MARK: - Data (same files and rules as the app)

struct CarSite {
    var lat: Double, lon: Double, dist: Double
    var name: String, ops: [String], pts: Int, dc: Int, kw: Double
    var own: (op: String, ac: Double, dc: Double)? = nil  // the station's own prices, where they are published
    var dcPrice: String? = nil  // Cheap DC: the same quote in the list and on the card
}

struct CarLive { var f = 0, b = 0, o = 0, df = 0, dn = 0, n = 0 }

final class CarData {
    static let shared = CarData()
    /// Which country a place is in: that of the nearest of these points (latitude, longitude). The same line stands in index.html (CC)
    /// and in CarData.java; store-kit/probe/countries.mjs checks all three.
    private static let points = "tr 36.8 32.5 37.3 39.3 41.1 26.7|en 51.9 0.9 59.3 -4.4 52.3 -3.4 60.3 -3.5|de 53.25 8.65 47.8 11.05 47.7 9.5 47.55 10.1 51.1 14.7 47.8 7.7 51.1 6.4 50.85 6.4 49.6 6.75 53.95 6.75 50.05 6.55 51 6.25 48.5 12.9 48.95 13.35 51.05 14.8|es 28.9 -17.9 41.6 0.5 37.6 -6.3 43.6 -7.8 41.9 -1.3 42.8 -3 40.4 -6.4 41 2.5|fr 50.95 2.55 42 8.45 43.9 -0.45 50.45 3.05 47.95 7.1 46.2 6.35 43.8 2.35 49.4 6.15 48.5 6.55 46.9 6.35 49.35 5.9 45.55 6.25 46.3 5.95 43.55 5.6 48.9 6.45 49.6 5.15 47.8 7.4 48.1 -0.8 46.05 6.25 47.6 7.3 50.35 3.35 -21.1 55.5 16.2 -61.5 14.6 -61|it 41.1 8.1 42 11.3 45.55 7.7 46.55 12.45 46.85 11.5 44.75 8.9 45.85 8.6 46.45 10.8 46 9.25|pt 32.2 -18.3 40.6 -7.5 37.5 -24.9 39.7 -26.7 37.7 -8.5 38.7 -8.8 36 -24.7|nl 51.35 5.7 51 5.9 53.65 6.1 51.4 3.9|pl 51.15 15.2 50.65 22.2|ru 47.5 136.4 57 25.7 50.5 113.4 48.3 40.4|ar 24.3 54.4|us 35.4 -104.5 46.4 -123.1 43 -72.1 35.9 -114.4 27.6 -98.6 39.4 -95.6 43.3 -123.4 46.8 -95.9 29.5 -81.2 44.2 -85.6 35.2 -106.1 42.1 -95.2 38.3 -109.1 40.7 -77.2 44.5 -118.1 32.3 -116.2 61.2 -149.9 21.3 -157.9 57.5 -134.5|ca 45.4 -81.1 52.4 -125.3 48.1 -51.9 48.4 -126.3 51.5 -123.4 47.1 -72.2 50.9 -95.2 47.3 -77.5 52.7 -130.8 52.5 -127.9 44.9 -61.1 55.9 -107.3 53.5 -118.6 60.7 -135 62.5 -114.4|au -33.87 151.21 -37.81 144.96 -27.47 153.03 -31.95 115.86 -34.93 138.6 -35.28 149.13 -42.88 147.33 -12.46 130.84 -23.7 133.88 -19.26 146.82|sg 1.35 103.82|ko 37.57 126.98 35.18 129.08 35.87 128.6 35.16 126.85 36.35 127.38 33.5 126.53 37.75 128.9|zh 25.03 121.56 24.15 120.67 22.63 120.3 22.99 120.21 23.98 121.6|ja 35.68 139.69 34.69 135.5 35.18 136.91 43.06 141.35 33.59 130.4 38.27 140.87 34.39 132.46 26.21 127.68 36.56 136.66|be 51.1 4.1 51.05 3.55 51 2.75 50.5 5.8 51.05 5.55 49.7 5.55 51 5.25 51.05 3.85 50.65 4.6 50.7 3.65 49.95 5.65|lu 49.5 6.15 49.9 5.9 49.65 6.25|at 46.9 12.6 48.25 13.75 47.3 10 47.15 9.8 47.25 10.55 47.45 10 47.05 11.4|ch 47.3 8.15 46.25 6.2 46.05 9.05 47.5 9.4 46.35 7.25 47.45 7.5 46.8 6.55 46.5 7.65 46.65 9.85 47.05 9.6|dk 56.45 9.3"
    static let centers: [String: [(Double, Double)]] = {
        var out: [String: [(Double, Double)]] = [:]
        for part in CarData.points.split(separator: "|") {
            let a = part.split(separator: " ")
            var l: [(Double, Double)] = []
            for i in stride(from: 1, to: a.count - 1, by: 2) {
                if let la = Double(a[i]), let lo = Double(a[i + 1]) { l.append((la, lo)) }
            }
            out[String(a[0])] = l
        }
        return out
    }()
    /// How far a country is: the distance to its nearest point.
    private static func far(_ l: String, _ lat: Double, _ lon: Double) -> Double {
        var d = Double.infinity
        for p in centers[l] ?? [] { d = min(d, km(lat, lon, p.0, p.1)) }
        return d
    }
    static let liveCountries: Set<String> = ["fr", "nl"]

    // pac, pdc: the station's own prices per kWh, where the country publishes them (index.html ownPr); 0: not known
    private struct St {
        let lat: Double, lon: Double, kw: Double, pts: Int, op: String, name: String, dc: Int, pac: Double, pdc: Double
        let dcLow: Double?  // nil only when no station DC tariff is referenced
    }
    // sync-web.sh writes this only for ucuzdc=1. Read the signed bundle, never the network or a previous build's defaults.
    private struct DCConfig: Decodable {
        let ucuzdc: Int
        let ranges: [String: [String: [Double]]]
        let rules: [String: [String: DCRule]]
    }
    private struct DCRule: Decodable {
        let alias, site: String?
        let through, lowThrough: Double?
        let prices, powers: [Double]?
    }
    private static let dcConfig: DCConfig? = {
        let url = Bundle.main.bundleURL.appendingPathComponent("public/ucuzdc.json")
        guard let d = try? Data(contentsOf: url), let config = try? JSONDecoder().decode(DCConfig.self, from: d),
              config.ucuzdc == 1 else { return nil }
        return config
    }()
    static var cheapDCEnabled: Bool { dcConfig != nil }
    private struct LiveFile { let at: Date, fetched: Date, src: String, grid: [String: [[Double]]] }
    private var stations: [String: [St]] = [:]
    private var live: [String: LiveFile] = [:]
    private var tariffs: [String: Any]?
    private var tariffsAt = Date.distantPast
    let queue = DispatchQueue(label: "si.evpark.cardata")

    static func km(_ a: Double, _ b: Double, _ c: Double, _ d: Double) -> Double {
        let x = (d - b) * .pi / 180 * cos((a + c) / 2 * .pi / 180), y = (c - a) * .pi / 180
        return sqrt(x * x + y * y) * 6371
    }

    /// Posted on the main thread: a newer file than the one in use has come from evpark.si, or the live status
    static let fresh = Notification.Name("evpark.cardata.fresh")
    private var asked: [String: Date] = [:]
    /// A weak network has to end somewhere: 15 seconds without an answer, a minute for a whole file
    private let web: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 15
        c.timeoutIntervalForResource = 60
        c.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: c)
    }()

    /// Asks for a file, at most once a minute; done runs on the data queue, with nil when nothing came.
    private func ask(_ key: String, _ url: String, _ done: @escaping (Data?) -> Void) {
        if let t = asked[key], Date().timeIntervalSince(t) < 60 { return }
        asked[key] = Date()
        guard let u = URL(string: url) else { return }
        web.dataTask(with: u) { [queue] d, r, _ in
            let got = (r as? HTTPURLResponse)?.statusCode == 200 ? d : nil
            queue.async { done(got) }
        }.resume()
    }

    private func cacheURL(_ path: String) -> URL {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("car-" + path.replacingOccurrences(of: "/", with: "-"))
    }

    /// A newer copy from evpark.si when the one kept on the phone is older than maxAge. Nobody waits for it: fresh says when it is there.
    private func renew(_ path: String, _ maxAge: TimeInterval) {
        let c = cacheURL(path)
        if let at = (try? FileManager.default.attributesOfItem(atPath: c.path))?[.modificationDate] as? Date,
           Date().timeIntervalSince(at) < maxAge { return }
        ask(path, "https://evpark.si/" + path) { [self] got in
            guard let d = got else { return }
            let same = (try? Data(contentsOf: c)) == d
            // A network's sign-in page is not our file
            guard same || (try? JSONSerialization.jsonObject(with: d)) is [String: Any] else { return }
            try? d.write(to: c, options: .atomic)
            if same { return }
            if path == "tariffs.json" { tariffs = nil }
            if path.hasPrefix("stations/") { stations[String(path.dropFirst(9).dropLast(5))] = nil }
            if path.hasPrefix("cams/") { camFiles[String(path.dropFirst(5).dropLast(5))] = nil }
            DispatchQueue.main.async { NotificationCenter.default.post(name: CarData.fresh, object: nil) }
        }
    }

    /// What the phone has at once: the last copy from evpark.si, else the copy inside the app. The driver must never look at an empty
    /// map because the car is in a tunnel or on a weak network.
    func data(_ path: String, maxAge: TimeInterval) -> Data? {
        renew(path, maxAge)
        return (try? Data(contentsOf: cacheURL(path))) ?? (try? Data(contentsOf: Bundle.main.bundleURL.appendingPathComponent("public/" + path)))
    }

    private static func num(_ a: Any) -> Double? { (a as? NSNumber)?.doubleValue }

    private static func amount(_ a: Any) -> Double {
        guard let n = a as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return 0 }
        let v = n.doubleValue
        return v > 0 && v <= 100000 ? v : 0
    }

    private func load(_ l: String) -> [St] {
        if let s = stations[l] { renew("stations/\(l).json", 86400); return s }
        return autoreleasepool { read(l) }
    }

    private func read(_ l: String) -> [St] {
        guard let d = data("stations/\(l).json", maxAge: 86400),
              let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
              let rows = j["s"] as? [[Any]] else { return [] }
        let ops = j["ops"] as? [String] ?? []
        let pr = j["pr"] as? [[Any]] ?? []
        let prices = pr.map { $0.first.flatMap { CarData.num($0) } ?? 0 }
        func own(_ r: [Any], _ i: Int) -> Double {
            guard r.count > i, let n = CarData.num(r[i]), n >= 1, n <= Double(prices.count) else { return 0 }
            return prices[Int(n) - 1]
        }
        // pr is [upper, daily minimum, start fee, ...], indexed from 1. A broken reference is not a network price.
        func dcLow(_ r: [Any]) -> Double? {
            guard r.count > 10, !(r[10] is NSNull), CarData.num(r[10]) != 0 else { return nil }
            guard let i = Int(exactly: CarData.amount(r[10])), i > 0, i <= pr.count,
                  let first = pr[i - 1].first, CarData.amount(first) > 0 else { return 0 }
            let p = pr[i - 1]
            return p.count < 2 || CarData.num(p[1]) == 0 ? CarData.amount(first) : CarData.amount(p[1])
        }
        let cheap = CarData.cheapDCEnabled
        let s: [St] = rows.compactMap { r in
            guard r.count >= 6, let la = CarData.num(r[0]), let lo = CarData.num(r[1]) else { return nil }
            let kw = CarData.num(r[2]) ?? 0, pts = max(1, Int(CarData.num(r[3]) ?? 1)), oi = Int(CarData.num(r[4]) ?? -1)
            let dc = (r.count > 6 ? CarData.num(r[6]).map { Int($0) } : nil) ?? (kw >= 50 ? pts : 0)
            return St(lat: la, lon: lo, kw: kw, pts: pts, op: oi >= 0 && oi < ops.count ? ops[oi] : "",
                      name: r[5] as? String ?? "", dc: dc, pac: own(r, 9), pdc: own(r, 10), dcLow: cheap ? dcLow(r) : nil)
        }
        stations[l] = s
        return s
    }

    /// Country file for this spot: of the two nearest countries, the one with a station closest to it.
    private func closest(_ lat: Double, _ lon: Double) -> (String, [St]) {
        var byDist: [(String, Double)] = []
        for l in CarData.centers.keys { byDist.append((l, CarData.far(l, lat, lon))) }
        byDist.sort { $0.1 < $1.1 }
        let cands = byDist.prefix(2).map { $0.0 }
        var best = ("", [St](), Double.infinity)
        for l in cands {
            let s = load(l)
            let m = s.reduce(Double.infinity) { min($0, CarData.km(lat, lon, $1.lat, $1.lon)) }
            if m < best.2 { best = (l, s, m) }
            if m < 0.5 { break }  // right beside one: the neighbour country's file cannot have a nearer one worth reading it for
        }
        return (best.0, best.1)
    }

    /// fast: only stations with a DC charger of 50 kW or more. within: how far to look, in kilometres.
    func sites(near lat: Double, _ lon: Double, max n: Int, fast: Bool = false, within: Double = 50) -> (String, [CarSite]) {
        let best = closest(lat, lon)
        let near = best.1.filter { !fast || ($0.dc > 0 && $0.kw >= 50) }.map { ($0, CarData.km(lat, lon, $0.lat, $0.lon)) }.filter { $0.1 < within }.sorted { $0.1 < $1.1 }
        var out: [CarSite] = []
        for (s, dist) in near {
            if let i = out.firstIndex(where: { CarData.km($0.lat, $0.lon, s.lat, s.lon) <= 0.15 }) {
                out[i].pts += s.pts; out[i].dc += s.dc; out[i].kw = max(out[i].kw, s.kw)
                if !s.op.isEmpty && !out[i].ops.contains(s.op) { out[i].ops.append(s.op) }
                if out[i].name.isEmpty { out[i].name = s.name }
                if s.pac + s.pdc > 0 {
                    // The nearest one's price; another row of the same operator may add the kind it lacks
                    if out[i].own == nil { out[i].own = (s.op, s.pac, s.pdc) } else if let o = out[i].own, o.op == s.op {
                        out[i].own = (o.op, o.ac > 0 ? o.ac : s.pac, o.dc > 0 ? o.dc : s.pdc)
                    }
                }
                continue
            }
            if out.count >= n { if let last = out.last, dist > last.dist + 0.2 { break }; continue }
            out.append(CarSite(lat: s.lat, lon: s.lon, dist: dist, name: s.name, ops: s.op.isEmpty ? [] : [s.op],
                               pts: s.pts, dc: s.dc, kw: s.kw, own: s.pac + s.pdc > 0 ? (s.op, s.pac, s.pdc) : nil))
        }
        return (best.0, out)
    }

    /// The country file for this spot (the same choice as sites(near:)).
    func country(near lat: Double, _ lon: Double) -> String { sites(near: lat, lon, max: 1).0 }

    private var camFiles: [String: [(Double, Double, String)]] = [:]

    /// Speed cameras of a country from OpenStreetMap (cams/<country>.json, the file the app's camera layer uses): lat, lon, limit.
    func cams(_ l: String) -> [(Double, Double, String)] {
        if let c = camFiles[l] { renew("cams/\(l).json", 86400); return c }
        guard let d = data("cams/\(l).json", maxAge: 86400),
              let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let rows = j["c"] as? [[Any]] else { return [] }
        let c: [(Double, Double, String)] = rows.compactMap { r in
            guard r.count >= 2, let la = CarData.num(r[0]), let lo = CarData.num(r[1]) else { return nil }
            let ms = r.count > 2 ? (r[2] as? String ?? (r[2] as? NSNumber)?.stringValue ?? "") : ""
            return (la, lo, ms)
        }
        camFiles[l] = c
        return c
    }

    private var noLive: Set<String> = []
    /// The live file of this country has come, or it was asked for in vain
    func liveKnown(_ l: String) -> Bool { live[l] != nil || noLive.contains(l) }

    private func askLive(_ l: String) {
        if let f = live[l], Date().timeIntervalSince(f.fetched) < 240 { return }
        ask("live/" + l, "https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/\(l).json") { [self] got in
            noLive.insert(l)
            if let d = got, let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
               let ds = j["d"] as? String, let at = CarData.date(ds), let p = j["p"] as? [[Any]] {
                var g: [String: [[Double]]] = [:]
                for row in p {
                    let v = row.compactMap { CarData.num($0) }
                    guard v.count >= 8 else { continue }
                    g["\(Int(floor(v[0] * 100))):\(Int(floor(v[1] * 100)))", default: []].append(v)
                }
                live[l] = LiveFile(at: at, fetched: Date(), src: j["src"] as? String ?? "", grid: g)
            }
            DispatchQueue.main.async { NotificationCenter.default.post(name: CarData.fresh, object: nil) }
        }
    }

    // Live free/busy: only where the country publishes it; ignored when older than 3 hours.
    func liveAt(_ l: String, _ lat: Double, _ lon: Double) -> (CarLive, Date, String)? {
        guard CarData.liveCountries.contains(l) else { return nil }
        askLive(l)
        guard let f = live[l], Date().timeIntervalSince(f.at) < 3 * 3600 else { return nil }
        var o = CarLive()
        let a = Int(floor(lat * 100)), b = Int(floor(lon * 100))
        for x in (a - 1)...(a + 1) { for y in (b - 1)...(b + 1) {
            for v in f.grid["\(x):\(y)"] ?? [] where CarData.km(lat, lon, v[0], v[1]) <= 0.15 {
                o.f += Int(v[2]); o.b += Int(v[3]); o.o += Int(v[4]); o.df += Int(v[6]); o.dn += Int(v[7]); o.n += 1
            }
        } }
        return o.n > 0 && o.f + o.b + o.o > 0 ? (o, f.at, f.src) : nil
    }

    static func date(_ s: String) -> Date? {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = f.date(from: s) { return d }
        f.formatOptions = [.withInternetDateTime]
        return f.date(from: s)
    }

    /// Whether an operator belongs to a network of our price list: netIs in index.html, word for word. A first word that says too
    /// little by itself ("e-POwer", "K-Şarj", "Charge AD") is read with the next one, so that Enyakıt or KES never get another
    /// network's price; one of two letters (bp, SP) has to stand as a word; Tesla Destination chargers are not Superchargers.
    static func isNet(_ op: String, _ net: String) -> Bool {
        func words(_ x: String) -> [String] {
            x.lowercased().replacingOccurrences(of: "株式会社", with: "")
                .replacingOccurrences(of: "\\(.*?\\)", with: " ", options: .regularExpression)
                .replacingOccurrences(of: "[^\\p{L}\\p{N}+]+", with: " ", options: .regularExpression)
                .split(separator: " ").map(String.init)
        }
        let o = words(op), w = words(net), a = o.joined()
        guard let first = w.first, !a.isEmpty, !o.contains("destination") else { return false }
        let k = first.count == 1 || first == "charge" || first == "city" ? w.prefix(2).joined() : first
        return o[0] == k || a.hasPrefix(w.joined()) || (k.count > 2 && a.hasPrefix(k))
    }

    private func tariff(_ l: String) -> [String: Any]? {
        if tariffs == nil || Date().timeIntervalSince(tariffsAt) > 6 * 3600, let d = data("tariffs.json", maxAge: 6 * 3600),
           let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] {
            tariffs = j; tariffsAt = Date()
        }
        return (tariffs?["countries"] as? [String: Any])?[l] as? [String: Any]
    }

    private static func money(_ n: String, _ cur: String, _ suffix: Bool) -> String {
        let l = CarText.lang
        return suffix || ["de", "es", "fr", "it", "pt", "pl", "ru"].contains(l) ? n + "\u{a0}" + cur : cur + (l == "nl" ? "\u{a0}" : "") + n
    }

    /// Price the individual DC rows before grouping. A nearby AC charger or another operator must never lend its price.
    func cheapDC(near center: CLLocationCoordinate2D, from car: CLLocationCoordinate2D, max n: Int) -> (String, [CarSite]) {
        guard let config = Self.dcConfig, n > 0 else { return ("", []) }
        let (country, rows) = closest(center.latitude, center.longitude)
        guard let c = tariff(country), let cur = c["cur"] as? String, !cur.isEmpty else { return (country, []) }
        let suffix = (Self.num(c["suffix"] ?? 0) ?? 0) != 0
        let nets = c["nets"] as? [[Any]] ?? [], ranges = config.ranges[country] ?? [:]
        let rules = config.rules[country] ?? [:]
        // Only the network lookup is shared. Two rows of one operator can
        // have different hosts, rated powers and station-specific prices.
        var networks: [String: [Any]] = [:]
        func rate(_ s: St) -> (Double, Double) {
            if let low = s.dcLow { return (low, s.pdc) }
            if networks[s.op] == nil {
                networks[s.op] = nets.first { net in
                    guard let name = net.first as? String else { return false }
                    return rules[name]?.alias == s.op || Self.isNet(s.op, name)
                } ?? []
            }
            guard let net = networks[s.op], net.count > 2, let name = net[0] as? String,
                  Self.amount(net[2]) > 0 else { return (0, 0) }
            let rule = rules[name]
            if let site = rule?.site, s.name.range(of: site, options: [.regularExpression, .caseInsensitive]) == nil {
                return (0, 0)
            }
            if (rule?.through != nil || rule?.lowThrough != nil) && !(s.kw > 0) { return (0, 0) }
            let endpoint = rule?.powers?.firstIndex(of: s.kw)
            if rule?.powers != nil && endpoint == nil { return (0, 0) }
            let lower = rule?.through.map { s.kw <= $0 } ?? false
            let v = Self.amount(net[lower ? 1 : 2])
            if v > 0, let p = lower ? rule?.prices : ranges[name], p.count >= 2, p.contains(v) {
                if let i = endpoint, i < 2 { return (p[i], p[i]) }
                if let through = rule?.lowThrough, s.kw <= through { return (p[0], p[0]) }
                return (p[0], p[1])
            }
            // A changed 50 kW reference cannot establish a new 75 kW price.
            return endpoint == 1 ? (0, 0) : (v, v)
        }
        var offers: [(s: St, low: Double, high: Double, dist: Double)] = []
        for s in rows where s.dc > 0 && Self.km(center.latitude, center.longitude, s.lat, s.lon) < 50 {
            let (low, high) = rate(s)
            guard low > 0, low <= high, high <= 100000 else { continue }
            offers.append((s, low, high, Self.km(car.latitude, car.longitude, s.lat, s.lon)))
        }
        // Use the upper price, then unrounded distance from the car, even after panning.
        offers.sort { a, b in a.high == b.high ? a.dist < b.dist : a.high < b.high }
        let f = NumberFormatter()
        f.locale = NavText.numbers
        f.minimumIntegerDigits = 1
        f.minimumFractionDigits = cur == "¥" || cur == "₩" ? 0 : 2
        f.maximumFractionDigits = 4
        func fmt(_ v: Double) -> String { f.string(from: NSNumber(value: v)) ?? String(v) }
        var out: [CarSite] = []
        for a in offers {
            let s = a.s
            if out.contains(where: { Self.km($0.lat, $0.lon, s.lat, s.lon) <= 0.15 }) { continue }
            let value = a.low == a.high ? fmt(a.high) : fmt(a.low) + "–" + fmt(a.high)
            out.append(CarSite(lat: s.lat, lon: s.lon, dist: a.dist, name: s.name, ops: s.op.isEmpty ? [] : [s.op],
                               pts: s.pts, dc: s.dc, kw: s.kw, dcPrice: Self.money(value, cur, suffix) + "/kWh"))
            if out.count == n { break }
        }
        return (country, out)
    }

    /// The operator's list price for what this place has (AC, DC), from tariffs.json, in the forms a card can show, the fullest first:
    /// "AC ₺10,99 · DC ₺12,99 /kWh", then without the unit. When several operators share the place, whose price it is always stands
    /// with it: "ZES: AC ₺10,99 · DC ₺12,99", then closer together, then the fast price alone. Empty when we have no price.
    func price(_ l: String, _ s: CarSite) -> [String] {
        guard let c = tariff(l), let nets = c["nets"] as? [[Any]], !nets.isEmpty else { return [] }
        let cur = c["cur"] as? String ?? "", suffix = (CarData.num(c["suffix"] ?? 0) ?? 0) != 0
        let two = NumberFormatter()
        two.locale = NavText.numbers
        two.minimumFractionDigits = 2
        two.maximumFractionDigits = 2
        two.minimumIntegerDigits = 1
        func fmt(_ v: Double) -> String {
            let n = v >= 100 ? String(Int(v.rounded())) : two.string(from: NSNumber(value: v)) ?? String(format: "%.2f", v)
            // The sign stands where the language of the words writes it, like sym() on the phone: "0,54 €", "€ 0,54", "€0.54"
            return Self.money(n, cur, suffix)
        }
        // Without a known power (0) both prices stand
        let hasAC = s.kw == 0 || s.dc < s.pts, hasDC = s.kw == 0 || s.dc > 0
        func forms(_ op: String, _ ac: Double, _ dc: Double) -> [String] {
            let p = [hasAC && ac > 0 ? "AC " + fmt(ac) : "", hasDC && dc > 0 ? "DC " + fmt(dc) : ""].filter { !$0.isEmpty }
            guard let main = p.last else { return [] }
            let both = p.joined(separator: " · "), close = p.joined(separator: " ")
            if s.ops.count < 2 || op.isEmpty { return ["\(both) /kWh", both] }
            return ["\(op): \(both) /kWh", "\(op): \(both)", "\(op) \(close)", "\(op): \(main) /kWh", "\(op): \(main)", "\(main) · \(op)"]
        }
        // The station's own price goes before the operator's list
        if let o = s.own {
            let f = forms(o.op, o.ac, o.dc)
            if !f.isEmpty { return f }
        }
        for op in s.ops {
            guard let n = nets.first(where: { CarData.isNet(op, $0.first as? String ?? "") }) else { continue }
            let f = forms(op, n.count > 1 ? CarData.num(n[1]) ?? 0 : 0, n.count > 2 ? CarData.num(n[2]) ?? 0 : 0)
            if !f.isEmpty { return f }
        }
        return []
    }
}

// MARK: - CarPlay scene

/// What can go wrong between the app and the car is answered here, never left to CarPlay: a call that fails without a closure
/// throws (Apple: "If you don't provide a closure, CarPlay throws an exception when an error occurs"), and the app is gone.
final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate, CPPointOfInterestTemplateDelegate, CLLocationManagerDelegate {
    private var interface: CPInterfaceController?
    private var scene: CPTemplateApplicationScene?
    /// The map app the card offers beside Apple Maps
    private var maps: (name: String, link: String)?
    private var poi: CPPointOfInterestTemplate?
    private var grid: CPGridTemplate?
    private var mode = 0  // 0 nearest, 1 fast (DC 50 kW+), 2 free now, 3 favourites, 4 cheap DC
    private var want: Int?    // the tool the driver tapped, until its list is on the screen
    private var live = false  // this country publishes live status
    private var gridIs = ""   // what the grid shows now, to redraw it only when that changes
    private var here: CLLocationCoordinate2D?
    private var lookedUp: CLLocationCoordinate2D?  // where the country was last looked up
    private let location = CLLocationManager()
    private var middle: CLLocationCoordinate2D?  // the list on the screen is the one around this place
    private var shown: [Info] = []
    private var listAt = Date.distantPast
    private var moved = false                    // the driver moved the map: the list stays where they are looking
    private var base: MKCoordinateRegion?        // how the map stands by itself
    private var calm = Date.distantPast          // until then the map moves by itself: a new list, a chosen place
    private var pending: DispatchWorkItem?
    private var soon: DispatchWorkItem?
    private var home: MKCoordinateRegion?        // the map around the whole list, where it comes back to when a card closes
    private var last: MKCoordinateRegion?        // what the map shows, as CarPlay last told
    private var note: String?                    // the text standing over the screen now
    private var rising = false                   // that text is still on its way in

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController) {
        interface = interfaceController
        scene = templateApplicationScene
        maps = Self.otherMaps()
        CarDiary.add("connected, iOS \(UIDevice.current.systemVersion), Evpark \(Bundle.main.infoDictionary?["CFBundleVersion"] ?? "?"), location \(location.authorizationStatus.rawValue)")
        let g = CPGridTemplate(title: "Evpark", gridButtons: tools())
        grid = g
        gridIs = gridNow
        root(g, 3)
        NotificationCenter.default.addObserver(self, selector: #selector(phoneChanged), name: UserDefaults.didChangeNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(again), name: CarData.fresh, object: nil)
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyHundredMeters
        location.distanceFilter = 300
        location.requestWhenInUseAuthorization()
        location.startUpdatingLocation()
        // The phone often knows where it is already: the list is ready before the first tap
        if let l = location.location, -l.timestamp.timeIntervalSinceNow < 600 { came(l.coordinate) }
    }

    /// The home grid; a car that is not ready yet gets it a little later.
    private func root(_ g: CPGridTemplate, _ tries: Int) {
        interface?.setRootTemplate(g, animated: false) { [weak self] ok, e in
            CarDiary.add("home", ok, e)
            guard !ok, tries > 0 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { self?.root(g, tries - 1) }
        }
    }

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didDisconnectInterfaceController interfaceController: CPInterfaceController) {
        CarDiary.add("disconnected")
        NotificationCenter.default.removeObserver(self)
        location.stopUpdatingLocation()
        pending?.cancel()
        soon?.cancel()
        interface = nil
        poi = nil
        grid = nil
        want = nil
        note = nil
        rising = false
        here = nil
        lookedUp = nil
        live = false
        gridIs = ""
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) { CarDiary.add("opening") }
    func sceneDidBecomeActive(_ scene: UIScene) { CarDiary.add("in front") }
    func sceneDidEnterBackground(_ scene: UIScene) { CarDiary.add("behind") }

    // Navigation builds (CarPlayNav.entitlements): CarPlay calls these instead of the two above and hands over a window,
    // where Evpark draws its own map; see CarNav.swift.
    private var nav: CarNav?

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController, to window: CPWindow) {
        nav = CarNav(interfaceController: interfaceController, window: window, scene: templateApplicationScene)
    }

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didDisconnect interfaceController: CPInterfaceController, from window: CPWindow) {
        nav?.disconnect()
        nav = nil
    }

    private static let cheap = 4
    private static let labels = ["Nearest charger", "Fast charger", "Free now", "Favourites", "Cheap DC"]
    private static let symbols = ["location.fill", "bolt.fill", "checkmark", "star.fill", "chart.line.downtrend.xyaxis"]

    // The phone part passed something on (CarState.save, on any thread): a favourite, the app's language, miles
    @objc nonisolated private func phoneChanged() {
        DispatchQueue.main.async { [weak self] in self?.gridSync() }
    }

    // Home grid. "Free now" appears only where the country publishes live status, "Favourites" once there is one on the phone.
    private func tools() -> [CPGridButton] {
        var modes = [0, 1]
        if live { modes.append(2) }
        if !CarState.favs.isEmpty { modes.append(3) }
        // Keep the tile in the same slot when live status or favourites appear.
        if CarData.cheapDCEnabled && modes.count < CPGridTemplateMaximumItems { modes.insert(Self.cheap, at: 2) }
        return modes.map { m in
            CPGridButton(titleVariants: [CarText.t(Self.labels[m])], image: Self.tile(Self.symbols[m])) { [weak self] _ in self?.open(m) }
        }
    }

    private var gridNow: String { "\(CarText.lang) \(live) \(CarState.favs.isEmpty)" }

    private func gridSync() {
        guard let g = grid, gridNow != gridIs else { return }
        gridIs = gridNow
        g.updateGridButtons(tools())
    }

    /// A tool's picture: the symbol in near-black on Evpark's yellow, the same on a light and a dark car screen
    private static func tile(_ symbol: String) -> UIImage {
        let img = UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 30, weight: .bold)) ?? UIImage()
        return NavText.picture(img.withTintColor(UIColor(red: 0.043, green: 0.051, blue: 0.063, alpha: 1), renderingMode: .alwaysOriginal), side: 40,
                               on: UIColor(red: 0.961, green: 0.722, blue: 0, alpha: 1))
    }

    // MARK: From a tap to the list

    /// A tool opens with its list, never with an empty map: until there is something to show, a note says what it waits for.
    private func open(_ m: Int) {
        CarDiary.add("tapped \(Self.labels[m]), place \(here == nil ? "not known" : "known")")
        want = m
        fill()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
            guard let s = self, s.want == m, s.note == nil else { return }
            s.waitNote()
        }
    }

    private var allowed: Bool { location.authorizationStatus == .authorizedWhenInUse || location.authorizationStatus == .authorizedAlways }

    private func waitNote() {
        guard let m = want else { return }
        if m == 3 || here != nil { say("Looking for stations…", "Cancel") }
        // Off, or never asked: the question itself shows only on the phone
        else if !allowed { say("Location is not available.", "OK") }
        else { say("Waiting for GPS…", "Cancel") }
    }

    private func fill() {
        guard let m = want, m == 3 || here != nil else { return }
        let c = here
        find(m, c, within: 300) { [weak self] infos, waits in
            guard let s = self, s.want == m else { return }
            if infos.isEmpty && waits { return }  // the live status is on its way: fresh comes back here
            s.want = nil
            s.hide {
                guard s.want == nil else { return }
                if infos.isEmpty { s.say(m == Self.cheap ? "No DC prices nearby." : "No matching stations nearby.", "OK") }
                else { s.show(infos, m, c) }
            }
        }
    }

    private func show(_ infos: [Info], _ m: Int, _ c: CLLocationCoordinate2D?, _ tries: Int = 2) {
        guard let ic = interface else { return }
        let t = CPPointOfInterestTemplate(title: CarText.t(Self.labels[m]), pointsOfInterest: items(infos), selectedIndex: NSNotFound)
        t.pointOfInterestDelegate = self
        poi = t
        mode = m
        last = nil
        set(infos, c)
        moved = false
        ic.pushTemplate(t, animated: true) { [weak self] ok, e in
            CarDiary.add("list of \(infos.count)", ok, e)
            guard !ok, let s = self, s.poi === t else { return }
            s.poi = nil
            if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { if s.want == nil && s.poi == nil { s.show(infos, m, c, tries - 1) } } }
        }
    }

    private func set(_ infos: [Info], _ c: CLLocationCoordinate2D?) {
        shown = infos
        middle = c
        listAt = Date()
        base = last  // while the driver moves the map with the car's arrows it stays there; else it goes to the new list by itself
        home = nil
        calm = Date().addingTimeInterval(2.5)
    }

    /// The list is on the screen (the driver may have gone back to the grid)
    private var up: Bool {
        guard let t = poi, let ic = interface else { return false }
        return ic.templates.contains { $0 === t }
    }
    /// Nobody is reading a station's card just now
    private var idle: Bool { poi?.selectedIndex == NSNotFound }

    /// The list on the screen once more, around c. Nothing found: a word when the driver asked for it, and the list stays.
    private func reload(_ c: CLLocationCoordinate2D?, asked: Bool) {
        let m = mode
        guard up, let t = poi else { return }
        find(m, c, within: 50) { [weak self] infos, waits in
            guard let s = self, s.poi === t, s.up, asked || s.idle else { return }
            if infos.isEmpty {
                if m == Self.cheap && (asked || !s.shown.isEmpty) {
                    // A price refresh can withdraw the last known rate. Never leave an obsolete offer on the map.
                    s.set([], c)
                    t.setPointsOfInterest([], selectedIndex: NSNotFound)
                    s.say("No DC prices nearby.", "OK")
                } else if asked && !waits { s.say("No stations here. Move the map.", "OK") }
                return
            }
            if infos == s.shown { s.middle = c; return }
            s.set(infos, c)
            t.setPointsOfInterest(s.items(infos), selectedIndex: NSNotFound)
        }
    }

    /// Newer files or the live status have come from the network
    @objc private func again() {
        if want != nil { fill(); return }
        soon?.cancel()
        let w = DispatchWorkItem { [weak self] in
            guard let s = self, s.idle else { return }
            s.reload(s.middle, asked: false)
        }
        soon = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.7, execute: w)
    }

    /// The places for a tool, on the data queue; waits: nothing yet, but the live status is still on its way.
    private func find(_ m: Int, _ c: CLLocationCoordinate2D?, within: Double, _ done: @escaping ([Info], Bool) -> Void) {
        let data = CarData.shared, at = here, favs = CarState.favs
        data.queue.async { [weak self] in
            var infos: [Info] = [], waits = false
            if m == 3 {
                // The driver's favourites from the phone, nearest first, with what the station files say about each
                var found: [(String, CarSite)] = []
                for f in favs {
                    let (country, near) = data.sites(near: f.lat, f.lon, max: 1)
                    var s = near.first.flatMap { $0.dist <= 0.15 ? $0 : nil }
                        ?? CarSite(lat: f.lat, lon: f.lon, dist: 0, name: "", ops: f.op.isEmpty ? [] : [f.op], pts: 0, dc: 0, kw: 0)
                    s.lat = f.lat
                    s.lon = f.lon
                    if !f.name.isEmpty { s.name = f.name }
                    s.dist = at.map { CarData.km($0.latitude, $0.longitude, f.lat, f.lon) } ?? -1
                    found.append((country, s))
                }
                infos = found.sorted { $0.1.dist < $1.1.dist }.prefix(12).compactMap { self?.info($0.1, $0.0) }
            } else if m == Self.cheap {
                if let c = c, let at = at {
                    let (country, sites) = data.cheapDC(near: c, from: at, max: 12)
                    infos = sites.compactMap { self?.info($0, country) }
                }
            } else if let c = c {
                var (country, sites) = data.sites(near: c.latitude, c.longitude, max: m == 2 ? 40 : 12, fast: m == 1, within: within)
                if m == 2 {
                    sites = Array(sites.filter { (data.liveAt(country, $0.lat, $0.lon)?.0.f ?? 0) > 0 }.prefix(12))
                    waits = !data.liveKnown(country)
                }
                // How far from the car, not from the middle of the map
                for i in sites.indices { sites[i].dist = at.map { CarData.km($0.latitude, $0.longitude, sites[i].lat, sites[i].lon) } ?? -1 }
                if at != nil { sites.sort { $0.dist < $1.dist } }
                infos = sites.compactMap { self?.info($0, country) }
            }
            DispatchQueue.main.async { done(infos, waits) }
        }
    }

    // MARK: Notes

    private func say(_ text: String, _ button: String) {
        guard let ic = interface, note == nil, ic.presentedTemplate == nil else { return }
        note = text
        rising = true
        let a = CPAlertTemplate(titleVariants: [CarText.t(text)], actions: [CPAlertAction(title: CarText.t(button), style: button == "OK" ? .default : .cancel) { [weak self] _ in
            guard let s = self else { return }
            s.want = nil
            s.note = text  // whatever we thought: it is on the screen, so it has to go
            s.hide {}
        }])
        ic.presentTemplate(a, animated: true) { [weak self] ok, e in
            CarDiary.add("note: \(text)", ok, e)
            self?.rising = false
            if !ok { self?.note = nil }
        }
    }

    /// Takes the note away, then goes on. One that is still on its way in, or that would not go, gets a little more time.
    private func hide(_ tries: Int = 8, _ then: @escaping () -> Void) {
        guard note != nil, let ic = interface else { then(); return }
        let later = { [weak self] in DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self?.hide(tries - 1, then) } }
        if rising && tries > 0 { later(); return }
        ic.dismissTemplate(animated: true) { [weak self] ok, e in
            CarDiary.add("note away", ok, e)
            if !ok && tries > 0 && ic.presentedTemplate != nil { later(); return }
            self?.note = nil
            then()
        }
    }

    // MARK: Where the car is

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        CarDiary.add("location \(manager.authorizationStatus.rawValue)")
        if allowed {
            manager.startUpdatingLocation()
            if want != nil && here == nil { hide { [weak self] in self?.waitNote() } }  // allowed on the phone just now
        } else {
            here = nil  // taken back on the way: the last position no longer says where the car is
            lookedUp = nil
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        if let c = locations.last?.coordinate { came(c) }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}  // no position yet: the next one comes by itself

    private func came(_ c: CLLocationCoordinate2D) {
        if here == nil { CarDiary.add("place found") }
        here = c
        // Reads the country's files now, so that a tap finds them ready; every 10 km again, for "Free now" beyond a border
        if lookedUp.map({ CarData.km($0.latitude, $0.longitude, c.latitude, c.longitude) > 10 }) ?? true {
            lookedUp = c
            let data = CarData.shared
            data.queue.async { [weak self] in
                let l = data.country(near: c.latitude, c.longitude), live = CarData.liveCountries.contains(l)
                if live { _ = data.liveAt(l, c.latitude, c.longitude) }
                DispatchQueue.main.async {
                    guard let s = self, s.lookedUp != nil, s.live != live else { return }
                    s.live = live
                    s.gridSync()
                }
            }
        }
        if want != nil { fill() }
        // The list goes along with the car, a few kilometres at a time, unless the driver looks somewhere else or reads a card
        else if mode != 3, !moved, idle, Date().timeIntervalSince(listAt) > 60, let a = middle,
                CarData.km(a.latitude, a.longitude, c.latitude, c.longitude) > 3 { reload(c, asked: false) }
    }

    // The driver moved the map: show the places around the new centre. Favourites stay as they are.
    func pointOfInterestTemplate(_ pointOfInterestTemplate: CPPointOfInterestTemplate, didChangeMapRegion region: MKCoordinateRegion) {
        if mode == 3 { return }
        pending?.cancel()
        // The map also moves by itself: to a new list, to a chosen place, a little for the list's panel. The driver's move comes later and
        // goes at least a fifth of what the map shows. Over a whole country nothing is near its middle.
        last = region
        guard Date() > calm, let b = base, home != nil || Self.sameScale(b, region) else {
            base = region
            if idle { home = region }
            return
        }
        func far(_ r: MKCoordinateRegion) -> Bool {
            CarData.km(r.center.latitude, r.center.longitude, region.center.latitude, region.center.longitude) > max(1, region.span.latitudeDelta * 111 / 5)
        }
        if let h = home, !far(h) { base = region; return }
        guard far(b), region.span.latitudeDelta < 3 else { return }
        let w = DispatchWorkItem { [weak self] in
            guard let s = self else { return }
            s.moved = s.here.map { CarData.km($0.latitude, $0.longitude, region.center.latitude, region.center.longitude) > 3 } ?? true
            s.base = region
            s.reload(region.center, asked: true)
        }
        pending = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8, execute: w)
    }

    /// The arrows move the map without zooming. The map's own way to a new list zooms as well, however late it comes.
    private static func sameScale(_ a: MKCoordinateRegion, _ b: MKCoordinateRegion) -> Bool {
        abs(a.span.longitudeDelta - b.span.longitudeDelta) <= 0.01 * a.span.longitudeDelta
    }

    func pointOfInterestTemplate(_ pointOfInterestTemplate: CPPointOfInterestTemplate, didSelectPointOfInterest pointOfInterest: CPPointOfInterest) {
        pending?.cancel()
        base = nil
        calm = Date().addingTimeInterval(1.5)
    }

    private struct Info: Equatable { let lat: Double, lon: Double, fast: Bool, title: String, subtitle: String, summary: String?, detailSubtitle: String, detail: String }

    /// The first of these texts that one line of the card holds, else the last. On the standard car screen (640 x 360 points) the line
    /// is 188 points wide with letters of 12 points (iOS 27.3), and what is longer ends in "…".
    private static func fit(_ texts: [String]) -> String {
        let font: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 12)]
        return texts.first { ($0 as NSString).size(withAttributes: font).width <= 184 } ?? texts.last ?? ""
    }

    // Runs on the data queue: text only, the CarPlay objects are made on the main thread.
    private func info(_ s: CarSite, _ country: String) -> Info {
        let data = CarData.shared
        let op = s.ops.first ?? ""
        let title = s.name.isEmpty ? (op.isEmpty ? CarText.t("Charging station") : op) : s.name
        // dist is below zero before the first position, pts is 0 for a favourite that is not in the station file any more
        let dist = s.dist < 0 ? "" : NavText.short(s.dist)
        let power = s.kw > 0 ? "\(Int(s.kw)) kW" + (s.dc > 0 ? " DC" : " AC") : s.pts > 0 ? "AC" : ""
        var summary = s.ops.joined(separator: ", ")
        // The card holds two short lines; a text of three is not shown at all (iOS 27.3). First: how many points, or how many are free
        // and at what time that was. Second: the price, else the fast points, else how old the live status is and whose it is.
        var first = s.pts > 0 ? CarText.t("%d charge points", s.pts) : ""
        var second = s.dcPrice.map { Self.fit(["DC " + $0, $0]) } ?? Self.fit(data.price(country, s))
        if let (v, at, src) = data.liveAt(country, s.lat, s.lon) {
            let all = v.f + v.b + v.o
            summary = CarText.t("Free now: %d of %d", v.f, all)
            let clock = DateFormatter()
            clock.locale = NavText.numbers
            clock.dateStyle = .none
            clock.timeStyle = .short
            let time = " (" + clock.string(from: at) + ")"
            first = Self.fit([summary + time, CarText.t("Free: %d of %d", v.f, all) + time])
            if second.isEmpty && v.dn > 0 {
                second = Self.fit([CarText.t("Fast DC free: %d of %d", v.df, v.dn), "DC: \(v.df) / \(v.dn)"])
            } else if second.isEmpty {
                let age = CarText.t("Live status, %d min ago", max(1, Int(Date().timeIntervalSince(at) / 60)))
                second = Self.fit(src.isEmpty ? [age] : ["\(age) · \(src)", age, src])
            }
        }
        func line(_ parts: String...) -> String { parts.filter { !$0.isEmpty }.joined(separator: " · ") }
        let subtitle = s.dcPrice.map { Self.fit([line($0, dist), $0]) } ?? line(dist, power)
        let dcPower = s.dcPrice != nil && s.kw > 0 ? power : ""
        return Info(lat: s.lat, lon: s.lon, fast: s.dc > 0 && s.kw >= 50, title: title, subtitle: subtitle, summary: summary.isEmpty ? nil : summary,
                    detailSubtitle: line(dist, s.ops.joined(separator: ", "), dcPower), detail: [first, second].filter { !$0.isEmpty }.joined(separator: "\n"))
    }

    /// CarPlay's map does not answer a finger on a pin, though Apple's text says so (iOS 27.3, and in a real car): a station opens from
    /// the list only. So a pin carries the letter its row begins with.
    private func items(_ infos: [Info]) -> [CPPointOfInterest] {
        zip("ABCDEFGHIJKL", infos).map { item($1, String($0)) }
    }

    /// Yellow for fast charging (DC, 50 kW and more), white for the rest; the chosen one larger, with its colours the other way round
    private func pin(_ letter: String, _ fast: Bool, chosen: Bool) -> UIImage {
        let dark = UIColor(red: 0x10 / 255, green: 0x21 / 255, blue: 0x29 / 255, alpha: 1)
        let light = fast ? UIColor(red: 0xF7 / 255, green: 0xBA / 255, blue: 0, alpha: 1) : UIColor.white
        let side: CGFloat = chosen ? 34 : 22, edge = side / 14
        let f = UIGraphicsImageRendererFormat()
        f.scale = max(1, interface?.carTraitCollection.displayScale ?? 2)  // the car reads the picture's pixels, not its scale
        return UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: f).image { _ in
            let circle = UIBezierPath(ovalIn: CGRect(x: edge / 2, y: edge / 2, width: side - edge, height: side - edge))
            circle.lineWidth = edge
            (chosen ? dark : light).setFill()
            circle.fill()
            (chosen ? light : dark).setStroke()
            circle.stroke()
            let look: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: side * 0.6, weight: .heavy), .foregroundColor: chosen ? light : dark]
            let text = letter as NSString, size = text.size(withAttributes: look)
            text.draw(at: CGPoint(x: (side - size.width) / 2, y: (side - size.height) / 2), withAttributes: look)
        }.withRenderingMode(.alwaysOriginal)
    }

    private func item(_ i: Info, _ letter: String) -> CPPointOfInterest {
        let mapItem = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: i.lat, longitude: i.lon)))
        mapItem.name = i.title
        let p = CPPointOfInterest(location: mapItem, title: (CarText.lang == "ar" ? "\u{200F}" : "") + letter + " · " + i.title, subtitle: i.subtitle,
                                  summary: i.summary, detailTitle: i.title, detailSubtitle: i.detailSubtitle, detailSummary: i.detail,
                                  pinImage: pin(letter, i.fast, chosen: false), selectedPinImage: pin(letter, i.fast, chosen: true))
        let to = "\(i.lat),\(i.lon)"
        p.primaryButton = CPTextButton(title: CarText.t("Directions"), textStyle: .confirm) { [weak self] _ in
            self?.lead("maps://?daddr=\(to)&dirflg=d", orElse: mapItem)
        }
        if let app = maps {
            p.secondaryButton = CPTextButton(title: app.name, textStyle: .normal) { [weak self] _ in self?.lead(app.link.replacingOccurrences(of: "@", with: to)) }
        }
        return p
    }

    /// The driver's own map app beside Apple Maps: the one chosen on the phone, else Google Maps, else Waze. Only one the phone has
    /// (LSApplicationQueriesSchemes in Info.plist); looked up when the car connects
    private static func otherMaps() -> (name: String, link: String)? {
        let apps = [("g", "Google Maps", "comgooglemaps://?daddr=@&directionsmode=driving"), ("w", "Waze", "waze://?ll=@&navigate=yes")]
        let there = apps.filter { a in URL(string: String(a.2.prefix { $0 != "?" })).map { UIApplication.shared.canOpenURL($0) } ?? false }
        let app = there.first { $0.0 == CarState.defaults.string(forKey: "evp.car.nav") } ?? there.first
        return app.map { ($0.1, $0.2) }
    }

    /// Hands the way over to a map app on the car's screen. When iOS will not open it, Apple Maps gets the place itself
    private func lead(_ link: String, orElse item: MKMapItem? = nil) {
        guard let s = scene, let u = URL(string: link) else { return }
        s.open(u, options: nil) { ok in
            CarDiary.add("directions " + (u.scheme ?? ""), ok, nil)
            guard !ok, let i = item else { return }
            DispatchQueue.main.async {
                i.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeDriving], from: s) {
                    CarDiary.add("directions, the place itself", $0, nil)
                }
            }
        }
    }
}
