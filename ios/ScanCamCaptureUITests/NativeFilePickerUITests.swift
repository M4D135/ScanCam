import UIKit
import XCTest

/// A separate UI-test runner can inspect Files' remote accessibility tree.
/// It opens the unchanged app with the fictional inventory from the hosted
/// screenshot test. It never grants an entitlement or taps the Save action.
final class NativeFilePickerUITests: XCTestCase {
    @MainActor func testNativeExportSelectorIsReadyWithoutSaving() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["SCANCAM_NATIVE_FILE_PICKER"] == "1",
                          "Run after the eight app views through capture-native-screenshots.py")
        continueAfterFailure = false
        let output = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("scancam-native-file-picker", isDirectory: true)
        try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        guard !FileManager.default.fileExists(atPath: output.appendingPathComponent("done.json").path) else {
            throw HarnessError.failed("Use a disposable UI-test runner; previous evidence is preserved")
        }
        let app = XCUIApplication(bundleIdentifier: "fr.estrasse.scancam")
        let runID = UUID().uuidString.lowercased()
        let localName = UIDevice.current.userInterfaceIdiom == .pad ? "On My iPad" : "On My iPhone"
        var report: [String: Any] = [
            "format": "scancam-native-file-picker/v1", "platform": "ios",
            "driver": "XCUITest accessibility; simctl screenshot acknowledgement", "runID": runID,
            "appIdentifier": "fr.estrasse.scancam", "runnerIdentifier": Bundle.main.bundleIdentifier ?? "unknown",
            "fictionalData": true, "physicalCameraVerified": false, "storePurchaseVerified": false,
            "nativeFileSaveVerified": false, "status": "running"
        ]
        do {
            app.launch()
            let web = app.webViews.firstMatch
            try await until("Real app WebView", seconds: 30) { web.exists }
            let lists = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "Lists")).firstMatch
            let importImage = web.buttons["Open image"].firstMatch
            var readyObservations = 0
            // The real app disables image import until its decoder and boot
            // sequence are ready. A WebView or its initial navigation markup
            // alone can exist before preferences and controls have settled.
            try await until("Real reader ready before native UI navigation", seconds: 30) {
                guard self.visible(importImage, in: app), importImage.isEnabled,
                      self.visible(lists, in: app) else { readyObservations = 0; return false }
                readyObservations += 1
                return readyObservations >= 2
            }
            report["readerReadyBeforeNavigation"] = true
            try await tapWhenReady(lists, in: app, description: "Lists navigation")
            // The list card is an accessible Button, not a StaticText. Require
            // the actual destination view as well as the persisted fixture.
            let fixture = web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "DEMO • Fictional inventory")).firstMatch
            let files = web.buttons.matching(NSPredicate(format: "identifier == %@ OR label == %@", "inventoryFiles", "Files")).firstMatch
            try await until("Lists view with eight persisted fictional records", seconds: 30) {
                self.visible(files, in: app) && self.visible(fixture, in: app) && fixture.label.contains("8 codes")
            }
            report["persistedFictionalInventoryVisible"] = true
            report["persistedFictionalInventoryLabel"] = fixture.label
            try await tapWhenReady(files, in: app, description: "Files")
            let excel = web.buttons.matching(NSPredicate(format: "identifier == %@ OR label == %@", "exportXlsx", "Export Excel")).firstMatch
            try await tapWhenReady(excel, in: app, description: "Export Excel")

            // Select a real local destination through the Files UI. A location
            // visible in the root list alone is not proof of a current folder.
            var selection = ""
            try await until("Local Files destination", seconds: 30) {
                let cell = self.localCell(app, name: localName)
                if self.visible(cell, in: app) {
                    cell.tap()
                    selection = "tapped local location"
                    return true
                }
                if self.destinationEvidence(app, name: localName) != nil {
                    selection = "local destination already open"
                    return true
                }
                let label = app.staticTexts[localName].firstMatch
                if self.visible(label, in: app) {
                    label.tap()
                    selection = "tapped local location label"
                    return true
                }
                return false
            }

            // Require the semantic state and its visible frames to agree in
            // consecutive observations. No fixed delay substitutes for the
            // filename, current destination, or a usable Save action.
            var previous: String?
            var ready: [String: Any]?
            try await until("Filename, local destination and enabled/hittable Save", seconds: 30) {
                guard let proof = self.readiness(app, localName: localName) else {
                    previous = nil
                    return false
                }
                let signature = try self.signature(proof)
                if previous == signature { ready = proof; return true }
                previous = signature
                return false
            }
            var proof = try XCTUnwrap(ready)
            proof["destinationSelection"] = selection
            proof["consecutiveSemanticObservations"] = 2
            let identifier = "\(runID)-picker"
            let request: [String: Any] = ["id": identifier, "name": "en-native-file-picker", "proof": proof]
            try write(request, to: output.appendingPathComponent("request.json"))
            let acknowledgement = output.appendingPathComponent("ack-\(identifier).txt")
            try await until("OS screenshot acknowledgement", seconds: 45) {
                (try? String(contentsOf: acknowledgement, encoding: .utf8)) == identifier
            }
            guard let after = readiness(app, localName: localName),
                  try signature(after) == signature(try XCTUnwrap(ready)) else {
                throw HarnessError.failed("Files readiness changed while the OS screenshot was captured")
            }
            report["postCaptureReadinessVerified"] = true
            report["screenshot"] = request
            report["status"] = "passed"
            try write(report, to: output.appendingPathComponent("done.json"))
            // Save is deliberately left untouched. A visible selector and a
            // prepared temporary XLSX do not demonstrate a completed save.
        } catch {
            report["status"] = "failed"
            report["error"] = String(describing: error)
            try? write(report, to: output.appendingPathComponent("failed.json"))
            let hierarchy = app.debugDescription
            try? hierarchy.write(to: output.appendingPathComponent("accessibility.txt"), atomically: true, encoding: .utf8)
            let diagnostic = XCTAttachment(string: hierarchy)
            diagnostic.name = "Files accessibility on failure"
            diagnostic.lifetime = .keepAlways
            add(diagnostic)
            if app.state == .runningForeground {
                let screenshot = XCTAttachment(screenshot: app.screenshot())
                screenshot.name = "Files state on failure; not a validated capture"
                screenshot.lifetime = .keepAlways
                add(screenshot)
            }
            throw error
        }
    }

    @MainActor private func tapWhenReady(_ element: XCUIElement, in app: XCUIApplication, description: String) async throws {
        try await until(description, seconds: 30) { self.visible(element, in: app) && element.isEnabled }
        element.tap()
    }

    @MainActor private func visible(_ element: XCUIElement, in app: XCUIApplication) -> Bool {
        guard element.exists, element.isHittable else { return false }
        let frame = element.frame
        return !frame.isEmpty && !frame.isInfinite && app.frame.contains(frame)
    }

    @MainActor private func localCell(_ app: XCUIApplication, name: String) -> XCUIElement {
        app.cells.containing(.staticText, identifier: name).firstMatch
    }

    @MainActor private func destinationEvidence(_ app: XCUIApplication, name: String) -> String? {
        let cell = localCell(app, name: name)
        if visible(cell, in: app), cell.isSelected { return "selected local location cell" }
        let heading = app.navigationBars[name].firstMatch
        if visible(heading, in: app) { return "local folder navigation title" }
        let empty = app.staticTexts["\(name) is Empty"].firstMatch
        if visible(empty, in: app) { return "local empty-folder message" }
        return nil
    }

    @MainActor private func filenameElement(_ app: XCUIApplication) -> XCUIElement? {
        let prefix = "ScanCam-current-"
        for type in [XCUIElement.ElementType.textField, .staticText, .button] {
            for element in app.descendants(matching: type).allElementsBoundByIndex {
                let value = element.value as? String ?? ""
                if (element.label.contains(prefix) || value.contains(prefix)), visible(element, in: app) {
                    return element
                }
            }
        }
        return nil
    }

    @MainActor private func readiness(_ app: XCUIApplication, localName: String) -> [String: Any]? {
        let save = app.buttons["Save"].firstMatch
        guard visible(save, in: app), save.isEnabled,
              let filename = filenameElement(app), let destination = destinationEvidence(app, name: localName) else { return nil }
        return [
            "language": "en", "nativeDialog": "UIDocumentPickerViewController export selector",
            "selectorDriver": "XCUITest accessibility", "requestedFormat": "xlsx",
            "saveActionVisible": true, "saveActionEnabled": true, "saveActionHittable": true,
            "saveActionFrame": frameValues(save.frame), "filenameVisible": true,
            "filenameLabel": filename.label, "filenameValue": filename.value as? String ?? "",
            "filenameFrame": frameValues(filename.frame), "localDestination": localName,
            "destinationEvidence": destination, "saveVerified": false
        ]
    }

    private func frameValues(_ frame: CGRect) -> [Double] {
        [Double(frame.origin.x), Double(frame.origin.y), Double(frame.width), Double(frame.height)]
    }

    private func signature(_ value: [String: Any]) throws -> String {
        String(data: try JSONSerialization.data(withJSONObject: value, options: [.sortedKeys]), encoding: .utf8)!
    }

    @MainActor private func until(_ description: String, seconds: TimeInterval, condition: () throws -> Bool) async throws {
        let deadline = ProcessInfo.processInfo.systemUptime + seconds
        while ProcessInfo.processInfo.systemUptime < deadline {
            if try condition() { return }
            try await Task.sleep(nanoseconds: 200_000_000)
        }
        throw HarnessError.failed("Timed out: \(description)")
    }

    private func write(_ value: [String: Any], to url: URL) throws {
        try JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .sortedKeys]).write(to: url, options: .atomic)
    }
    private enum HarnessError: Error { case failed(String) }
}
