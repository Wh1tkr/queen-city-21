import ActivityKit
import Combine
import Foundation
import OSLog

@MainActor
final class TableActivityController: ObservableObject {
    private typealias Table = Activity<TableActivityAttributes>
    private typealias State = TableActivityAttributes.ContentState

    private var desired: State?
    private var hasSnapshot = false
    private var foreground = false
    private var session = 0
    private var current: Table?
    private var currentSession: Int?
    private var dismissedSession: Int?
    private var recovered = false
    private var dirty = false
    private var draining = false

    var shouldRestoreTable: Bool { hasSnapshot ? desired != nil : !Table.activities.isEmpty }

    func setForeground(_ value: Bool) {
        foreground = value
        if value && hasSnapshot { schedule() }
    }

    func receive(_ body: Any) {
        guard let message = body as? [String: Any], let active = message["active"] as? Bool else { return }
        var next: State?
        if active {
            guard let title = message["title"] as? String, !title.isEmpty,
                  let detail = message["detail"] as? String,
                  let badge = message["badge"] as? String,
                  let tone = message["tone"] as? String else { return }
            // Bound UTF-8 bytes, including for custom multiplayer seat names, to fit ActivityKit's payload limit.
            func limited(_ text: String, _ bytes: Int) -> String {
                String(decoding: text.utf8.prefix(bytes), as: UTF8.self)
            }
            next = State(title: limited(title, 160), detail: limited(detail, 600),
                         badge: limited(badge, 100), tone: limited(tone, 24))
        }
        guard !hasSnapshot || next != desired else { return }
        if next != nil && desired == nil { session += 1 }
        desired = next
        hasSnapshot = true
        schedule()
    }

    private func schedule() {
        dirty = true
        guard !draining else { return }
        draining = true
        Task {
            while dirty {
                dirty = false
                await reconcile()
            }
            draining = false
        }
    }

    private func reconcile() async {
        if !recovered {
            recovered = true
            // A Live Activity can outlive the app process. Reuse its ID on a restored table.
            let existing = Table.activities
            current = existing.first
            currentSession = session
            for extra in existing.dropFirst() {
                await extra.end(nil, dismissalPolicy: .immediate)
            }
        }

        if let activity = current {
            if activity.activityState == .dismissed || activity.activityState == .ended {
                dismissedSession = currentSession
                current = nil
                currentSession = nil
            } else if desired == nil || currentSession != session || !ActivityAuthorizationInfo().areActivitiesEnabled {
                current = nil
                currentSession = nil
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        guard let state = desired, ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        // A table left alone goes stale after 15 minutes, so the Lock Screen never shows an old hand as if it were live.
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(15 * 60))
        if let activity = current {
            let staleSoon = (activity.content.staleDate ?? .distantFuture) < Date().addingTimeInterval(5 * 60)
            if activity.content.state != state || staleSoon { await activity.update(content) }
        } else if foreground && dismissedSession != session {
            do {
                current = try Table.request(attributes: TableActivityAttributes(), content: content, pushType: nil)
                Logger(subsystem: "com.wh1tkr.queencity21", category: "LiveActivity").notice("Table Live Activity started")
                currentSession = session
            } catch {
                // The game remains playable; foregrounding or a newer hand snapshot can retry.
            }
        }
    }
}
