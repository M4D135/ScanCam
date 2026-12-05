import XCTest
import UIKit
@testable import ScanCam

final class NativeProtocolTests: XCTestCase {
    @MainActor func testVisionRecognizesASyntheticPrintedLabelThroughTheBridge() throws {
        // A simulator test of the actual local Vision path, not physical-camera qualification.
        // The fixture is defined in pixels, independent of the simulator's Retina scale.
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let renderer = UIGraphicsImageRenderer(size: CGSize(width: 1000, height: 240), format: format)
        let picture = renderer.image { context in
            UIColor.white.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 1000, height: 240))
            ("SCANCAM 123456" as NSString).draw(at: CGPoint(x: 50, y: 70), withAttributes: [
                .font: UIFont.monospacedSystemFont(ofSize: 64, weight: .medium), .foregroundColor: UIColor.black
            ])
        }
        let image = try XCTUnwrap(picture.cgImage)
        XCTAssertEqual(image.width, 1000)
        XCTAssertEqual(image.height, 240)
        let bytes = try XCTUnwrap(picture.pngData())
        let delivered = expectation(description: "Local OCR bridge reply")
        var response: [String: Any]?
        let owner = UIViewController()
        let services = NativeServices(owner: owner, legacy: false) { message in
            if message["id"] as? String == "ocr-fixture" {
                response = message
                delivered.fulfill()
            }
        }
        let started = ProcessInfo.processInfo.systemUptime
        services.request(NativeRequest(id: "ocr-fixture", action: "ocr", name: nil,
            mime: "image/png", base64: bytes.base64EncodedString(), text: nil))
        wait(for: [delivered], timeout: 20)
        let diagnostics: [String: Any] = [
            "fixture": "synthetic SCANCAM 123456; no physical camera",
            "widthPixels": image.width, "heightPixels": image.height, "rendererScale": picture.scale,
            "pngBytes": bytes.count, "elapsedSeconds": ProcessInfo.processInfo.systemUptime - started,
            "nativeOCRTimeoutSeconds": 15, "nativeResponse": response ?? [:]
        ]
        let diagnosticJSON = String(data: try JSONSerialization.data(withJSONObject: diagnostics, options: [.sortedKeys]), encoding: .utf8)!
        let attachment = XCTAttachment(string: diagnosticJSON)
        attachment.name = "Vision synthetic fixture and native response"
        attachment.lifetime = .keepAlways
        add(attachment)
        print("SCANCAM_VISION_FIXTURE \(diagnosticJSON)")
        services.close()
        XCTAssertEqual(response?["status"] as? String, "ok", diagnosticJSON)
        XCTAssertTrue((response?["text"] as? String ?? "").uppercased().contains("SCANCAM"), diagnosticJSON)
        XCTAssertEqual(response?["v"] as? Int, 2)
    }

    func testVersionedRequestsHaveStrictIdentityAndNoPurchaseGrantInput() {
        let request = HostProtocol.parse(#"{"v":2,"type":"request","id":"sc-1234:1","action":"purchase","owned":true}"#)
        guard case .native(let parsed)? = request else { return XCTFail("v2 request missing") }
        XCTAssertEqual(parsed.id, "sc-1234:1")
        XCTAssertEqual(parsed.action, "purchase")
        XCTAssertNil(HostProtocol.parse(#"{"v":1,"type":"request","id":"id","action":"purchase"}"#))
        XCTAssertNil(HostProtocol.parse(#"{"v":3,"type":"request","id":"id","action":"purchase"}"#))
        XCTAssertEqual(HostProtocol.parse(#"{"v":2,"type":"cancel","id":"id"}"#), .cancel("id"))
        for id in ["", "../id", "a b", "a\n", "é", String(repeating: "a", count: 65)] {
            XCTAssertFalse(NativeProtocol.validID(id))
        }
    }

    func testBinaryExportsAreBoundedAndFilenamesCannotBecomePaths() {
        XCTAssertEqual(NativeProtocol.bytes("AAH/", limit: 3), Data([0, 1, 255]))
        XCTAssertNil(NativeProtocol.bytes("!!!!", limit: 4))
        XCTAssertNil(NativeProtocol.bytes(Data(repeating: 0, count: 5).base64EncodedString(), limit: 4))
        XCTAssertEqual(NativeProtocol.fileName("../../", mime: NativeProtocol.xlsx), "ScanCam.xlsx")
        XCTAssertFalse(NativeProtocol.fileName("../export.xlsx", mime: NativeProtocol.xlsx)!.contains("/"))
        XCTAssertNil(NativeProtocol.fileName("code.html", mime: "text/html"))
    }

    func testNavigationKeepsExactLocalOrigin() {
        XCTAssertTrue(HostProtocol.isAppURL(URL(string: "https://app.scancam.invalid/#scanner")!))
        for text in ["http://app.scancam.invalid/", "https://app.scancam.invalid:8443/", "https://user@app.scancam.invalid/", "https://app.scancam.invalid/remote.html"] {
            XCTAssertFalse(HostProtocol.isAppURL(URL(string: text)!), text)
        }
        XCTAssertTrue(HostProtocol.bootstrapScript.contains("protocolVersion: 2"))
    }
}
