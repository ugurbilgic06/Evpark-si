import UIKit
import Capacitor
import CarPlay
import UserNotifications

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        CarDiary.add("app started")
        UNUserNotificationCenter.current().delegate = LaunchTaps.shared
        return true
    }

    // Apple's push token for this phone: AlertsToken keeps it until an alert is on. The alerts plugin (@capacitor-firebase/messaging)
    // asks Apple for it at each start, only in builds with alerts (scripts/ios-firebase.sh).
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        AlertsToken.shared.came(deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        AlertsToken.shared.failed()
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    /// Closed from the app switcher during a trip: its live card would stay on the Lock Screen and in the car (EvparkLivePlugin.swift)
    func applicationWillTerminate(_ application: UIApplication) {
        guard #available(iOS 18.0, *) else { return }
        let done = DispatchSemaphore(value: 0)
        LiveTrip.clear { done.signal() }
        _ = done.wait(timeout: .now() + 2)
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        // The car screen (CarPlay) gets its own scene; see CarPlay.swift.
        if connectingSceneSession.role == .carTemplateApplication {
            CarDiary.add("asked for the car screen")
            let car = UISceneConfiguration(name: "CarPlay", sessionRole: connectingSceneSession.role)
            car.sceneClass = CPTemplateApplicationScene.self
            car.delegateClass = CarPlaySceneDelegate.self
            return car
        }
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}

/// Tapping a notification can start Evpark. iOS gives that tap to the notification delegate that is in place when launching ends,
/// but Capacitor becomes the delegate only when the page's view loads, a little later. Until then this one is the delegate: it keeps
/// the tap, and EvparkBridgeViewController (CapacitorView.swift) hands it to Capacitor, which passes it to the page.
final class LaunchTaps: NSObject, UNUserNotificationCenterDelegate {
    static let shared = LaunchTaps()
    private var taps: [UNNotificationResponse] = []

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        taps.append(response)
        completionHandler()
    }

    func pass(to router: NotificationRouter) {
        let waiting = taps
        taps = []
        for tap in waiting {
            router.userNotificationCenter(UNUserNotificationCenter.current(), didReceive: tap, withCompletionHandler: {})
        }
    }
}

/// Firebase registers the app as soon as it is given Apple's push token, whatever FirebaseMessagingAutoInitEnabled says. So the token
/// stays here, on the phone, until the page asks for it: when the person turns the first alert on, and at each start while they
/// have alerts. A phone without alerts is unknown to Firebase.
@MainActor
final class AlertsToken {
    static let shared = AlertsToken()
    private var token: Data?
    private var open = false
    private var waiting: [() -> Void] = []

    func came(_ t: Data) {
        token = t
        if open { pass() }
    }

    /// No token: whoever waits goes on without one, and the page says that the alert could not be turned on.
    func failed() { done() }

    /// Passes the token on, now or as soon as Apple gives it (five seconds at most), then calls ready.
    func start(_ ready: @escaping () -> Void) {
        open = true
        waiting.append(ready)
        if token != nil { pass(); return }
        UIApplication.shared.registerForRemoteNotifications()
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in self?.done() }
    }

    /// The last alert is off: a new token stays here again.
    func stop() { open = false }

    private func pass() {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: token)
        done()
    }

    private func done() {
        let ready = waiting
        waiting = []
        ready.forEach { $0() }
    }
}

/// How the page reaches AlertsToken (pushReg and pushGone in index.html). An app-local plugin, registered in CapacitorView.swift.
@objc(EvparkAlertsPlugin)
public class EvparkAlertsPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "EvparkAlertsPlugin"
    public let jsName = "EvparkAlerts"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async { AlertsToken.shared.start { call.resolve() } }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            AlertsToken.shared.stop()
            call.resolve()
        }
    }
}

/// A link to a shared chargers' page, https://evpark.si/s/#CODE, that the person tapped in another app (bq in index.html). iOS hands
/// Evpark such links only in builds signed for the associated domain applinks:evpark.si, and App.swift passes them on. The event waits
/// until the page listens. An app-local plugin, registered in CapacitorView.swift. Android's is EvparkLinksPlugin.java.
@objc(EvparkLinksPlugin)
public class EvparkLinksPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "EvparkLinksPlugin"
    public let jsName = "EvparkLinks"
    public let pluginMethods: [CAPPluginMethod] = []

    override public func load() {
        // SwiftUI hands over a tapped link as an opened URL; the other name is how UIKit does it
        for name in [Notification.Name.capacitorOpenURL, Notification.Name.capacitorOpenUniversalLink] {
            NotificationCenter.default.addObserver(self, selector: #selector(came(_:)), name: name, object: nil)
        }
    }

    @objc private func came(_ note: Notification) {
        guard let url = (note.object as? [String: Any])?["url"] as? URL, url.scheme == "https", url.host == "evpark.si" else { return }
        notifyListeners("open", data: ["url": url.absoluteString], retainUntilConsumed: true)
    }
}
