import XCTest
@testable import ScanCam

final class HostProtocolTests: XCTestCase {
    func testParsesTheRequestsOfThePage() {
        XCTAssertEqual(HostProtocol.parse(#"{"type":"hello","app":"ScanCam","v":1}"#), .hello)
        XCTAssertEqual(HostProtocol.parse(#"{"type":"copy","text":"ABC","v":1}"#), .copy("ABC"))
        XCTAssertNil(HostProtocol.parse(#"{"type":"copy","text":"","v":1}"#))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"haptic","kind":"repeat","v":1}"#), .haptic(.repeatedCode))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"haptic","kind":"miss","v":1}"#), .haptic(.miss))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"haptic","v":1}"#), .haptic(.newCode))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"haptic","kind":"autre","v":1}"#), .haptic(.newCode))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"open-settings","v":1}"#), .openSettings)
        XCTAssertNil(HostProtocol.parse("pas du JSON"))
        XCTAssertNil(HostProtocol.parse(#"["hello"]"#))
        XCTAssertNil(HostProtocol.parse(#"{"type":"inconnu"}"#))
        XCTAssertNil(HostProtocol.parse(#"{"v":1}"#))
    }

    func testCsvFilesKeepASafeName() {
        XCTAssertEqual(HostProtocol.parse(#"{"type":"save-file","name":"ScanCam-Liste-1-2026-12-03.csv","mime":"text/csv","text":"x;y","v":1}"#),
                       .save(name: "ScanCam-Liste-1-2026-12-03.csv", text: "x;y"))
        XCTAssertEqual(HostProtocol.parse(#"{"type":"share-file","name":"../a b.csv","mime":"text/csv","text":"x","v":1}"#),
                       .share(name: "a b.csv", text: "x"))
        XCTAssertNil(HostProtocol.parse(#"{"type":"save-file","name":"a.csv","mime":"text/html","text":"x"}"#))
        XCTAssertEqual(HostProtocol.safeFileName(nil), "ScanCam.csv")
        XCTAssertEqual(HostProtocol.safeFileName("rapport"), "rapport.csv")
        XCTAssertEqual(HostProtocol.safeFileName("/etc/passwd"), "etcpasswd.csv")
        XCTAssertEqual(HostProtocol.safeFileName("Réception fournisseur.csv"), "Réception fournisseur.csv")
        XCTAssertLessThanOrEqual(HostProtocol.safeFileName(String(repeating: "a", count: 400)).count, 120)
    }

    func testOnlyPlainWebLinksLeaveTheApp() {
        XCTAssertEqual(HostProtocol.parse(#"{"type":"open-url","url":"https://example.org/fiche"}"#), .open(URL(string: "https://example.org/fiche")!))
        for bad in ["javascript:alert(1)", "file:///etc/hosts", "https://user:pw@example.org/", "https://app.scancam.invalid/", "", "tel:0102030405"] {
            XCTAssertNil(HostProtocol.safeExternalURL(bad), bad)
        }
    }

    func testStateAndColours() {
        guard case .state(let state)? = HostProtocol.parse(#"{"type":"state","camera":true,"light":false,"keys":[],"colors":{"page":"rgb(13, 18, 30)","top":"rgb(1, 2, 3)"}}"#) else {
            return XCTFail("état non reconnu")
        }
        XCTAssertTrue(state.camera)
        XCTAssertFalse(state.light)
        XCTAssertEqual(state.page, RGB(r: 13 / 255, g: 18 / 255, b: 30 / 255))
        XCTAssertEqual(HostProtocol.parseCssColor("#FFFFFF"), RGB(r: 1, g: 1, b: 1))
        XCTAssertEqual(HostProtocol.parseCssColor("rgba(0, 0, 0, 0.5)"), RGB(r: 0, g: 0, b: 0))
        XCTAssertNil(HostProtocol.parseCssColor("rgb(300, 0, 0)"))
        XCTAssertNil(HostProtocol.parseCssColor("blue"))
        XCTAssertNil(HostProtocol.parseCssColor("#12345"))
    }

    func testMessagesReachThePageAsTheSameJsonText() throws {
        let message = try XCTUnwrap(HostProtocol.message("save-result", ["status": "saved", "name": "a\"b</script>\u{2028}"]))
        let script = try XCTUnwrap(HostProtocol.deliveryScript(message))
        XCTAssertTrue(script.hasPrefix("window.__scancamDeliver && window.__scancamDeliver(\""))
        XCTAssertTrue(script.hasSuffix("\");"))
        let open = try XCTUnwrap(script.firstIndex(of: "("))
        let literal = String(script[script.index(after: open)..<script.index(script.endIndex, offsetBy: -2)])
        let decoded = try XCTUnwrap(JSONSerialization.jsonObject(with: Data("[\(literal)]".utf8)) as? [String])
        XCTAssertEqual(decoded.first, message)
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(message.utf8)) as? [String: Any])
        XCTAssertEqual(json["type"] as? String, "save-result")
        XCTAssertEqual(json["v"] as? Int, 1)
    }

    func testTheBridgeLooksLikeAndroidsForThePage() {
        let script = HostProtocol.bootstrapScript
        XCTAssertTrue(script.contains("platform: 'ios'"))
        XCTAssertTrue(script.contains("window.webkit.messageHandlers.scancam.postMessage"))
        XCTAssertTrue(script.contains("Object.defineProperty(window, 'ScanCamHost'"))
    }
}
