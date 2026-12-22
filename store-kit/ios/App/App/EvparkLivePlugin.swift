import ActivityKit
import Capacitor
import Foundation

/// The trip the phone guides, as a live card (Live Activity): the next turn, the arrival time and what is left. iOS shows it on the
/// Lock Screen and in the Dynamic Island, and from iOS 26 on the car's Dashboard in CarPlay, for every app and without a CarPlay
/// permission. The page sends it (navLive in index.html, the live flag); EvparkLive/EvparkLive.swift draws it.
/// An app-local plugin, registered in CapacitorView.swift.
@objc(EvparkLivePlugin)
public class EvparkLivePlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "EvparkLivePlugin"
    public let jsName = "EvparkLive"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise)
    ]

    /// A card left from a trip whose end the app did not live to see
    override public func load() {
        guard #available(iOS 18.0, *) else { return }
        for wait in [0.0, 3.0] { DispatchQueue.main.asyncAfter(deadline: .now() + wait) { LiveTrip.shared.tidy() } }  // iOS may name them a little late
    }

    /// {first, alert, kind, angle, left, far, text, road, warn, arrival, rest, short, old, rtl}. first: a new trip. alert: the turn is near,
    /// so the card comes forward. Answers on: false when there is no card to show for this trip (an older iOS, switched off, or taken away).
    @objc func show(_ call: CAPPluginCall) {
        guard #available(iOS 18.0, *) else { call.resolve(["on": false]); return }
        func s(_ key: String, _ most: Int) -> String { String((call.getString(key) ?? "").prefix(most)) }
        var state = TripAttributes.ContentState()
        state.kind = s("kind", 8)
        state.angle = call.getDouble("angle") ?? 0
        state.left = call.getBool("left") ?? false
        state.far = s("far", 16)
        state.text = s("text", 120)
        state.road = s("road", 80)
        state.warn = s("warn", 80)
        state.arrival = s("arrival", 40)
        state.rest = s("rest", 60)
        state.short = s("short", 40)
        let trip = TripAttributes(old: s("old", 160), rightToLeft: call.getBool("rtl") ?? false)
        let first = call.getBool("first") ?? false, alert = call.getBool("alert") ?? false
        DispatchQueue.main.async { call.resolve(["on": LiveTrip.shared.show(state, trip, first: first, alert: alert)]) }
    }

    @objc func end(_ call: CAPPluginCall) {
        if #available(iOS 18.0, *) { DispatchQueue.main.async { LiveTrip.shared.end() } }
        call.resolve()
    }
}

@available(iOS 18.0, *)
@MainActor
final class LiveTrip {
    static let shared = LiveTrip()
    private var card: Activity<TripAttributes>?
    /// A trip is under way and its card may be on screen
    private var wanted = false
    /// The newest news while iOS still takes in the last
    private var next: (content: ActivityContent<TripAttributes.ContentState>, alert: AlertConfiguration?)?
    private var busy = false

    func show(_ state: TripAttributes.ContentState, _ trip: TripAttributes, first: Bool, alert: Bool) -> Bool {
        if first {
            if card != nil { end() }
            wanted = true
        }
        guard wanted, ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
        // The page sends the card at least once a minute. Without news for three the phone has lost its position or the app has gone
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(180), relevanceScore: 100)
        if let c = card {
            switch c.activityState {
            case .dismissed:  // the driver swiped it away: not again on this trip
                card = nil
                wanted = false
                return false
            case .ended:  // iOS ends a card after eight hours
                card = nil
            default:
                // The voice says the turn, so the card comes forward without a sound of its own
                next = (content, alert ? AlertConfiguration(title: "\(state.text)", body: "\(state.far)", sound: .named("quiet.wav")) : next?.alert)
                pass()
                return true
            }
        }
        do {
            card = try Activity.request(attributes: trip, content: content, pushType: nil)
            return true
        } catch ActivityAuthorizationError.visibility {
            return true  // Evpark is not in front just now: with the next news
        } catch {
            CarDiary.add("live card", false, error)
            wanted = false
            return false
        }
    }

    private func pass() {
        guard !busy, let c = card else { return }
        busy = true
        Task { @MainActor in
            while let n = next, card?.id == c.id {
                next = nil
                await c.update(n.content, alertConfiguration: n.alert)
            }
            busy = false
            if next != nil { pass() }
        }
    }

    func end() {
        wanted = false
        next = nil
        card = nil
        tidy()
    }

    /// Takes away every card of ours but the one of the trip under way
    func tidy() { Self.clear(except: card?.id) }

    nonisolated static func clear(except id: String? = nil, _ then: (@Sendable () -> Void)? = nil) {
        let cards = Activity<TripAttributes>.activities.filter { $0.id != id }
        Task.detached {
            for a in cards { await a.end(nil, dismissalPolicy: .immediate) }
            then?()
        }
    }
}
