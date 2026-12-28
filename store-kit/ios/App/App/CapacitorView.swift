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
/// A page without one (Privacy, Legal notice) lends its own background.
/// The clock's text follows the strip: light on a dark colour, dark on a light one, whatever the phone's setting is.
final class EvparkBridgeViewController: CAPBridgeViewController {
    private var themeColorObservation: NSKeyValueObservation?
    private var pageColorObservation: NSKeyValueObservation?
    /// iOS paints ordinary page content above the page's top edge but not sticky content, so on a scrolled page the strip
    /// under the clock showed the map or a button there, whatever the header did. A plain view over the web view, down to
    /// the safe area and painted with the strip's colour, covers it. It takes no touches.
    private let stripCover = UIView()
    /// The bottom room taken back from the scroll view (viewSafeAreaInsetsDidChange).
    private var bottomTaken: CGFloat = 0

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // The page and the car screen (CarPlay navigation builds); see EvparkCarPlugin.swift
        bridge?.registerPluginInstance(EvparkCarPlugin())
        // The trip the phone guides, as a live card on the Lock Screen and in the car; see EvparkLivePlugin.swift
        bridge?.registerPluginInstance(EvparkLivePlugin())
        // Alerts: Apple's push token waits on the phone until one is on; see AlertsToken in AppDelegate.swift
        bridge?.registerPluginInstance(EvparkAlertsPlugin())
        // Links to a shared chargers' page (evpark.si/s/#CODE) that were tapped in another app; see AppDelegate.swift
        bridge?.registerPluginInstance(EvparkLinksPlugin())
        bridge?.registerPluginInstance(EvparkCsvPlugin())
        // The tap on a notification that started the app, if one did; see LaunchTaps in AppDelegate.swift
        if let router = bridge?.notificationRouter { LaunchTaps.shared.pass(to: router) }
        // WebKit gives a page the phone's language with that language's own country (tr-DE arrives as tr-TR, en-NL as en-GB),
        // so the phone's region goes to the page from here; the first start picks the country by it (EVP_REGION in index.html).
        if let region = Locale.current.region?.identifier, region.count == 2 {
            webView?.configuration.userContentController.addUserScript(WKUserScript(source: "window.EVP_REGION='\(region)'",
                                                                                    injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if let webView = webView {
            stripCover.isUserInteractionEnabled = false
            stripCover.translatesAutoresizingMaskIntoConstraints = false
            webView.addSubview(stripCover)
            NSLayoutConstraint.activate([
                stripCover.topAnchor.constraint(equalTo: webView.topAnchor),
                stripCover.leadingAnchor.constraint(equalTo: webView.leadingAnchor),
                stripCover.trailingAnchor.constraint(equalTo: webView.trailingAnchor),
                stripCover.bottomAnchor.constraint(equalTo: webView.safeAreaLayoutGuide.topAnchor)
            ])
        }
        themeColorObservation = webView?.observe(\.themeColor, options: [.initial, .new]) { [weak self] _, _ in
            self?.paintTopStrip()
        }
        pageColorObservation = webView?.observe(\.underPageBackgroundColor, options: [.new]) { [weak self] _, _ in
            self?.paintTopStrip()
        }
    }

    /// The page's tab bar already leaves room for the home indicator. With contentInset "always" iOS adds that room once more
    /// below the end of the page (34 pt), and a fixed layer never leaves the page: on the last 34 pt of every page the tab bar
    /// rose and left an empty strip under it. Closing the keyboard on Route left the page scrolled there. Take that room back,
    /// so a page ends at the bottom edge of the screen; the top stays. (additionalSafeAreaInsets has no effect inside SwiftUI.)
    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        guard let scrollView = webView?.scrollView else { return }
        let bottom = view.safeAreaInsets.bottom
        scrollView.contentInset.bottom += bottomTaken - bottom
        bottomTaken = bottom
    }

    private func paintTopStrip() {
        guard let webView = webView else { return }
        let color = (webView.themeColor ?? webView.underPageBackgroundColor ?? .systemBackground).resolvedColor(with: traitCollection)
        webView.backgroundColor = color
        webView.scrollView.backgroundColor = color
        stripCover.backgroundColor = color
        let style: UIStatusBarStyle = color.isDark ? .lightContent : .darkContent
        if style != preferredStatusBarStyle { setStatusBarStyle(style) }
    }
}

/// Export a copy through Files. The picker needs a local URL until it finishes.
@objc(EvparkCsvPlugin)
public final class EvparkCsvPlugin: CAPInstancePlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "EvparkCsvPlugin"
    public let jsName = "EvparkCsv"
    private static let reportEnabled: Bool = {
        let url = Bundle.main.bundleURL.appendingPathComponent("public/siterapor/enabled")
        return (try? String(contentsOf: url, encoding: .utf8)) == "1"
    }()
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ] + (EvparkCsvPlugin.reportEnabled ? [
        CAPPluginMethod(name: "saveReport", returnType: CAPPluginReturnPromise)
    ] : [])

    @MainActor private var pending: CAPPluginCall?
    @MainActor private var pendingFile: URL?

    @objc func save(_ call: CAPPluginCall) {
        guard let csv = call.getString("csv") else { call.reject("Missing CSV"); return }
        export(call, name: "evpark-charges.csv") { Data(csv.utf8) }
    }

    @objc func saveReport(_ call: CAPPluginCall) {
        guard Self.reportEnabled else { call.reject("Report disabled"); return }
        guard let title = call.getString("title"), !title.isEmpty, title.utf16.count <= 120,
              let text = call.getString("text"), !text.isEmpty, text.utf16.count <= 6000 else {
            call.reject("Invalid report")
            return
        }
        let rtl = call.getBool("rtl") ?? false
        export(call, name: "evpark-site.pdf") {
            // Lay out the translated text on a single A4 page, including RTL
            // paragraphs. No web page, links or external resources are loaded.
            let page = CGRect(x: 0, y: 0, width: 595, height: 842)
            let area = page.insetBy(dx: 42, dy: 42)
            let style = NSMutableParagraphStyle()
            style.alignment = rtl ? .right : .left
            style.baseWritingDirection = rtl ? .rightToLeft : .leftToRight
            style.lineSpacing = 2
            let lines = NSMutableAttributedString(string: title + "\n\n" + text, attributes: [
                .font: UIFont.systemFont(ofSize: 12), .foregroundColor: UIColor.black, .paragraphStyle: style
            ])
            lines.addAttribute(.font, value: UIFont.boldSystemFont(ofSize: 18),
                               range: NSRange(location: 0, length: title.utf16.count))
            let options: NSStringDrawingOptions = [.usesLineFragmentOrigin, .usesFontLeading]
            let size = CGSize(width: area.width, height: .greatestFiniteMagnitude)
            let height = ceil(lines.boundingRect(with: size, options: options, context: nil).height)
            let scale = min(1, area.height / height)
            return UIGraphicsPDFRenderer(bounds: page).pdfData { context in
                context.beginPage()
                context.cgContext.translateBy(x: area.minX + (rtl ? area.width * (1 - scale) : 0), y: area.minY)
                context.cgContext.scaleBy(x: scale, y: scale)
                lines.draw(with: CGRect(x: 0, y: 0, width: area.width, height: height), options: options, context: nil)
            }
        }
    }

    private func export(_ call: CAPPluginCall, name: String, data: @escaping @MainActor () -> Data) {
        DispatchQueue.main.async {
            guard self.pending == nil, let parent = self.bridge?.viewController, parent.presentedViewController == nil else {
                call.reject("Picker unavailable")
                return
            }
            let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do {
                try data().write(to: file, options: [.atomic, .completeFileProtection])
            } catch {
                call.reject(name.hasSuffix(".pdf") ? "PDF export failed" : "CSV export failed")
                return
            }
            self.pending = call
            self.pendingFile = file
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            parent.present(picker, animated: true)
        }
    }

    @MainActor private func finish() {
        if let pendingFile { try? FileManager.default.removeItem(at: pendingFile) }
        pendingFile = nil
        pending?.resolve()
        pending = nil
    }

    @MainActor public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finish() }
    @MainActor public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { finish() }
}

private extension UIColor {
    var isDark: Bool {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        guard getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return false }
        return 0.299 * red + 0.587 * green + 0.114 * blue < 0.5
    }
}
