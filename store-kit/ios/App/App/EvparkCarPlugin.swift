import Capacitor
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

    @objc func prompt(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? "", lang = call.getString("lang") ?? "en-GB"
        let after = call.getBool("after") ?? false
        let voice = call.getString("voice") ?? "", speed = call.getString("speed") ?? "normal"
        DispatchQueue.main.async {
            if text.isEmpty { self.phoneVoice?.hush() }
            else {
                if self.phoneVoice == nil { self.phoneVoice = NavVoice() }
                self.phoneVoice?.say(text, after: after, language: lang, voice: voice, speed: speed)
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
