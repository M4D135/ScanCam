import CryptoKit
import UIKit
import WebKit
import XCTest
@testable import ScanCam

/// Hosted tests of the real app. The external test driver takes OS screenshots
/// with simctl while this test holds each UI state until it is acknowledged.
/// No screenshot helper, fake entitlement or fixture is shipped in ScanCam.app.
final class NativeScreenshotTests: XCTestCase {
    @MainActor func testNativeScreenshotsFRAndEN() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["SCANCAM_NATIVE_SCREENSHOTS"] == "1",
                          "Opt in through ios/scripts/capture-native-screenshots.py on a disposable simulator")
        let output = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("scancam-native-screenshots", isDirectory: true)
        try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        guard !FileManager.default.fileExists(atPath: output.appendingPathComponent("done.json").path) else {
            throw HarnessError.failed("Use a fresh disposable installation; previous evidence is preserved")
        }
        let runID = UUID().uuidString.lowercased()
        var report: [String: Any] = [
            "format": "scancam-native-screenshots/v1", "platform": "ios",
            "environment": "iOS simulator; real app and WKWebView", "runID": runID,
            "appIdentifier": Bundle.main.bundleIdentifier ?? "unknown",
            "version": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") ?? "unknown",
            "build": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") ?? "unknown",
            "sdk": Bundle.main.object(forInfoDictionaryKey: "DTSDKName") ?? "unknown",
            "systemVersion": UIDevice.current.systemVersion,
            "model": ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] ?? UIDevice.current.model,
            "fictionalData": true, "physicalCameraVerified": false, "storePurchaseVerified": false,
            "nativeFileSaveVerified": false, "status": "running"
        ]
        var captures: [[String: Any]] = []
        do {
            let html = try XCTUnwrap(Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web"))
            report["htmlSha256"] = SHA256.hash(data: try Data(contentsOf: html)).map { String(format: "%02x", $0) }.joined()
            var browser: WKWebView?
            try await until("Actual app WebView", seconds: 30) {
                browser = self.windows().compactMap { self.findWebView($0) }.first
                return browser != nil
            }
            let web = try XCTUnwrap(browser)
            try await until("Actual native app ready", seconds: 30) {
                try await web.evaluateJavaScript("Boolean(window.ScanCamHost?.protocolVersion === 2 && document.getElementById('engineStatus')?.dataset.state === 'success')") as? Bool == true
            }
            let bundle = Bundle(for: Self.self)
            let helperURL = try XCTUnwrap(bundle.url(forResource: "native-screenshots", withExtension: "js", subdirectory: "Fixtures"))
            let qrURL = try XCTUnwrap(bundle.url(forResource: "qr-demo", withExtension: "png", subdirectory: "Fixtures"))
            let qr = try Data(contentsOf: qrURL)
            report["fixtureSha256"] = SHA256.hash(data: qr).map { String(format: "%02x", $0) }.joined()
            _ = try await web.evaluateJavaScript(String(contentsOf: helperURL, encoding: .utf8))
            report["seed"] = try await action(web, name: "seed", value: qr.base64EncodedString())
            for language in ["fr", "en"] {
                _ = try await action(web, name: "language", value: language)
                for screen in ["scanner", "inventory", "equipment", "files"] {
                    let proof = try await action(web, name: "view", value: screen)
                    XCTAssertEqual(proof["itemCount"] as? Int, 8)
                    XCTAssertEqual(proof["language"] as? String, language)
                    self.windows().forEach { $0.endEditing(true) }
                    try await Task.sleep(nanoseconds: 350_000_000)
                    let renderedProof = try await action(web, name: "proof", value: "")
                    let capture = try await checkpoint(output, id: "\(runID)-\(captures.count)",
                        name: "\(language)-\(screen)", proof: renderedProof)
                    captures.append(capture)
                }
            }
            _ = try await action(web, name: "export", value: "")
            var exportSelector: UIDocumentPickerViewController?
            try await until("Actual native export selector", seconds: 15) {
                exportSelector = self.windows().compactMap { self.documentPicker($0.rootViewController) }.first
                guard let selector = exportSelector else { return false }
                return selector.viewIfLoaded?.window != nil && !selector.isBeingPresented && selector.transitionCoordinator == nil
            }
            // Files runs in a remote view service. Controller existence can
            // precede the end of its presentation and the filename footer.
            // Preserve the actual UI; allow its initial loading to settle.
            try await Task.sleep(nanoseconds: 2_000_000_000)
            let selector = try XCTUnwrap(exportSelector)
            guard selector.viewIfLoaded?.window != nil, !selector.isBeingPresented, selector.transitionCoordinator == nil else {
                throw HarnessError.failed("Native export selector presentation did not remain settled")
            }
            captures.append(try await checkpoint(output, id: "\(runID)-\(captures.count)",
                name: "en-native-file-picker", proof: ["language": "en", "nativeDialog": "UIDocumentPickerViewController export selector",
                    "presentationCompleted": true, "settleMilliseconds": 2000, "saveVerified": false]))
            // The final selector is left visible until the test host exits. Its
            // presentation proves no save, user cancellation or Store purchase.
            report["screenshots"] = captures
            report["status"] = "passed"
            try write(report, to: output.appendingPathComponent("done.json"))
        } catch {
            report["screenshots"] = captures
            report["status"] = "failed"
            report["error"] = String(describing: error)
            try? write(report, to: output.appendingPathComponent("failed.json"))
            throw error
        }
    }

    @MainActor private func action(_ web: WKWebView, name: String, value: String) async throws -> [String: Any] {
        _ = try await web.evaluateJavaScript("window.__scancamNativeScreenshots.run(\(quote(name)), \(quote(value)))")
        try await until("Screenshot action \(name)", seconds: 90) {
            let value = try await web.evaluateJavaScript("window.__scancamNativeScreenshots.status") as? String
            return value == "done" || value == "failed"
        }
        let encoded = try await web.evaluateJavaScript("JSON.stringify(window.__scancamNativeScreenshots)") as? String
        let data = try XCTUnwrap(encoded?.data(using: .utf8))
        let state = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        guard state["status"] as? String == "done", let result = state["result"] as? [String: Any] else {
            throw HarnessError.failed("\(name): \(state["error"] ?? "Unknown JavaScript failure")")
        }
        return result
    }

    @MainActor private func checkpoint(_ output: URL, id: String, name: String, proof: [String: Any]) async throws -> [String: Any] {
        let request: [String: Any] = ["id": id, "name": name, "proof": proof]
        try write(request, to: output.appendingPathComponent("request.json"))
        let acknowledgement = output.appendingPathComponent("ack-\(id).txt")
        try await until("OS screenshot acknowledgement for \(name)", seconds: 45) {
            (try? String(contentsOf: acknowledgement, encoding: .utf8)) == id
        }
        return request
    }

    @MainActor private func until(_ description: String, seconds: TimeInterval, condition: () async throws -> Bool) async throws {
        let deadline = Date().addingTimeInterval(seconds)
        while Date() < deadline {
            if try await condition() { return }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        throw HarnessError.failed("Timed out: \(description)")
    }

    @MainActor private func windows() -> [UIWindow] {
        UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    }
    @MainActor private func findWebView(_ view: UIView) -> WKWebView? {
        if let web = view as? WKWebView { return web }
        return view.subviews.lazy.compactMap { self.findWebView($0) }.first
    }
    @MainActor private func documentPicker(_ controller: UIViewController?) -> UIDocumentPickerViewController? {
        guard let controller else { return nil }
        if let picker = controller as? UIDocumentPickerViewController { return picker }
        if let picker = documentPicker(controller.presentedViewController) { return picker }
        for child in controller.children {
            if let picker = documentPicker(child) { return picker }
        }
        return nil
    }
    private func quote(_ value: String) -> String {
        let data = try! JSONSerialization.data(withJSONObject: [value])
        return String(data: data, encoding: .utf8)!.dropFirst().dropLast().description
    }
    private func write(_ value: [String: Any], to url: URL) throws {
        try JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .sortedKeys]).write(to: url, options: .atomic)
    }
    private enum HarnessError: Error { case failed(String) }
}
