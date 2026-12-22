import ActivityKit
import Foundation

/// What the live card of a trip shows: on the phone's Lock Screen, in the Dynamic Island and, with iOS 26, on the car's Dashboard in
/// CarPlay. Every text comes ready from the page, in the app's language (navLive in index.html).
/// In both the app (EvparkLivePlugin.swift) and its extension (EvparkLive/EvparkLive.swift).
@available(iOS 18.0, *)
struct TripAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// The arrow: "turn" (angle below), "round" (roundabout, angle of the exit), "back" (U-turn), "there" (arrival)
        var kind = "turn"
        /// Degrees from straight on, to the right above zero
        var angle = 0.0
        /// Traffic keeps left, so the U-turn goes the other way round
        var left = false
        /// "350 m"; empty once there
        var far = ""
        /// "Turn left"
        var text = ""
        /// The road after it, or the destination; may be empty
        var road = ""
        /// "Speed camera 400 m · 50"; empty when there is none ahead
        var warn = ""
        /// "Arrival 16:44"
        var arrival = ""
        /// "14 min · 9.2 km"
        var rest = ""
        /// "16:44 · 9.2 km", for the small card in the car
        var short = ""
    }

    /// Shown when the card has had no news for a while: "Navigation is on. Tap to return to Evpark."
    let old: String
    let rightToLeft: Bool
}
