import Capacitor
import AVFoundation
import CryptoKit
import Network
import CoreLocation
import Foundation

/// The page (index.html) and the car screen (CarNav.swift). The page sends what it knows: Plus, the app's language, miles or
/// kilometres, the camera warning choice, favourites and the route server. It can hand its trip to the car screen, and it hears
/// when the car screen is guiding, so the phone stays quiet. An app-local plugin, registered in CapacitorView.swift.
@objc(EvparkCarPlugin)
public class EvparkCarPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "EvparkCarPlugin"
    public let jsName = "EvparkCar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "voicePack", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "prompt", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "state", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "navigate", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        DispatchQueue.main.async {
            CarLink.shared.edited = { [weak self] dest, via in
                var data: [String: Any] = ["why": "edited", "guiding": true, "d": dest.fields]
                if let v = via { data["v"] = v.fields }
                self?.notifyListeners("car", data: data)
            }
            CarLink.shared.listener = { [weak self] guiding, why in self?.notifyListeners("car", data: ["guiding": guiding, "why": why]) }
        }
    }

    @MainActor private var phoneVoice: NavVoice?

    @objc func voicePack(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? "", raw = call.getString("raw")
        _ = VoicePack.monitor
        VoicePack.worker.async {
            do { call.resolve(["ready": try VoicePack.install(id, raw)]) }
            catch { call.reject("Voice pack unavailable") }
        }
    }

    @objc func prompt(_ call: CAPPluginCall) {
        let pack = call.getString("pack") ?? "", parts = call.getArray("parts", String.self)
        let until = call.getDouble("until") ?? 0
        let text = call.getString("text") ?? "", lang = call.getString("lang") ?? "en-GB"
        let after = call.getBool("after") ?? false
        let voice = call.getString("voice") ?? "", speed = call.getString("speed") ?? "normal"
        DispatchQueue.main.async {
            if text.isEmpty { self.phoneVoice?.hush() }
            else {
                if self.phoneVoice == nil { self.phoneVoice = NavVoice() }
                self.phoneVoice?.say(text, after: after, language: lang, voice: voice, speed: speed,
                                     pack: pack, until: until, parts: parts)
            }
            call.resolve()
        }
    }

    @objc func state(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            CarState.save((call.options as? [String: Any]) ?? [:])
            CarLink.shared.nav?.refresh()
            call.resolve(["pendingFavs": CarState.places("pendingFavs").map { $0.fields }, "car": CarLink.shared.nav != nil, "guiding": CarLink.shared.guiding])
        }
    }

    /// {la, lo, n, r, at, v?}: the phone started a trip there, on its route r and at metres along it; {stop: true}: the phone ended it.
    /// car: false when no car screen shows Evpark.
    @objc func navigate(_ call: CAPPluginCall) {
        let stop = call.getBool("stop") ?? false, la = call.getDouble("la"), lo = call.getDouble("lo"), name = call.getString("n") ?? ""
        let via = call.getObject("v").flatMap { NavPlace($0) }, edit = call.getBool("edit") ?? false
        let route = call.getString("r"), at = call.getDouble("at") ?? 0, trip = call.getString("trip")
        DispatchQueue.main.async {
            var c: CLLocationCoordinate2D?
            if !stop, let la = la, let lo = lo { c = CLLocationCoordinate2D(latitude: la, longitude: lo) }
            let car = CarLink.shared.navigate(c, name: String(name.prefix(60)), route: route, at: at, via: via, edit: edit, trip: trip)
            call.resolve(["car": car, "guiding": CarLink.shared.guiding])
        }
    }
}

/// No audio or route is uploaded. The settings page passes a single downloaded pack.
enum VoicePack {
    static let worker = DispatchQueue(label: "si.evpark.voice.install", qos: .utility)
    static let monitor: NWPathMonitor = {
        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { _ in }
        monitor.start(queue: DispatchQueue(label: "si.evpark.voice.network"))
        return monitor
    }()

    private struct Package: Decodable {
        struct Clip: Decodable {
            let keys: [String]
            let sha256: String
            let audio: Data
        }
        let version: Int
        let id: String
        let clips: [Clip]
    }

    private static func directory(_ id: String) -> URL? {
        guard id.range(of: "^[a-z]{2}-[1-6]$", options: .regularExpression) != nil else { return nil }
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent("voice-v1").appendingPathComponent(id)
    }

    private static func hash(_ data: Data) -> String {
        Data(SHA256.hash(data: data)).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    private static func index(_ dir: URL) throws -> [String: String] {
        try JSONDecoder().decode([String: String].self, from: Data(contentsOf: dir.appendingPathComponent("index.json")))
    }

    private static func checked(_ dir: URL, _ name: String) -> Data? {
        guard name.range(of: "^[A-Za-z0-9_-]{43}$", options: .regularExpression) != nil,
              let data = try? Data(contentsOf: dir.appendingPathComponent(name + ".m4a")),
              hash(data) == name else { return nil }
        return data
    }

    static func install(_ id: String, _ raw: String?) throws -> Bool {
        guard var dir = directory(id) else { return false }
        let fm = FileManager.default
        guard let raw = raw else {
            guard let keys = try? index(dir), !keys.isEmpty else { return false }
            return keys.values.allSatisfy { checked(dir, $0) != nil }
        }
        guard raw.utf8.count <= 8000000 else { return false }
        let pack = try JSONDecoder().decode(Package.self, from: Data(raw.utf8))
        guard pack.version == 1, pack.id == id, (1...256).contains(pack.clips.count) else { return false }
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try dir.setResourceValues(values)
        var keys = [String: String]()
        for clip in pack.clips {
            guard (16...128000).contains(clip.audio.count), clip.audio[4..<8] == Data("ftyp".utf8),
                  hash(clip.audio) == clip.sha256, (1...8).contains(clip.keys.count) else { return false }
            for key in clip.keys {
                guard !key.isEmpty, key.count <= 256, keys[key] == nil else { return false }
                keys[key] = clip.sha256
            }
            try clip.audio.write(to: dir.appendingPathComponent(clip.sha256 + ".m4a"), options: .atomic)
        }
        try JSONEncoder().encode(keys).write(to: dir.appendingPathComponent("index.json"), options: .atomic)
        return true
    }

    static func players(_ id: String, _ language: String, _ parts: [String], _ rate: Float) -> [AVAudioPlayer] {
        guard id.hasPrefix(String(language.prefix(2)) + "-"), let dir = directory(id),
              monitor.currentPath.status == .satisfied, let keys = try? index(dir) else { return [] }
        var result = [AVAudioPlayer]()
        for part in parts {
            guard let name = keys[part], let bytes = checked(dir, name),
                  let player = try? AVAudioPlayer(data: bytes) else { return [] }
            player.enableRate = true
            player.rate = rate
            guard player.prepareToPlay() else { return [] }
            result.append(player)
        }
        return result
    }
}
