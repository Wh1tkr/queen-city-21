import SwiftUI

@main
@MainActor
struct QueenCity21App: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var server = GameServer()
    @StateObject private var activity = TableActivityController()
    @State private var gameError: String?
    @State private var loadAttempt = 0

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.035, green: 0.09, blue: 0.07).ignoresSafeArea()
                if let url = server.url {
                    GameWebView(url: url, server: server, activity: activity, onError: { gameError = $0 })
                        .id(loadAttempt)
                        .ignoresSafeArea(.container)
                }
                if let error = server.errorMessage ?? gameError {
                    VStack(spacing: 14) {
                        Text("The table couldn’t open").font(.headline)
                        Text(error).font(.subheadline).multilineTextAlignment(.center)
                        Button("Try again") {
                            gameError = nil
                            loadAttempt += 1
                            server.start()
                        }
                        .buttonStyle(.borderedProminent)
                    }
                    .padding(24)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18))
                    .padding()
                } else if server.url == nil {
                    ProgressView("Opening table…")
                }
            }
            .preferredColorScheme(.dark)
            .onAppear {
                activity.setForeground(scenePhase == .active)
                server.start()
            }
            .onChange(of: scenePhase) { phase in
                activity.setForeground(phase == .active)
                if phase == .active { server.start() }
            }
        }
    }
}
