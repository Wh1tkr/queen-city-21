import AVFoundation
import OSLog
import SwiftUI
import UIKit
import WebKit

@MainActor
struct GameWebView: UIViewRepresentable {
    let url: URL
    let server: GameServer
    let activity: TableActivityController
    let onError: (String?) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(server: server, activity: activity, onError: onError)
    }

    func makeUIView(context: Context) -> TableWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        let coordinator = context.coordinator
        for name in Coordinator.channels { config.userContentController.add(coordinator, name: name) }
        let view = TableWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.navigationDelegate = coordinator
        coordinator.load(view, url: url)
        return view
    }

    func updateUIView(_ webView: TableWebView, context: Context) {}

    static func dismantleUIView(_ view: TableWebView, coordinator: Coordinator) {
        view.navigationDelegate = nil
        for name in Coordinator.channels { view.configuration.userContentController.removeScriptMessageHandler(forName: name) }
        view.stopLoading()
        coordinator.stop()
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        #if DEBUG
        static let channels = ["queenCityTable", "queenCityAmbience", "queenCityDiag"]
        #else
        static let channels = ["queenCityTable", "queenCityAmbience"]
        #endif
        private let diagLog = Logger(subsystem: "com.wh1tkr.queencity21", category: "WebDiag")
        private let server: GameServer
        private let activity: TableActivityController
        private let onError: (String?) -> Void
        private let ambience = TableAmbience(observing: .default)
        private var attemptedRecovery = false

        init(server: GameServer, activity: TableActivityController, onError: @escaping (String?) -> Void) {
            self.server = server
            self.activity = activity
            self.onError = onError
        }

        func load(_ view: WKWebView, url: URL) {
            guard server.isGameDocument(url) else { return }
            let scripts = view.configuration.userContentController
            scripts.removeAllUserScripts()
            let restore = activity.shouldRestoreTable
            if restore {
                scripts.addUserScript(WKUserScript(source: "window.__noHome = true;",
                                                   injectionTime: .atDocumentStart, forMainFrameOnly: true))
            }
            #if DEBUG
            // Simulator CI sometimes opens on the table instead of the home screen.
            // Record which startup path the page takes and any script error.
            diagLog.notice("load restore=\(restore, privacy: .public)")
            scripts.addUserScript(WKUserScript(source: Self.diagnostics, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            #endif
            view.load(URLRequest(url: url))
        }

        func stop() { ambience.stop() }

        #if DEBUG
        static let diagnostics = #"""
        (function(){
          const post = m => { try { webkit.messageHandlers.queenCityDiag.postMessage(String(m).slice(0, 900)); } catch (e) {} };
          const nav = (performance.getEntriesByType('navigation')[0] || {}).type;
          post('start noHome=' + !!window.__noHome + ' nav=' + nav);
          addEventListener('error', e => {
            if (e.target && e.target !== window) post('resource failed ' + (e.target.src || e.target.href || e.target.tagName));
            else post('error ' + e.message + ' @' + e.filename + ':' + e.lineno);
          }, true);
          addEventListener('unhandledrejection', e => post('rejection ' + (e.reason && (e.reason.stack || e.reason))));
          const consoleError = console.error;
          console.error = function (...args) { post('console.error ' + args.join(' ')); return consoleError.apply(this, args); };
          const hidden = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
          Object.defineProperty(HTMLElement.prototype, 'hidden', {configurable: true, get: hidden.get, set(value) {
            if (this.id === 'home') post('home.hidden=' + value + ' ' + (new Error().stack || '').split('\n').slice(1, 4).join(' | '));
            hidden.set.call(this, value);
          }});
          let last = '', ticks = 0;
          const timer = setInterval(() => {
            const home = document.getElementById('home'), app = document.getElementById('app');
            const state = JSON.stringify({home: home && home.hidden, app: app && app.hidden,
              session: window.QC21Session && window.QC21Session.state, game: !!window.__bj,
              phase: window.__bj && window.__bj.phase, w: innerWidth, h: innerHeight});
            if (state !== last) { last = state; post('state ' + state); }
            else if (ticks % 15 === 0) post('alive');
            if (++ticks > 600) clearInterval(timer);
          }, 1000);
          // Shows whether a UI-test tap reached the page, and what it hit.
          for (const type of ['pointerdown', 'click']) addEventListener(type, e => {
            const t = e.target && e.target.closest ? (e.target.closest('button,[role=button],a,label') || e.target) : e.target;
            post(type + ' ' + (t && (t.id || t.getAttribute && t.getAttribute('aria-label') || (t.textContent || '').trim().slice(0, 40) || t.tagName)));
          }, true);
          addEventListener('pagehide', () => post('pagehide'));
        })();
        """#
        #endif

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  let url = message.frameInfo.request.url, server.isGameDocument(url),
                  let topURL = message.webView?.url, server.isGameDocument(topURL) else { return }
            switch message.name {
            case "queenCityTable":
                activity.receive(message.body)
            case "queenCityAmbience":
                if let active = message.body as? Bool { ambience.setWanted(active) }
            case "queenCityDiag":
                diagLog.notice("page \(String(describing: message.body), privacy: .public)")
            default:
                break
            }
        }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if action.targetFrame?.isMainFrame == true && server.isGameDocument(url) {
                decisionHandler(.allow)
                return
            }
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated && url.scheme == "https" {
                UIApplication.shared.open(url)
            }
        }

        func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
            attemptedRecovery = false
            (view as? TableWebView)?.publishSafeArea(force: true)
            onError(nil)
        }

        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            showError(error)
        }

        func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            showError(error)
        }

        private func showError(_ error: Error) {
            let problem = error as NSError
            #if DEBUG
            diagLog.notice("navigation error \(problem.domain, privacy: .public) \(problem.code, privacy: .public)")
            #endif
            if problem.domain == NSURLErrorDomain && problem.code == NSURLErrorCancelled { return }
            ambience.setWanted(false)
            onError(problem.localizedDescription)
        }

        func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
            #if DEBUG
            diagLog.notice("web content process terminated; recovery=\(!self.attemptedRecovery, privacy: .public)")
            #endif
            ambience.setWanted(false)
            if !attemptedRecovery, let url = server.url {
                attemptedRecovery = true
                load(view, url: url)
            } else {
                onError("The game closed unexpectedly. Reopen your saved table.")
            }
        }
    }
}

@MainActor
final class TableWebView: WKWebView {
    private var lastInsets: UIEdgeInsets?

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        publishSafeArea()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        publishSafeArea()
    }

    fileprivate func publishSafeArea(force: Bool = false) {
        guard let window, !bounds.isEmpty, url != nil else { return }
        let safe = convert(window.safeAreaLayoutGuide.layoutFrame, from: window)
        let insets = UIEdgeInsets(top: max(0, safe.minY - bounds.minY),
                                  left: max(0, safe.minX - bounds.minX),
                                  bottom: max(0, bounds.maxY - safe.maxY),
                                  right: max(0, bounds.maxX - safe.maxX))
        guard force || insets != lastInsets else { return }
        lastInsets = insets
        let values = [insets.top, insets.right, insets.bottom, insets.left].map { String(Double($0)) }
        evaluateJavaScript("window.__ins=[\(values.joined(separator: ","))];window.dispatchEvent(new Event('resize'));")
    }
}

// Ambient playback mixes with other apps and honors Silent Mode. It owns no Now Playing controls.
@MainActor
private final class TableAmbience: NSObject {
    private var player: AVAudioPlayer?
    private var wanted = false
    private var interrupted = false

    init(observing nc: NotificationCenter) {
        super.init()
        nc.addObserver(self, selector: #selector(appWillResign(_:)), name: UIApplication.willResignActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(appBecameActive(_:)), name: UIApplication.didBecomeActiveNotification, object: nil)
        nc.addObserver(self, selector: #selector(interruption(_:)), name: AVAudioSession.interruptionNotification, object: nil)
    }

    func setWanted(_ value: Bool) {
        wanted = value
        refresh()
    }

    func stop() {
        wanted = false
        player?.stop()
        player = nil
    }

    @objc private func appWillResign(_ note: Notification) { pausePlayback() }
    @objc private func appBecameActive(_ note: Notification) { refresh() }

    private func pausePlayback() { player?.pause() }

    private func refresh() {
        guard wanted, !interrupted, UIApplication.shared.applicationState == .active else {
            pausePlayback()
            return
        }
        if player?.isPlaying == true { return }
        guard let url = Bundle.main.url(forResource: "table-ambience", withExtension: "mp3", subdirectory: "Game/snd") else { return }
        do {
            let session = AVAudioSession.sharedInstance()
            if session.category != .ambient { try session.setCategory(.ambient, mode: .default) }
            try session.setActive(true)
            if player == nil {
                player = try AVAudioPlayer(contentsOf: url)
                player?.numberOfLoops = -1
            }
            player?.play()
        } catch {
            player = nil
        }
    }

    @objc private func interruption(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        if type == .began {
            interrupted = true
            pausePlayback()
        } else {
            interrupted = false
            let flags = note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
            if AVAudioSession.InterruptionOptions(rawValue: flags).contains(.shouldResume) { refresh() }
        }
    }
}
