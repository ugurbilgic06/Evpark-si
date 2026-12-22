import UIKit

// Almost empty on purpose. SwiftUI owns the window, and a scene delegate that implements
// scene(_:openURLContexts:) would take URL delivery away from App.swift's .onOpenURL.
// This exists so per-scene UIKit APIs that SwiftUI does not surface have somewhere to go.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    #if compiler(>=6.2)
    /// An iPad window (iPadOS 26 and later) draws its close and resize dots over the page's top left corner, where our logo is.
    /// In the minimal style they stand in the strip above the page, which the safe area already keeps free.
    @available(iOS 26.0, *)
    func preferredWindowingControlStyle(for windowScene: UIWindowScene) -> UIWindowScene.WindowingControlStyle { .minimal }
    #endif
}
