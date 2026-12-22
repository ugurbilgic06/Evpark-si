// Runs inside the app itself (run.sh): opens Evpark Plus as a driver does and buys it. The store is Xcode's test store
// (Products.storekit, no money); the shell, the bridge and the store plugin are the ones that ship.
import StoreKit
import StoreKitTest
import WebKit
import XCTest

class Trial: XCTestCase {
    enum Stop: Error { case noPage }

    /// A line for run.sh. "picture NAME" asks it for a picture of the screen.
    func say(_ s: String) {
        let line = s + "\n", path = "/tmp/evpark-buy-\(ProcessInfo.processInfo.environment["SIMULATOR_UDID"] ?? "none").txt"
        print(line, terminator: "")
        if !FileManager.default.fileExists(atPath: path) { FileManager.default.createFile(atPath: path, contents: nil) }
        if let f = FileHandle(forWritingAtPath: path) { f.seekToEndOfFile(); f.write(Data(line.utf8)); f.closeFile() }
    }

    func check(_ ok: Bool, _ what: String) { say((ok ? "ok      " : "NOT OK  ") + what) }

    func rest(_ seconds: Double) async throws { try await Task.sleep(nanoseconds: UInt64(seconds * 1e9)) }

    func picture(_ name: String) async throws { say("picture \(name)"); try await rest(6) }

    @MainActor func find(_ v: UIView) -> WKWebView? {
        if let w = v as? WKWebView { return w }
        for s in v.subviews { if let w = find(s) { return w } }
        return nil
    }

    @MainActor func page() async throws -> WKWebView {
        for _ in 0..<120 {
            for scene in UIApplication.shared.connectedScenes {
                for window in (scene as? UIWindowScene)?.windows ?? [] { if let w = find(window) { return w } }
            }
            try await rest(0.5)
        }
        throw Stop.noPage
    }

    @MainActor func js(_ web: WKWebView, _ code: String) async -> String {
        await withCheckedContinuation { go in
            web.evaluateJavaScript(code) { r, e in go.resume(returning: e.map { "ERROR \($0.localizedDescription)" } ?? "\(r ?? "nothing")") }
        }
    }

    /// Waits until the page says so.
    @MainActor func until(_ web: WKWebView, _ what: String, _ seconds: Int = 60) async throws -> Bool {
        for _ in 0..<(seconds * 2) {
            if await js(web, "(\(what)) ? 1 : 0") == "1" { return true }
            try await rest(0.5)
        }
        return false
    }

    /// Until the state that __see() reads (s) says so.
    @MainActor func sees(_ web: WKWebView, _ what: String, _ seconds: Int = 60) async throws -> Bool {
        try await until(web, "(function(s){ return \(what); })(JSON.parse(__see()))", seconds)
    }

    /// Opens the test store and the app with it.
    @MainActor func start(shop: String = "USA", locale: String = "en_US", ui: String = "en", market: String = "nl", dialogs: Bool = false,
                          before: (SKTestSession) throws -> Void = { _ in }) async throws -> (SKTestSession, WKWebView) {
        let store = try SKTestSession(contentsOf: Bundle(for: type(of: self)).url(forResource: "Products", withExtension: "storekit")!)
        store.resetToDefaultState(); store.clearTransactions(); store.disableDialogs = !dialogs
        store.storefront = shop; store.locale = Locale(identifier: locale)
        try before(store)
        let web = try await page()
        let open = "typeof __storeReady === 'function' && document.readyState === 'complete' && document.getElementById('mc-plus')"
        _ = try await until(web, open)
        if ui != "en" {
            _ = await js(web, "window.__old = 1; localStorage.setItem('trial', '{\"lang\":\"\(market)\",\"ui\":\"\(ui)\"}'); setTimeout(function(){ location.reload(); }, 50); 1")
            _ = try await until(web, "!window.__old && \(open)")
        }
        guard try await until(web, open, 20) else { say("NOT OK  the page did not open: \(await js(web, "document.body.innerText.slice(0, 200)"))"); throw Stop.noPage }
        _ = await js(web, "__storeReady()")
        check(try await sees(web, "s.row"), "iOS \(UIDevice.current.systemVersion), \(ui): the plans come from the store and Evpark Plus shows in My car")
        return (store, web)
    }

    /// Opens Evpark Plus from My car.
    @MainActor func sheet(_ web: WKWebView) async throws {
        _ = await js(web, "location.hash = '#mycar'; 1")
        try await rest(1)
        _ = await js(web, "__press('#mc-plus')")
        check(try await sees(web, "s.sheet && s.plans.length === 2 && s.button && !s.waits", 30), "My car opens Evpark Plus with both plans")
    }

    func bought(_ store: SKTestSession) -> [String] { store.allTransactions().map(\.productIdentifier) }
    @MainActor func state(_ web: WKWebView) async -> String { await js(web, "__see()") }
}

/// The way most drivers meet Plus: a trip that needs a stop, the locked plan, the free week, and the plan opens.
final class Trip: Trial {
    @MainActor func testTrip() async throws {
        let (store, web) = try await start()
        _ = await js(web, "__trip('Amsterdam', 'Maastricht')")
        check(try await sees(web, "s.locked", 90), "a long trip offers the charging plan")
        try await rest(3)
        _ = await js(web, "document.getElementById('rt-plus').scrollIntoView({block: 'center'}); 1")
        try await picture("1-locked-plan")
        check(await js(web, "__press('#rt-plus')") == "pressed", "the locked plan opens Evpark Plus")
        check(try await sees(web, "s.sheet && s.why && /7 days/.test(s.button) && /\\$24\\.99/.test(s.plans[0]) && /\\$2\\.99/.test(s.plans[1]) && /Free for 7 days, then \\$24\\.99 a year/.test(s.terms)", 30),
              "the free week, both prices and the terms are right")
        say(await state(web))
        try await picture("2-evpark-plus")
        let t = Date()
        check(await js(web, "__press('#plus-go')") == "pressed", "the button takes the tap")
        check(try await sees(web, "s.said.indexOf('bought evpark_plus_yearly') > -1", 120), "the yearly plan with the free week is bought in \(Int(Date().timeIntervalSince(t))) s")
        check(bought(store) == ["evpark_plus_yearly"], "the store has one purchase: \(bought(store))")
        check(try await sees(web, "!s.sheet && !s.locked && s.stops.length > 1", 60), "Evpark Plus closes and the plan of the trip opens")
        check(try await sees(web, "s.active === 'Active'", 20), "My car says that Plus is active")
        say(await state(web))
        _ = await js(web, "document.querySelector('#rt-al .rt-plan').scrollIntoView({block: 'center'}); 1")
        try await picture("3-open-plan")
    }
}

/// The monthly plan, in German and in euro.
final class Monthly: Trial {
    @MainActor func testMonthly() async throws {
        let (store, web) = try await start(shop: "DEU", locale: "de_DE", ui: "de", market: "de")
        try await sheet(web)
        _ = await js(web, "__press('#plus-body .plus-p[data-i=\"1\"]')")
        check(try await sees(web, "/2,99 €/.test(s.button) && /24,99 €/.test(s.plans[0])", 20), "the monthly plan can be chosen, prices in euro")
        say(await state(web))
        try await picture("4-monthly-german")
        _ = await js(web, "__press('#plus-go')")
        check(try await sees(web, "s.said.indexOf('bought evpark_plus_monthly') > -1", 120), "the monthly plan is bought")
        check(try await sees(web, "!s.sheet && s.active === 'Aktiv'", 30), "Evpark Plus closes and is active")
        check(bought(store) == ["evpark_plus_monthly"], "the store has one purchase: \(bought(store))")
        say(await state(web))
    }
}

/// A family's phone: the payment waits for a parent, and Plus starts when the parent says yes.
final class AskToBuy: Trial {
    @MainActor func testAskToBuy() async throws {
        let (store, web) = try await start(before: { $0.askToBuyEnabled = true })
        try await sheet(web)
        _ = await js(web, "__press('#plus-go')")
        check(try await sees(web, "/Waiting for approval/.test(s.message) && !s.waits", 90), "a payment that waits for a parent says so")
        say(await state(web))
        try await picture("5-waiting")
        for t in store.allTransactions() { try store.approveAskToBuyTransaction(identifier: t.identifier) }
        check(try await sees(web, "s.active === 'Active'", 90), "Plus starts by itself after the parent's yes")
        check(try await sees(web, "!s.sheet", 10), "the open card says welcome and closes (since version 1.0.3)")
        say(await state(web))
    }
}

/// A new phone or a new installation: the subscription is there already.
final class Restore: Trial {
    @MainActor func testRestore() async throws {
        let (_, web) = try await start(before: { try $0.buyProduct(productIdentifier: "evpark_plus_yearly") })
        if try await sees(web, "s.active === 'Active'", 8) { say("        Plus was active before the button was pressed") } else {
            try await sheet(web)
            check(await js(web, "__press('#plus-rs')") == "pressed", "Restore purchases takes the tap")
        }
        check(try await sees(web, "s.active === 'Active' && !s.sheet", 60), "a subscription bought before is active again")
        say(await state(web))
    }
}

/// The store refuses once, then the same button buys.
final class Refused: Trial {
    @MainActor func testRefused() async throws {
        let (store, web) = try await start(before: { $0.failTransactionsEnabled = true; $0.failureError = .unknown })
        try await sheet(web)
        _ = await js(web, "__press('#plus-go')")
        check(try await sees(web, "s.message && !s.waits && s.sheet", 90), "a refused payment says so and leaves the button usable")
        say(await state(web))
        // Turning the failure off is not enough: the test store goes on refusing until its settings are the file's own again
        store.failTransactionsEnabled = false; store.resetToDefaultState(); store.disableDialogs = true
        try await rest(5)
        _ = await js(web, "__press('#plus-go')")
        check(try await sees(web, "s.active === 'Active'", 120), "the second try buys")
        say(await state(web))
    }
}

/// Apple's own payment window opens; run.sh takes its picture.
final class Window: Trial {
    @MainActor func testWindow() async throws {
        let (store, web) = try await start(dialogs: true)
        try await sheet(web)
        check(await js(web, "__press('#plus-go')") == "pressed", "the button takes the tap")
        try await rest(20)
        try await picture("6-payment-window")
        check(try await sees(web, "s.waits && !s.message && !s.said.length", 5), "Apple's window is open: the page waits, without a fault")
        check(bought(store).isEmpty, "nothing is bought before the window is answered")
        say(await state(web))
    }
}
