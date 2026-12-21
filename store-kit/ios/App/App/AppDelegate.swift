import UIKit
import Capacitor
import CarPlay
import UserNotifications

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = LaunchTaps.shared
        return true
    }

    // Apple's push token for this phone goes to the alerts plugin (@capacitor-firebase/messaging), which keeps it on the phone until
    // the person turns the first alert on. The plugin asks for it only in builds with alerts (scripts/ios-firebase.sh).
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        // The car screen (CarPlay) gets its own scene; see CarPlay.swift.
        if connectingSceneSession.role == .carTemplateApplication {
            let car = UISceneConfiguration(name: "CarPlay", sessionRole: connectingSceneSession.role)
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
