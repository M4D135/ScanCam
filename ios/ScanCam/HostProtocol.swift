import Foundation
import WebKit

/// What a read felt like: one tap for a new code, two for a code already in the list,
/// an error buzz when nothing was read. Same kinds as the Android app.
enum HapticKind: String {
    case newCode = "new"
    case repeatedCode = "repeat"
    case miss = "miss"
}

/// A colour reported by the page (CSS rgb() or #rrggbb), components from 0 to 1.
struct RGB: Equatable {
    var r: Double
    var g: Double
    var b: Double
}

/// What the page reports: whether the camera runs (screen kept on) and its colours.
struct HostState: Equatable {
    var camera = false
    var light = false
    var page: RGB?
}

enum HostRequest: Equatable {
    case hello
    case state(HostState)
    case copy(String)
    case share(name: String, text: String)
    case save(name: String, text: String)
    case open(URL)
    case haptic(HapticKind)
    case openSettings
    case native(NativeRequest)
    case cancel(String)
}

/// Message channel between the page (src/platform.js) and the app.
///
/// The page sees a `ScanCamHost` object with the same interface as in the
/// Android app: postMessage() of JSON strings, and « message » events in
/// return. Nothing native is exposed to the page: every request is validated
/// here before the app acts on it.
enum HostProtocol {
    static let handlerName = "scancam"
    static let logHandlerName = "scancamLog"
    /// The page is loaded with this https base: a secure context (camera,
    /// clipboard) with storage of its own. Nothing is ever fetched from it.
    /// The origin is fixed: changing it would lose the saved lists.
    static let appHost = "app.scancam.invalid"
    static let appOrigin = URL(string: "https://app.scancam.invalid/")!
    static let protocolVersion = 1
    static let maxMessageChars = 32 * 1024 * 1024
    static let maxCopyChars = 1_000_000
    static let maxExportChars = 25_000_000

    /// Injected before the page's own scripts.
    static let bootstrapScript = """
    (() => {
      if (window.ScanCamHost) return;
      const listeners = new Set();
      const host = {
        platform: 'ios',
        protocolVersion: 2,
        postMessage(message) { window.webkit.messageHandlers.\(handlerName).postMessage(String(message)); },
        addEventListener(type, listener) { if (type === 'message' && typeof listener === 'function') listeners.add(listener); },
        removeEventListener(type, listener) { listeners.delete(listener); },
      };
      Object.defineProperty(window, '__scancamDeliver', { value(data) {
        const event = { data };
        for (const listener of listeners) { try { listener(event); } catch (error) { /* One listener must not stop the others. */ } }
      } });
      Object.defineProperty(window, 'ScanCamHost', { value: Object.freeze(host) });
      // The reader's own lines (« ScanCam … ») reach the app log; scanned codes never do.
      for (const level of ['log', 'info', 'warn', 'error']) {
        const original = console[level].bind(console);
        console[level] = (...args) => {
          if (typeof args[0] === 'string' && args[0].startsWith('ScanCam ')) {
            try { window.webkit.messageHandlers.\(logHandlerName).postMessage(args[0].slice(0, 300)); } catch (error) { /* Logging is optional. */ }
          }
          original(...args);
        };
      }
    })();
    """

    static func parse(_ text: String) -> HostRequest? {
        guard text.utf16.count <= maxMessageChars,
              let object = try? JSONSerialization.jsonObject(with: Data(text.utf8)),
              let json = object as? [String: Any],
              let type = json["type"] as? String else { return nil }
        if let version = json["v"] as? Int, version != 1 && version != 2 { return nil }
        if type == "request" || type == "cancel" {
            guard json["v"] as? Int == 2, let id = json["id"] as? String, NativeProtocol.validID(id) else { return nil }
            if type == "cancel" { return .cancel(id) }
            guard let action = json["action"] as? String else { return nil }
            return .native(NativeRequest(id: id, action: action, name: json["name"] as? String,
                mime: json["mime"] as? String, base64: json["base64"] as? String, text: json["text"] as? String))
        }
        switch type {
        case "hello":
            return .hello
        case "state":
            var state = HostState()
            state.camera = json["camera"] as? Bool ?? false
            state.light = json["light"] as? Bool ?? false
            if let colors = json["colors"] as? [String: Any], let page = colors["page"] as? String {
                state.page = parseCssColor(page)
            }
            return .state(state)
        case "copy":
            guard let value = json["text"] as? String, !value.isEmpty, value.utf16.count <= maxCopyChars else { return nil }
            return .copy(value)
        case "share-file", "save-file":
            guard json["mime"] as? String == "text/csv",
                  let csv = json["text"] as? String, csv.utf16.count <= maxExportChars else { return nil }
            let name = safeFileName(json["name"] as? String)
            return type == "save-file" ? .save(name: name, text: csv) : .share(name: name, text: csv)
        case "open-url":
            guard let url = safeExternalURL(json["url"] as? String) else { return nil }
            return .open(url)
        case "haptic":
            return .haptic(HapticKind(rawValue: json["kind"] as? String ?? "") ?? .newCode)
        case "open-settings":
            return .openSettings
        default:
            return nil
        }
    }

    /// A CSV name the share sheet and Files can use: letters, digits, spaces and « . _ - ».
    static func safeFileName(_ name: String?) -> String {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: " ._-"))
        var cleaned = String(String.UnicodeScalarView((name ?? "").unicodeScalars.filter { allowed.contains($0) }))
            .trimmingCharacters(in: .whitespaces)
        while cleaned.hasPrefix(".") { cleaned.removeFirst() }
        if cleaned.isEmpty { cleaned = "ScanCam" }
        if !cleaned.lowercased().hasSuffix(".csv") { cleaned += ".csv" }
        if cleaned.count > 120 { cleaned = String(cleaned.prefix(116)) + ".csv" }
        return cleaned
    }

    /// Only plain web links leave the app, without credentials.
    static func safeExternalURL(_ value: String?) -> URL? {
        guard let value, value.count <= 4096, let url = URL(string: value),
              let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https",
              let host = url.host, !host.isEmpty, host != appHost,
              url.user == nil, url.password == nil else { return nil }
        return url
    }

    static func parseCssColor(_ value: String) -> RGB? {
        let text = value.trimmingCharacters(in: .whitespaces).lowercased()
        if text.hasPrefix("#") {
            let hex = String(text.dropFirst())
            guard hex.count == 6, let number = Int(hex, radix: 16) else { return nil }
            return RGB(r: Double((number >> 16) & 0xFF) / 255, g: Double((number >> 8) & 0xFF) / 255, b: Double(number & 0xFF) / 255)
        }
        guard text.hasPrefix("rgb"), let open = text.firstIndex(of: "("), let close = text.lastIndex(of: ")"), open < close else { return nil }
        let parts = text[text.index(after: open)..<close]
            .split(whereSeparator: { $0 == "," || $0 == " " || $0 == "/" })
            .compactMap { Double($0) }
        guard parts.count >= 3, parts[0...2].allSatisfy({ (0...255).contains($0) }) else { return nil }
        return RGB(r: parts[0] / 255, g: parts[1] / 255, b: parts[2] / 255)
    }

    static func isAppOrigin(_ origin: WKSecurityOrigin) -> Bool {
        origin.protocol == "https" && origin.host == appHost && (origin.port == 0 || origin.port == 443)
    }

    static func isAppURL(_ url: URL) -> Bool {
        url.scheme == "https" && url.host == appHost && (url.port == nil || url.port == 443) &&
            url.user == nil && url.password == nil && (url.path.isEmpty || url.path == "/")
    }

    /// A message for the page, as the JSON text it parses.
    static func message(_ type: String, _ fields: [String: Any] = [:]) -> String? {
        var json = fields
        json["type"] = type
        json["v"] = protocolVersion
        guard JSONSerialization.isValidJSONObject(json),
              let data = try? JSONSerialization.data(withJSONObject: json) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// JavaScript handing one message to the page, as a string literal.
    static func deliveryScript(_ message: String) -> String? {
        guard let data = try? JSONSerialization.data(withJSONObject: [message]),
              var literal = String(data: data, encoding: .utf8), literal.count >= 2 else { return nil }
        literal.removeFirst()
        literal.removeLast()
        return "window.__scancamDeliver && window.__scancamDeliver(\(literal));"
    }
}
