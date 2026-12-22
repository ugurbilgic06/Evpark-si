import ActivityKit
import SwiftUI
import WidgetKit

// The live card of a trip the phone guides (TripAttributes): the Lock Screen, the Dynamic Island and, from iOS 26, the car's Dashboard
// in CarPlay. It looks like the card at the top of the app's navigation (#nav in app-design.css).

@main
struct EvparkLiveBundle: WidgetBundle {
    var body: some Widget { TripCard() }
}

private extension Color {
    static let night = Color(red: 0x10 / 255, green: 0x21 / 255, blue: 0x29 / 255)  // --night
    static let sun = Color(red: 0xFF / 255, green: 0xD0 / 255, blue: 0x44 / 255)  // the arrow, #nav-ic
    static let subroad = Color(red: 0xCB / 255, green: 0xDB / 255, blue: 0xE2 / 255)  // --subroad
}

struct TripCard: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TripAttributes.self) { context in
            TripView(context: context)
                .environment(\.layoutDirection, context.attributes.rightToLeft ? .rightToLeft : .leftToRight)
                .activityBackgroundTint(.night)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let s = context.state, old = context.isStale
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Arrow(state: s, side: 44).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(old ? "" : s.short)
                        .font(.system(size: 14, weight: .medium)).monospacedDigit()
                        .foregroundStyle(Color.subroad)
                        .lineLimit(2).multilineTextAlignment(.trailing)
                        .padding(.trailing, 4)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(old ? "" : s.far).font(.system(size: 28, weight: .heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 2) {
                        Text(old ? context.attributes.old : s.text).font(.system(size: 18, weight: .semibold)).minimumScaleFactor(0.7)
                        if !old, !s.under.isEmpty {
                            Text(s.under).font(.system(size: 15, weight: s.warn.isEmpty ? .regular : .semibold))
                                .foregroundStyle(s.warn.isEmpty ? Color.subroad : Color.sun)
                        }
                    }
                    .lineLimit(old ? 2 : 1)
                }
            } compactLeading: {
                Arrow(state: s, side: 22)
            } compactTrailing: {
                Text(old ? "…" : s.far).font(.system(size: 14, weight: .semibold)).monospacedDigit()
                    .foregroundStyle(Color.sun).lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: 60)
            } minimal: {
                Arrow(state: s, side: 22)
            }
            .keylineTint(.sun)
        }
        .supplementalActivityFamilies([.small])
    }
}

private extension TripAttributes.ContentState {
    /// The line under the instruction: a speed camera ahead goes before the road's name
    var under: String { warn.isEmpty ? road : warn }
}

struct TripView: View {
    @Environment(\.activityFamily) private var family
    let context: ActivityViewContext<TripAttributes>

    var body: some View {
        if family == .small {
            SmallCard(state: context.state, old: context.isStale ? context.attributes.old : nil)
        } else {
            LargeCard(state: context.state, old: context.isStale ? context.attributes.old : nil)
        }
    }
}

/// The Lock Screen, and a phone without a Dynamic Island when the turn is near; iOS cuts off what is higher than 160 points
struct LargeCard: View {
    let state: TripAttributes.ContentState
    /// In place of the turn, once the card has had no news for a while
    let old: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: 14) {
                Arrow(state: state, side: 54)
                VStack(alignment: .leading, spacing: 1) {
                    if let o = old {
                        Text(o).font(.system(size: 17, weight: .semibold)).lineLimit(3)
                    } else {
                        if !state.far.isEmpty { Text(state.far).font(.system(size: 30, weight: .heavy)).monospacedDigit().lineLimit(1) }
                        Text(state.text).font(.system(size: 18, weight: .bold)).lineLimit(1).minimumScaleFactor(0.65)
                        if !state.road.isEmpty { Text(state.road).font(.system(size: 15)).foregroundStyle(Color.subroad).lineLimit(1) }
                    }
                }
                Spacer(minLength: 0)
            }
            if old == nil {
                Rectangle().fill(.white.opacity(0.18)).frame(height: 1)
                HStack {
                    Text(state.arrival).font(.system(size: 15, weight: .bold))
                    Spacer(minLength: 8)
                    Text(state.warn.isEmpty ? state.rest : state.warn).font(.system(size: 15, weight: state.warn.isEmpty ? .regular : .bold))
                        .foregroundStyle(state.warn.isEmpty ? Color.subroad : Color.sun)
                }
                .monospacedDigit().lineLimit(1).minimumScaleFactor(0.75)
            }
        }
        .foregroundStyle(.white)
        .padding(14)
    }
}

/// The car's Dashboard in CarPlay (170 x 78 to 240 x 100 points) and the Smart Stack of an Apple Watch
struct SmallCard: View {
    let state: TripAttributes.ContentState
    let old: String?

    var body: some View {
        HStack(spacing: 9) {
            VStack(spacing: 1) {
                Arrow(state: state, side: old != nil || state.far.isEmpty ? 44 : 36)
                if old == nil, !state.far.isEmpty {
                    Text(state.far).font(.system(size: 16, weight: .heavy)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            .frame(width: 54)
            VStack(alignment: .leading, spacing: 1) {
                Text(old ?? state.text).font(.system(size: 15, weight: .bold)).lineLimit(old == nil ? 2 : 3).minimumScaleFactor(0.7)
                if old == nil {
                    Text(state.warn.isEmpty ? state.short : state.warn)
                        .font(.system(size: 13, weight: state.warn.isEmpty ? .medium : .bold)).monospacedDigit()
                        .foregroundStyle(state.warn.isEmpty ? Color.subroad : Color.sun)
                        .lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(.white)
        .padding(.horizontal, 10).padding(.vertical, 6)
    }
}

struct Arrow: View {
    let state: TripAttributes.ContentState
    let side: CGFloat

    var body: some View {
        TurnShape(kind: state.kind, angle: state.angle, left: state.left)
            .stroke(Color.sun, style: StrokeStyle(lineWidth: side / 24 * 2.6, lineCap: .round, lineJoin: .round))
            .frame(width: side, height: side)
            .accessibilityHidden(true)
            // Right is right in every language: where text runs from right to left, SwiftUI would draw the shape the other way round
            .environment(\.layoutDirection, .leftToRight)
    }
}

/// The page's own arrows (navIcon in index.html), drawn in the same box of 24 x 24
struct TurnShape: Shape {
    let kind: String
    let angle: Double
    let left: Bool

    func path(in rect: CGRect) -> Path {
        var p = Path()
        let r = angle * .pi / 180
        func at(_ x: Double, _ y: Double, _ far: Double, _ a: Double) -> CGPoint { CGPoint(x: x + far * sin(a), y: y - far * cos(a)) }
        /// The two short lines of an arrow head whose tip lies at (x, y)
        func head(_ tip: CGPoint, _ size: Double, _ open: Double) {
            p.move(to: at(tip.x, tip.y, size, r + .pi - open))
            p.addLine(to: tip)
            p.addLine(to: at(tip.x, tip.y, size, r + .pi + open))
        }
        switch kind {
        case "there":
            p.move(to: CGPoint(x: 12, y: 22))
            p.addCurve(to: CGPoint(x: 19, y: 10), control1: CGPoint(x: 12, y: 22), control2: CGPoint(x: 19, y: 15.6))
            p.addRelativeArc(center: CGPoint(x: 12, y: 10), radius: 7, startAngle: .degrees(0), delta: .degrees(-180))
            p.addCurve(to: CGPoint(x: 12, y: 22), control1: CGPoint(x: 5, y: 15.6), control2: CGPoint(x: 12, y: 22))
            p.closeSubpath()
            p.addEllipse(in: CGRect(x: 9.4, y: 7.4, width: 5.2, height: 5.2))
        case "back":
            p.move(to: CGPoint(x: 16, y: 21))
            p.addLine(to: CGPoint(x: 16, y: 9))
            p.addRelativeArc(center: CGPoint(x: 12, y: 9), radius: 4, startAngle: .degrees(0), delta: .degrees(-180))
            p.addLine(to: CGPoint(x: 8, y: 14))
            p.move(to: CGPoint(x: 4.8, y: 11))
            p.addLine(to: CGPoint(x: 8, y: 14.5))
            p.addLine(to: CGPoint(x: 11.2, y: 11))
            if left { p = p.applying(CGAffineTransform(a: -1, b: 0, c: 0, d: 1, tx: 24, ty: 0)) }
        case "round":
            p.addEllipse(in: CGRect(x: 7.5, y: 7.5, width: 9, height: 9))
            p.move(to: CGPoint(x: 12, y: 23))
            p.addLine(to: CGPoint(x: 12, y: 16.5))
            let tip = at(12, 12, 10, r)
            p.move(to: at(12, 12, 4.5, r))
            p.addLine(to: tip)
            head(tip, 4, 0.6)
        default:
            let tip = angle == 0 ? CGPoint(x: 12, y: 3) : at(12, 11, 8, r)
            p.move(to: CGPoint(x: 12, y: 22))
            p.addLine(to: CGPoint(x: 12, y: 11))
            p.addLine(to: tip)
            head(tip, 4.5, 0.55)
        }
        let k = min(rect.width, rect.height) / 24
        return p.applying(CGAffineTransform(a: k, b: 0, c: 0, d: k, tx: rect.midX - 12 * k, ty: rect.midY - 12 * k))
    }
}
