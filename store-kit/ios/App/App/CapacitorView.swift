import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        EvparkBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// The strip under the clock sits outside the page (contentInset "always"), so iOS fills it with the web view's own
/// background, which Capacitor sets to the system black or white. In dark mode that left a seam under the app's header.
/// The page keeps its theme-color on the colour at the top of the screen (topTint in index.html); paint the strip with it.
/// The clock's text follows the phone's light or dark setting, so a colour it could not be read on is skipped.
final class EvparkBridgeViewController: CAPBridgeViewController {
    private var themeColorObservation: NSKeyValueObservation?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        themeColorObservation = webView?.observe(\.themeColor, options: [.initial, .new]) { [weak self] webView, _ in
            self?.paintTopStrip(webView.themeColor)
        }
    }

    private func paintTopStrip(_ themeColor: UIColor?) {
        let color = UIColor { traits in
            if let themeColor = themeColor, themeColor.isDark == (traits.userInterfaceStyle == .dark) {
                return themeColor
            }
            return UIColor.systemBackground.resolvedColor(with: traits)
        }
        webView?.backgroundColor = color
        webView?.scrollView.backgroundColor = color
    }
}

private extension UIColor {
    var isDark: Bool {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        guard getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return false }
        return 0.299 * red + 0.587 * green + 0.114 * blue < 0.5
    }
}
