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
        CAPPluginMethod(name: "state", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "navigate", returnType: CAPPluginReturnPromise)
    ]

    override public func load() {
        DispatchQueue.main.async {
            CarLink.shared.listener = { [weak self] on in self?.notifyListeners("car", data: ["guiding": on]) }
        }
    }

    @objc func state(_ call: CAPPluginCall) {
        CarState.save((call.options as? [String: Any]) ?? [:])
        DispatchQueue.main.async {
            call.resolve(["car": CarLink.shared.nav != nil, "guiding": CarLink.shared.guiding])
        }
    }

    /// {la, lo, n}: the phone started a trip there; {stop: true}: the phone ended it. car: false when no car screen shows Evpark.
    @objc func navigate(_ call: CAPPluginCall) {
        let stop = call.getBool("stop") ?? false, la = call.getDouble("la"), lo = call.getDouble("lo"), name = call.getString("n") ?? ""
        DispatchQueue.main.async {
            var c: CLLocationCoordinate2D?
            if !stop, let la = la, let lo = lo { c = CLLocationCoordinate2D(latitude: la, longitude: lo) }
            let car = CarLink.shared.navigate(c, name: String(name.prefix(60)))
            call.resolve(["car": car, "guiding": CarLink.shared.guiding])
        }
    }
}
