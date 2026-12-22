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
        "Fast charger": ["Hızlı şarj", "Schnelllader", "Carga rápida", "Recharge rapide", "Ricarica rapida", "Carregamento rápido", "Snellader", "Szybka ładowarka", "Быстрая зарядка", "شحن سريع", "급속 충전", "快充", "急速充電"],
        "Free now": ["Şu an boş", "Jetzt frei", "Libre ahora", "Libre maintenant", "Libero ora", "Livre agora", "Nu vrij", "Wolne teraz", "Свободно сейчас", "متاح الآن", "지금 사용 가능", "目前空閒", "空きあり"],
        "Directions": ["Yol tarifi", "Route", "Cómo llegar", "Itinéraire", "Indicazioni", "Direções", "Route", "Trasa", "Маршрут", "الاتجاهات", "길찾기", "路線", "経路"],
        "Free now: %d of %d": ["Şu an boş: %d / %d", "Jetzt frei: %d von %d", "Libres ahora: %d de %d", "Libres maintenant : %d sur %d", "Liberi ora: %d su %d", "Livres agora: %d de %d", "Nu vrij: %d van %d", "Wolne teraz: %d z %d", "Свободно сейчас: %d из %d", "متاح الآن: %d من %d", "지금 빈자리: %d / %d", "目前空位：%d / %d", "今空き：%d / %d"],
        "Free: %d of %d": ["Boş: %d / %d", "Frei: %d von %d", "Libres: %d de %d", "Libres : %d sur %d", "Liberi: %d su %d", "Livres: %d de %d", "Vrij: %d van %d", "Wolne: %d z %d", "Свободно: %d из %d", "متاح: %d من %d", "빈자리: %d / %d", "空位：%d / %d", "空き：%d / %d"],
        "Fast DC free: %d of %d": ["Hızlı DC boş: %d / %d", "DC-Schnelllader frei: %d von %d", "DC rápidos libres: %d de %d", "DC rapides libres : %d sur %d", "DC veloci liberi: %d su %d", "DC rápidos livres: %d de %d", "Snelladers vrij: %d van %d", "Szybkie DC wolne: %d z %d", "Быстрые DC свободно: %d из %d", "شواحن DC السريعة المتاحة: %d من %d", "DC 급속 빈자리: %d / %d", "直流快充空位：%d / %d", "DC急速の空き：%d / %d"],
        "Live status, %d min ago": ["Canlı durum, %d dk önce", "Live-Status, vor %d Min.", "Estado en directo, hace %d min", "État en direct, il y a %d min", "Stato in tempo reale, %d min fa", "Estado em direto, há %d min", "Live status, %d min geleden", "Stan na żywo, %d min temu", "Статус онлайн, %d мин назад", "الحالة المباشرة، قبل %d دقيقة", "실시간 상태, %d분 전", "即時狀態，%d 分鐘前", "リアルタイム状況、%d分前"],
        "No stations here. Move the map.": ["Burada istasyon yok. Haritayı kaydırın.", "Hier keine Ladestationen. Karte verschieben.", "No hay estaciones aquí. Mueve el mapa.", "Aucune borne ici. Déplacez la carte.", "Nessuna stazione qui. Sposta la mappa.", "Sem estações aqui. Mova o mapa.", "Hier geen laadpalen. Verschuif de kaart.", "Brak stacji w tym miejscu. Przesuń mapę.", "Здесь нет станций. Сдвиньте карту.", "لا توجد محطات هنا. حرّك الخريطة.", "여기에는 충전소가 없습니다. 지도를 옮겨 주세요.", "這裡沒有充電站，請移動地圖。", "ここに充電スポットはありません。地図を動かしてください。"],
        "Location is off. Open Evpark on your phone and allow location.": ["Konum kapalı. Telefonda Evpark'ı açıp konuma izin verin.", "Standort ist aus. Öffnen Sie Evpark auf dem Handy und erlauben Sie den Standort.", "La ubicación está desactivada. Abre Evpark en el móvil y permite la ubicación.", "La localisation est désactivée. Ouvrez Evpark sur votre téléphone et autorisez-la.", "La posizione è disattivata. Apri Evpark sul telefono e consenti la posizione.", "A localização está desligada. Abra o Evpark no telemóvel e permita a localização.", "Locatie staat uit. Open Evpark op je telefoon en sta locatie toe.", "Lokalizacja jest wyłączona. Otwórz Evpark w telefonie i zezwól na lokalizację.", "Геолокация выключена. Откройте Evpark на телефоне и разрешите доступ.", "الموقع متوقف. افتح Evpark على هاتفك واسمح بالوصول إلى الموقع.", "위치가 꺼져 있습니다. 휴대폰에서 Evpark를 열고 위치를 허용하세요.", "定位已關閉。請在手機開啟 Evpark 並允許定位。", "位置情報がオフです。スマートフォンで Evpark を開き、位置情報を許可してください。"],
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

// MARK: - Data (same files and rules as the app)

struct CarSite {
    var lat: Double, lon: Double, dist: Double
    var name: String, ops: [String], pts: Int, dc: Int, kw: Double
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

    private struct St { let lat: Double, lon: Double, kw: Double, pts: Int, op: String, name: String, dc: Int }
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

    private func fetch(_ url: String) -> Data? {
        guard let u = URL(string: url) else { return nil }
        let req = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        var out: Data?
        let sem = DispatchSemaphore(value: 0)
        URLSession.shared.dataTask(with: req) { d, r, _ in
            if let h = r as? HTTPURLResponse, h.statusCode == 200 { out = d }
            sem.signal()
        }.resume()
        sem.wait()
        return out
    }

    private func cacheURL(_ path: String) -> URL {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("car-" + path.replacingOccurrences(of: "/", with: "-"))
    }

    /// Fresh copy from evpark.si (cached on the phone), else the last cached copy, else the copy inside the app.
    func data(_ path: String, maxAge: TimeInterval) -> Data? {
        let c = cacheURL(path)
        if let m = try? c.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate,
           Date().timeIntervalSince(m) < maxAge, let d = try? Data(contentsOf: c) { return d }
        if let d = fetch("https://evpark.si/" + path) { try? d.write(to: c); return d }
        if let d = try? Data(contentsOf: c) { return d }
        return try? Data(contentsOf: Bundle.main.bundleURL.appendingPathComponent("public/" + path))
    }

    private static func num(_ a: Any) -> Double? { (a as? NSNumber)?.doubleValue }

    private func load(_ l: String) -> [St] {
        if let s = stations[l] { return s }
        guard let d = data("stations/\(l).json", maxAge: 86400),
              let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
              let rows = j["s"] as? [[Any]] else { return [] }
        let ops = j["ops"] as? [String] ?? []
        let s: [St] = rows.compactMap { r in
            guard r.count >= 6, let la = CarData.num(r[0]), let lo = CarData.num(r[1]) else { return nil }
            let kw = CarData.num(r[2]) ?? 0, pts = max(1, Int(CarData.num(r[3]) ?? 1)), oi = Int(CarData.num(r[4]) ?? -1)
            let dc = (r.count > 6 ? CarData.num(r[6]).map { Int($0) } : nil) ?? (kw >= 50 ? pts : 0)
            return St(lat: la, lon: lo, kw: kw, pts: pts, op: oi >= 0 && oi < ops.count ? ops[oi] : "",
                      name: r[5] as? String ?? "", dc: dc)
        }
        stations[l] = s
        return s
    }

    /// Country file for this spot: of the two nearest countries, the one with a station closest to it.
    /// fast: only stations with a DC charger of 50 kW or more.
    func sites(near lat: Double, _ lon: Double, max n: Int, fast: Bool = false) -> (String, [CarSite]) {
        var byDist: [(String, Double)] = []
        for l in CarData.centers.keys { byDist.append((l, CarData.far(l, lat, lon))) }
        byDist.sort { $0.1 < $1.1 }
        let cands = byDist.prefix(2).map { $0.0 }
        var best = ("", [St](), Double.infinity)
        for l in cands {
            let s = load(l)
            let m = s.reduce(Double.infinity) { min($0, CarData.km(lat, lon, $1.lat, $1.lon)) }
            if m < best.2 { best = (l, s, m) }
        }
        let near = best.1.filter { !fast || ($0.dc > 0 && $0.kw >= 50) }.map { ($0, CarData.km(lat, lon, $0.lat, $0.lon)) }.filter { $0.1 < 50 }.sorted { $0.1 < $1.1 }
        var out: [CarSite] = []
        for (s, dist) in near {
            if let i = out.firstIndex(where: { CarData.km($0.lat, $0.lon, s.lat, s.lon) <= 0.15 }) {
                out[i].pts += s.pts; out[i].dc += s.dc; out[i].kw = max(out[i].kw, s.kw)
                if !s.op.isEmpty && !out[i].ops.contains(s.op) { out[i].ops.append(s.op) }
                if out[i].name.isEmpty { out[i].name = s.name }
                continue
            }
            if out.count >= n { if let last = out.last, dist > last.dist + 0.2 { break }; continue }
            out.append(CarSite(lat: s.lat, lon: s.lon, dist: dist, name: s.name, ops: s.op.isEmpty ? [] : [s.op],
                               pts: s.pts, dc: s.dc, kw: s.kw))
        }
        return (best.0, out)
    }

    /// The country file for this spot (the same choice as sites(near:)).
    func country(near lat: Double, _ lon: Double) -> String { sites(near: lat, lon, max: 1).0 }

    private var camFiles: [String: [(Double, Double, String)]] = [:]

    /// Speed cameras of a country from OpenStreetMap (cams/<country>.json, the file the app's camera layer uses): lat, lon, limit.
    func cams(_ l: String) -> [(Double, Double, String)] {
        if let c = camFiles[l] { return c }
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

    // Live free/busy: only where the country publishes it; ignored when older than 3 hours.
    func liveAt(_ l: String, _ lat: Double, _ lon: Double) -> (CarLive, Date, String)? {
        guard CarData.liveCountries.contains(l) else { return nil }
        if live[l] == nil || Date().timeIntervalSince(live[l]!.fetched) > 240,
           let d = fetch("https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/\(l).json"),
           let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
           let ds = j["d"] as? String, let at = CarData.date(ds), let p = j["p"] as? [[Any]] {
            var g: [String: [[Double]]] = [:]
            for row in p {
                let v = row.compactMap { CarData.num($0) }
                guard v.count >= 8 else { continue }
                g["\(Int(floor(v[0] * 100))):\(Int(floor(v[1] * 100)))", default: []].append(v)
            }
            live[l] = LiveFile(at: at, fetched: Date(), src: j["src"] as? String ?? "", grid: g)
        }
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

    /// The operator's list price for what this place has (AC, DC), from tariffs.json, in the forms a card can show, the fullest first:
    /// "AC ₺10,99 · DC ₺12,99 /kWh", then without the unit. When several operators share the place, whose price it is always stands
    /// with it: "ZES: AC ₺10,99 · DC ₺12,99", then closer together, then the fast price alone. Empty when we have no price.
    func price(_ l: String, _ s: CarSite) -> [String] {
        if tariffs == nil || Date().timeIntervalSince(tariffsAt) > 6 * 3600,
           let d = data("tariffs.json", maxAge: 6 * 3600),
           let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] {
            tariffs = j; tariffsAt = Date()
        }
        guard let t = tariffs, let cs = t["countries"] as? [String: Any], let c = cs[l] as? [String: Any],
              let nets = c["nets"] as? [[Any]], !nets.isEmpty else { return [] }
        let cur = c["cur"] as? String ?? "", suffix = (CarData.num(c["suffix"] ?? 0) ?? 0) != 0
        let two = NumberFormatter()
        two.locale = NavText.numbers
        two.minimumFractionDigits = 2
        two.maximumFractionDigits = 2
        two.minimumIntegerDigits = 1
        func fmt(_ v: Double) -> String {
            let n = v >= 100 ? String(Int(v.rounded())) : two.string(from: NSNumber(value: v)) ?? String(format: "%.2f", v)
            // The sign stands where the language of the words writes it, like sym() on the phone: "0,54 €", "€ 0,54", "€0.54"
            let l = CarText.lang
            return suffix || ["de", "es", "fr", "it", "pt", "pl", "ru"].contains(l) ? n + "\u{a0}" + cur : cur + (l == "nl" ? "\u{a0}" : "") + n
        }
        // Without a known power (0) both prices stand
        let hasAC = s.kw == 0 || s.dc < s.pts, hasDC = s.kw == 0 || s.dc > 0
        for op in s.ops {
            guard let n = nets.first(where: { CarData.isNet(op, $0.first as? String ?? "") }) else { continue }
            let ac = n.count > 1 ? CarData.num(n[1]) ?? 0 : 0, dc = n.count > 2 ? CarData.num(n[2]) ?? 0 : 0
            let p = [hasAC && ac > 0 ? "AC " + fmt(ac) : "", hasDC && dc > 0 ? "DC " + fmt(dc) : ""].filter { !$0.isEmpty }
            guard let main = p.last else { continue }
            let both = p.joined(separator: " · "), close = p.joined(separator: " ")
            if s.ops.count < 2 { return ["\(both) /kWh", both] }
            return ["\(op): \(both) /kWh", "\(op): \(both)", "\(op) \(close)", "\(op): \(main) /kWh", "\(op): \(main)", "\(main) · \(op)"]
        }
        return []
    }
}

// MARK: - CarPlay scene

final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate, CPPointOfInterestTemplateDelegate, CLLocationManagerDelegate {
    private var interface: CPInterfaceController?
    private var scene: CPTemplateApplicationScene?
    private var poi: CPPointOfInterestTemplate?
    private var grid: CPGridTemplate?
    private var mode = 0  // 0 nearest, 1 fast (DC 50 kW+), 2 free now, 3 favourites
    private var live = false  // this country publishes live status
    private var gridIs = ""   // what the grid shows now, to redraw it only when that changes
    private var here: CLLocationCoordinate2D?
    private let location = CLLocationManager()
    private var lastCenter: CLLocationCoordinate2D?
    private var startCenter: CLLocationCoordinate2D?  // where the car's map opened by itself, before the first position
    private var pending: DispatchWorkItem?
    private var alerted = false  // the note about the location was shown
    private var noteUp = false   // and still stands

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didConnect interfaceController: CPInterfaceController) {
        interface = interfaceController
        scene = templateApplicationScene
        let g = CPGridTemplate(title: "Evpark", gridButtons: tools())
        grid = g
        gridIs = gridNow
        interfaceController.setRootTemplate(g, animated: false, completion: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(phoneChanged), name: UserDefaults.didChangeNotification, object: nil)
        location.delegate = self
        location.desiredAccuracy = kCLLocationAccuracyHundredMeters
        location.distanceFilter = 300
        location.requestWhenInUseAuthorization()
        location.startUpdatingLocation()
    }

    func templateApplicationScene(_ templateApplicationScene: CPTemplateApplicationScene, didDisconnectInterfaceController interfaceController: CPInterfaceController) {
        NotificationCenter.default.removeObserver(self, name: UserDefaults.didChangeNotification, object: nil)
        location.stopUpdatingLocation()
        interface = nil
        poi = nil
        grid = nil
        gridIs = ""
    }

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

    private static let labels = ["Nearest charger", "Fast charger", "Free now", "Favourites"]
    private static let symbols = ["location.fill", "bolt.fill", "checkmark", "star.fill"]

    // The phone part passed something on (CarState.save, on any thread): a favourite, the app's language, miles
    @objc nonisolated private func phoneChanged() {
        DispatchQueue.main.async { [weak self] in self?.gridSync() }
    }

    // Home grid. "Free now" appears only where the country publishes live status, "Favourites" once there is one on the phone.
    private func tools() -> [CPGridButton] {
        let favs = !CarState.favs.isEmpty
        return [0, 1, 2, 3].filter { $0 < 2 || ($0 == 2 ? live : favs) }.map { m in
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

    private func open(_ m: Int) {
        guard let ic = interface else { return }
        mode = m
        lastCenter = nil
        startCenter = nil
        let t = CPPointOfInterestTemplate(title: CarText.t(Self.labels[m]), pointsOfInterest: [], selectedIndex: NSNotFound)
        t.pointOfInterestDelegate = self
        poi = t
        ic.pushTemplate(t, animated: true) { [weak self] _, _ in
            guard let s = self, s.here == nil, m != 3 else { return }
            s.alerted = false
            s.locationNote()
        }
        if m == 3 { favourites() } else if let c = here { reload(c) }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways:
            alerted = false
            manager.startUpdatingLocation()
            if noteUp { interface?.dismissTemplate(animated: true, completion: nil); noteUp = false }
        default:
            here = nil  // taken back on the way: the last position no longer says where the car is
            locationNote()
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let c = locations.last?.coordinate else { return }
        let first = here == nil
        here = c
        if first {
            pending?.cancel()
            let data = CarData.shared
            data.queue.async { [weak self] in
                let live = CarData.liveCountries.contains(data.country(near: c.latitude, c.longitude))
                DispatchQueue.main.async { if live, let s = self { s.live = true; s.gridSync() } }
            }
            if poi != nil { if mode == 3 { favourites() } else { reload(c) } }
        }
    }

    // The driver moved the map: show the places around the new centre. Favourites stay as they are.
    func pointOfInterestTemplate(_ pointOfInterestTemplate: CPPointOfInterestTemplate, didChangeMapRegion region: MKCoordinateRegion) {
        if mode == 3 { return }
        pending?.cancel()
        // Before the first position the map opens somewhere in the country: nothing is near there until the driver moves it.
        // The list's panel and the note shift it a little by themselves, so a move counts from a fifth of what the map shows.
        if here == nil {
            guard let s = startCenter else { startCenter = region.center; return }
            if CarData.km(s.latitude, s.longitude, region.center.latitude, region.center.longitude) < max(1, region.span.latitudeDelta * 111 / 5) { return }
        }
        let w = DispatchWorkItem { [weak self] in self?.reload(region.center) }
        pending = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8, execute: w)
    }

    /// Without the location allowed on the phone (off, or never asked: the question shows only there) nothing here knows where the car is
    private func locationNote() {
        let ok = location.authorizationStatus == .authorizedWhenInUse || location.authorizationStatus == .authorizedAlways
        guard !ok, !alerted, let ic = interface, ic.presentedTemplate == nil else { return }
        alerted = true
        noteUp = true
        let a = CPAlertTemplate(titleVariants: [CarText.t("Location is off. Open Evpark on your phone and allow location.")],
                                actions: [CPAlertAction(title: CarText.t("OK"), style: .default) { [weak self] _ in
                                    self?.noteUp = false
                                    ic.dismissTemplate(animated: true, completion: nil)
                                }])
        ic.presentTemplate(a, animated: true, completion: nil)
    }

    private func reload(_ c: CLLocationCoordinate2D) {
        if let l = lastCenter, CarData.km(l.latitude, l.longitude, c.latitude, c.longitude) < 0.5 { return }
        lastCenter = c
        let data = CarData.shared, m = mode, at = here
        data.queue.async { [weak self] in
            var (country, sites) = data.sites(near: c.latitude, c.longitude, max: m == 2 ? 40 : 12, fast: m == 1)
            if m == 2 { sites = Array(sites.filter { (data.liveAt(country, $0.lat, $0.lon)?.0.f ?? 0) > 0 }.prefix(12)) }
            // How far from the car, not from the middle of the map
            for i in sites.indices { sites[i].dist = at.map { CarData.km($0.latitude, $0.longitude, sites[i].lat, sites[i].lon) } ?? -1 }
            if at != nil { sites.sort { $0.dist < $1.dist } }
            let infos = sites.compactMap { self?.info($0, country) }
            DispatchQueue.main.async {
                guard let self = self, let t = self.poi, m == self.mode else { return }
                let items = infos.map { self.item($0) }
                t.setPointsOfInterest(items, selectedIndex: NSNotFound)
                if items.isEmpty { self.emptyNote() }
            }
        }
    }

    // The driver's favourites from the phone, nearest first, with what the station files say about each
    private func favourites() {
        let data = CarData.shared, favs = CarState.favs, at = here
        data.queue.async { [weak self] in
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
            let infos = found.sorted { $0.1.dist < $1.1.dist }.compactMap { self?.info($0.1, $0.0) }
            DispatchQueue.main.async {
                guard let self = self, let t = self.poi, self.mode == 3 else { return }
                t.setPointsOfInterest(infos.map { self.item($0) }, selectedIndex: NSNotFound)
            }
        }
    }

    private func emptyNote() {
        guard let ic = interface, ic.presentedTemplate == nil else { return }
        let a = CPAlertTemplate(titleVariants: [CarText.t("No stations here. Move the map.")],
                                actions: [CPAlertAction(title: CarText.t("OK"), style: .default) { _ in ic.dismissTemplate(animated: true, completion: nil) }])
        ic.presentTemplate(a, animated: true, completion: nil)
    }

    private struct Info { let lat: Double, lon: Double, title: String, subtitle: String, summary: String?, detailSubtitle: String, detail: String }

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
        var first = s.pts > 0 ? CarText.t("%d charge points", s.pts) : "", second = Self.fit(data.price(country, s))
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
        return Info(lat: s.lat, lon: s.lon, title: title, subtitle: line(dist, power), summary: summary.isEmpty ? nil : summary,
                    detailSubtitle: line(dist, s.ops.joined(separator: ", ")), detail: [first, second].filter { !$0.isEmpty }.joined(separator: "\n"))
    }

    private func item(_ i: Info) -> CPPointOfInterest {
        let mapItem = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: i.lat, longitude: i.lon)))
        mapItem.name = i.title
        let p = CPPointOfInterest(location: mapItem, title: i.title, subtitle: i.subtitle, summary: i.summary,
                                  detailTitle: i.title, detailSubtitle: i.detailSubtitle, detailSummary: i.detail, pinImage: nil)
        let lat = i.lat, lon = i.lon
        p.primaryButton = CPTextButton(title: CarText.t("Directions"), textStyle: .confirm) { [weak self] _ in
            guard let u = URL(string: "maps://?daddr=\(lat),\(lon)&dirflg=d") else { return }
            self?.scene?.open(u, options: nil, completionHandler: nil)
        }
        return p
    }
}
