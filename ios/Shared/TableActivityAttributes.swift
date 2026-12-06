import ActivityKit

struct TableActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        let title: String
        let detail: String
        let badge: String
        let tone: String
    }
}
