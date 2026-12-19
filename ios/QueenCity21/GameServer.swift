import Combine
import Foundation
import Network
import OSLog

@MainActor
final class GameServer: ObservableObject {
    @Published private(set) var url: URL?
    @Published private(set) var errorMessage: String?

    private let launchPath = "/" + UUID().uuidString + "/"
    private let log = Logger(subsystem: "com.wh1tkr.queencity21", category: "GameServer")
    private var listener: NWListener?

    func start() {
        if let current = listener {
            guard case .waiting = current.state else { return }
            current.cancel()
            listener = nil
        }
        errorMessage = nil
        guard let game = Bundle.main.resourceURL?.appendingPathComponent("Game", isDirectory: true),
              let files = GameFiles(directory: game, prefix: launchPath) else {
            errorMessage = "The game files could not be loaded."
            return
        }
        do {
            let parameters = NWParameters.tcp
            parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: GameFiles.port)
            // The required endpoint already specifies both the local address and port.
            let server = try NWListener(using: parameters)
            listener = server
            server.newConnectionHandler = { connection in files.accept(connection) }
            server.stateUpdateHandler = { [weak self, weak server] state in
                Task { @MainActor in
                    guard let self = self, let server = server, self.listener === server else { return }
                    switch state {
                    case .ready:
                        self.errorMessage = nil
                        self.url = URL(string: "http://" + GameFiles.authority + self.launchPath)
                    case .waiting(let error):
                        self.log.notice("Game listener waiting: \(String(describing: error), privacy: .public)")
                        if self.url == nil { self.errorMessage = "Waiting for the local game server." }
                    case .failed(let error):
                        self.log.error("Game listener failed: \(String(describing: error), privacy: .public)")
                        self.url = nil
                        self.errorMessage = "The local game server is unavailable."
                        self.listener = nil
                        server.cancel()
                    default: break
                    }
                }
            }
            server.start(queue: files.queue)
        } catch {
            log.error("Could not create game listener: \(String(describing: error), privacy: .public)")
            errorMessage = "The local game server is unavailable."
        }
    }

    func isGameDocument(_ candidate: URL) -> Bool {
        guard url != nil, let parts = URLComponents(url: candidate, resolvingAgainstBaseURL: false),
              parts.scheme == "http", parts.host == "127.0.0.1", parts.port == Int(GameFiles.port.rawValue),
              parts.user == nil, parts.password == nil else { return false }
        return parts.percentEncodedPath == launchPath || parts.percentEncodedPath == launchPath + "index.html"
    }
}

// All connection callbacks and access to the active connection list use this serial queue.
private final class GameFiles {
    static let port: NWEndpoint.Port = 53921
    static let requestDeadline: TimeInterval = 90
    static let authority = "127.0.0.1:" + String(port.rawValue)
    let queue = DispatchQueue(label: "QueenCity21.game-files")
    let prefix: String
    private let files: [String: URL]
    private var active = [ObjectIdentifier: NWConnection]()
    private var requested = [ObjectIdentifier: String]()
    private var opened = [ObjectIdentifier: Date]()
    private let log = Logger(subsystem: "com.wh1tkr.queencity21", category: "GameServer")
    private let headerLimit = 16384
    private let endOfHeaders = Data("\r\n\r\n".utf8)
    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "webmanifest": "application/manifest+json",
        "png": "image/png", "webp": "image/webp", "svg": "image/svg+xml", "jpg": "image/jpeg",
        "mp3": "audio/mpeg", "wav": "audio/wav", "m4a": "audio/mp4", "woff2": "font/woff2"
    ]

    init?(directory: URL, prefix: String) {
        self.prefix = prefix
        let manager = FileManager.default
        let root = directory.resolvingSymlinksInPath().standardizedFileURL
        let keys: Set<URLResourceKey> = [.isRegularFileKey, .isSymbolicLinkKey]
        var allowed = [String: URL]()
        for folder in ["", "img", "img/worlds", "img/materials", "cards", "snd", "fonts", "vendor"] {
            let base = folder.isEmpty ? root : root.appendingPathComponent(folder)
            guard base.resolvingSymlinksInPath().standardizedFileURL.path == base.path else { continue }
            let entries = (try? manager.contentsOfDirectory(at: base, includingPropertiesForKeys: Array(keys),
                                                             options: [.skipsHiddenFiles])) ?? []
            for file in entries {
                let name = file.lastPathComponent
                guard Self.types[file.pathExtension.lowercased()] != nil,
                      let props = try? file.resourceValues(forKeys: keys),
                      props.isRegularFile == true, props.isSymbolicLink != true else { continue }
                allowed[folder.isEmpty ? name : folder + "/" + name] = file
            }
        }
        guard allowed["index.html"] != nil else { return nil }
        files = allowed
    }

    func accept(_ connection: NWConnection) {
        guard active.count < 48 else { connection.cancel(); return }
        let key = ObjectIdentifier(connection)
        active[key] = connection
        opened[key] = Date()
        connection.stateUpdateHandler = { [weak self, weak connection] state in
            switch state {
            case .failed: connection?.cancel()
            case .cancelled:
                self?.active.removeValue(forKey: key)
                self?.requested.removeValue(forKey: key)
                self?.opened.removeValue(forKey: key)
            default: break
            }
        }
        connection.start(queue: queue)
        // Only a connection that never sends a complete request is closed here. WebKit can open a
        // connection well before it writes the request on a busy device, and closing it then, or
        // cutting off a large file part way through, left the page blank or half loaded. Once a
        // response starts, the connection closes when the send finishes or fails.
        queue.asyncAfter(deadline: .now() + Self.requestDeadline) { [weak self, weak connection] in
            guard let self = self, let connection = connection,
                  self.active[key] != nil, self.requested[key] == nil else { return }
            self.log.notice("Closing a connection with no request after \(Int(Self.requestDeadline)) s")
            connection.cancel()
        }
        read(connection, pending: Data())
    }

    private func read(_ connection: NWConnection, pending: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: headerLimit - pending.count) {
            data, _, complete, error in
            guard error == nil, let data = data, !data.isEmpty else { connection.cancel(); return }
            var request = pending
            request.append(data)
            if let end = request.range(of: self.endOfHeaders),
               let header = String(data: request[..<end.lowerBound], encoding: .ascii) {
                self.serve(header, over: connection)
            } else if request.count >= self.headerLimit {
                self.send("431 Request Header Fields Too Large", over: connection)
            } else if complete {
                self.send("400 Bad Request", over: connection)
            } else {
                self.read(connection, pending: request)
            }
        }
    }

    private func serve(_ header: String, over connection: NWConnection) {
        let lines = header.components(separatedBy: "\r\n")
        let request = lines[0].split(separator: " ")
        guard request.count == 3, request[2] == "HTTP/1.1" || request[2] == "HTTP/1.0" else {
            return send("400 Bad Request", over: connection)
        }
        guard request[0] == "GET" || request[0] == "HEAD" else {
            return send("405 Method Not Allowed", headers: ["Allow: GET, HEAD"], over: connection)
        }
        var headers = [String: String]()
        for line in lines.dropFirst() {
            guard let colon = line.firstIndex(of: ":") else { return send("400 Bad Request", over: connection) }
            let name = line[..<colon].lowercased()
            guard headers[name] == nil else { return send("400 Bad Request", over: connection) }
            headers[name] = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
        }
        guard headers["host"] == Self.authority else { return send("400 Bad Request", over: connection) }
        let target = request[1].prefix { $0 != "?" }
        requested[ObjectIdentifier(connection)] = String(target.dropFirst(min(prefix.count, target.count)))
        if let start = opened[ObjectIdentifier(connection)], -start.timeIntervalSinceNow > 10 {
            let wait = Int(-start.timeIntervalSinceNow)
            log.notice("Request arrived \(wait) s after its connection opened: \(String(target.dropFirst(min(self.prefix.count, target.count))), privacy: .public)")
        }
        guard target.hasPrefix(prefix) else { return send("404 Not Found", over: connection) }
        let relative = String(target.dropFirst(prefix.count))
        // Request text is only a dictionary key. It never becomes a filesystem path.
        guard let file = files[relative.isEmpty ? "index.html" : relative],
              let type = Self.types[file.pathExtension.lowercased()],
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            return send("404 Not Found", over: connection)
        }
        var response = ["Content-Type: " + type, "Accept-Ranges: bytes",
                        "Cache-Control: private, max-age=31536000, immutable"]
        var bytes = 0..<data.count
        var status = "200 OK"
        if request[0] == "GET", let requested = headers["range"] {
            guard let range = Self.byteRange(requested, size: data.count) else {
                return send("416 Range Not Satisfiable", headers: ["Content-Range: bytes */\(data.count)"],
                            over: connection)
            }
            bytes = range
            status = "206 Partial Content"
            response.append("Content-Range: bytes \(bytes.lowerBound)-\(bytes.upperBound - 1)/\(data.count)")
        }
        send(status, headers: response, length: bytes.count,
             body: request[0] == "HEAD" ? Data() : data[bytes], over: connection)
    }

    private static func byteRange(_ header: String, size: Int) -> Range<Int>? {
        guard size > 0, header.lowercased().hasPrefix("bytes=") else { return nil }
        let parts = header.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }
        func number(_ part: Substring) -> Int? {
            guard !part.isEmpty, part.utf8.allSatisfy({ (48...57).contains($0) }) else { return nil }
            return Int(part)
        }
        if parts[0].isEmpty {
            guard let count = number(parts[1]), count > 0 else { return nil }
            return (size - min(count, size))..<size
        }
        guard let first = number(parts[0]), first < size else { return nil }
        if parts[1].isEmpty { return first..<size }
        guard let last = number(parts[1]), last >= first else { return nil }
        return first..<(min(last, size - 1) + 1)
    }

    private func send(_ status: String, headers: [String] = [], length: Int = 0,
                      body: Data = Data(), over connection: NWConnection) {
        let lines = ["HTTP/1.1 " + status, "Connection: close", "Content-Length: \(length)",
                     "X-Content-Type-Options: nosniff", "Referrer-Policy: no-referrer"] + headers
        var result = Data((lines.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        result.append(body)
        connection.send(content: result, contentContext: .finalMessage, isComplete: true,
                        completion: .contentProcessed { _ in connection.cancel() })
    }
}
