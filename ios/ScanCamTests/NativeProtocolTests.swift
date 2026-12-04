import XCTest
@testable import ScanCam

final class NativeProtocolTests: XCTestCase {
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
