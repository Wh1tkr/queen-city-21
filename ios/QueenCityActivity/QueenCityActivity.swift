import ActivityKit
import SwiftUI
import WidgetKit

private typealias HandState = TableActivityAttributes.ContentState

private let felt = Color(red: 0.035, green: 0.115, blue: 0.094)
private let brass = Color(red: 0.91, green: 0.78, blue: 0.55)
private let ivory = Color(red: 1, green: 0.96, blue: 0.86)

private extension HandState {
    var accent: Color {
        switch tone {
        case "win": return Color(red: 0.64, green: 0.90, blue: 0.72)
        case "loss": return Color(red: 1, green: 0.70, blue: 0.65)
        default: return brass
        }
    }

    var cards: [String] {
        badge.split(separator: " ").map(String.init).filter { token in
            token.count > 1 && token.last.map { "♠♥♦♣".contains($0) } == true
        }
    }

    var compactStatus: String {
        switch tone {
        case "win", "loss", "even":
            return badge.contains("$") ? badge : title
        case "blackjack": return "Blackjack"
        case "bet": return badge.contains("$") && badge.count > 1 ? badge : "Bets open"
        case "play":
            if title.hasPrefix("Insurance") { return "Insure?" }
            if title.hasPrefix("Even money") { return "Even $?" }
            if let dealer = detail.components(separatedBy: " · ").first(where: { $0.hasPrefix("Dealer ") }) {
                return "D " + String(dealer.dropFirst("Dealer ".count))
            }
            return "Your turn"
        default:
            if title.hasPrefix("Dealer") { return "Dealer" }
            if title.hasPrefix("Ready") { return "Ready" }
            if title == "Table in play" { return "In play" }
            if title == "Round complete" { return "Settled" }
            return title
        }
    }

    var symbol: String {
        switch tone {
        case "win": return "plus"
        case "loss": return "minus"
        case "even": return "equal"
        case "blackjack": return "suit.spade.fill"
        default: return "suit.club.fill"
        }
    }
}

// Prefer monochrome suit glyphs on the cards; the reds get their own ink.
private func cardType(_ text: String) -> String {
    text.reduce(into: "") { result, character in
        result.append(character)
        if "♠♥♦♣".contains(character) { result.append("\u{FE0E}") }
    }
}

private func spoken(_ text: String) -> String {
    text.replacingOccurrences(of: "♠", with: " of spades")
        .replacingOccurrences(of: "♥", with: " of hearts")
        .replacingOccurrences(of: "♦", with: " of diamonds")
        .replacingOccurrences(of: "♣", with: " of clubs")
}

private struct HandBadge: View {
    let state: HandState
    var minimal = false

    var body: some View {
        Group {
            if !state.cards.isEmpty {
                let visible = state.cards.suffix(minimal || state.cards.count > 2 ? 1 : 2)
                HStack(spacing: 2) {
                    ForEach(Array(visible.enumerated()), id: \.offset) { item in
                        let card = item.element
                        Text(verbatim: cardType(card))
                            .font(.system(size: 12, weight: .bold, design: .serif))
                            .foregroundStyle(card.contains("♥") || card.contains("♦")
                                             ? Color(red: 0.54, green: 0.10, blue: 0.13) : felt)
                            .padding(.horizontal, 2)
                            .frame(height: 20)
                            .background(ivory, in: RoundedRectangle(cornerRadius: 3))
                    }
                }
            } else if Int(state.badge) != nil || ["A", "BJ"].contains(state.badge) {
                Text(verbatim: state.badge)
                    .font(.system(size: 15, weight: .bold, design: .serif))
                    .foregroundStyle(ivory)
                    .monospacedDigit()
            } else {
                Image(systemName: state.symbol)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(state.accent)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: spoken(state.title + ". " + state.detail)))
    }
}

private struct TableName: View {
    var body: some View {
        Text("Queen City 21")
            .font(.caption.weight(.semibold))
            .foregroundStyle(brass)
            .lineLimit(1)
    }
}

private struct HandDetails: View {
    let state: HandState

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(verbatim: cardType(state.title))
                .font(.headline)
                .foregroundStyle(state.tone == "win" || state.tone == "loss" ? state.accent : ivory)
                .lineLimit(2)
            if !state.detail.isEmpty {
                Text(verbatim: cardType(state.detail))
                    .font(.subheadline)
                    .foregroundStyle(ivory.opacity(0.84))
                    .lineLimit(3)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: spoken(state.title + ". " + state.detail)))
    }
}

@main
struct QueenCityActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TableActivityAttributes.self) { context in
            VStack(alignment: .leading, spacing: 6) {
                TableName()
                HandDetails(state: context.state)
                    .opacity(context.isStale ? 0.6 : 1)
                if context.isStale {
                    Text("Open the game to catch up")
                        .font(.caption)
                        .foregroundStyle(ivory.opacity(0.7))
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(felt)
            .activitySystemActionForegroundColor(ivory)
        } dynamicIsland: { context in
            let state = context.state
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { TableName() }
                DynamicIslandExpandedRegion(.trailing) {
                    HandBadge(state: state).accessibilityHidden(true)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    HandDetails(state: state).padding(.top, 2)
                }
            } compactLeading: {
                HandBadge(state: state)
            } compactTrailing: {
                Text(verbatim: cardType(state.compactStatus))
                    .font(.caption2.weight(.semibold))
                    .monospacedDigit()
                    .foregroundStyle(state.accent)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .accessibilityHidden(true)
            } minimal: {
                HandBadge(state: state, minimal: true)
            }
            .keylineTint(state.accent)
        }
    }
}

#if DEBUG
struct QueenCityActivityPreviews: PreviewProvider {
    static var previews: some View {
        let attributes = TableActivityAttributes()
        let pair = HandState(title: "Your turn · 8♠ 8♠", detail: "Dealer 2♥ · $50 main", badge: "8♠ 8♠", tone: "play")
        let win = HandState(title: "Won $75", detail: "Last round · Bets open", badge: "+$75", tone: "win")
        return Group {
            attributes.previewContext(pair, viewKind: .dynamicIsland(.compact))
            attributes.previewContext(pair, viewKind: .dynamicIsland(.minimal))
            attributes.previewContext(pair, viewKind: .dynamicIsland(.expanded))
            attributes.previewContext(win, viewKind: .content)
        }
    }
}
#endif
