import Foundation
import StoreKit
import StoreKitTest
import UIKit
import XCTest
@testable import ScanCam

/// Local Xcode StoreKit transactions only: no App Store account, sandbox, or payment.
/// The fixture's price is fictional and is not evidence of a configured store price.
/// Run StoreKitTest serially: SKTestSession controls a shared test environment.
final class StoreKitIntegrationTests: XCTestCase {
    @MainActor func testLocalNonConsumablePurchaseRestorationAndRefund() async throws {
        guard NativeProtocol.storeEdition else {
            return XCTFail("This integration test requires SCANCAM_STORE_EDITION=YES.")
        }
        XCTAssertEqual(NativeProtocol.productID, "fr.estrasse.scancam.unlock")
        let bundle = Bundle(for: StoreKitIntegrationTests.self)
        let fixture = try XCTUnwrap(bundle.url(forResource: "ScanCamLocal", withExtension: "storekit",
                                                subdirectory: "Fixtures"))
        let session = try SKTestSession(contentsOf: fixture)
        let trace = LocalStoreKitTrace()
        var services: [NativePurchases] = []
        defer {
            // Also runs when an assertion/operation throws. Do not leave an owned
            // local transaction for the later native screenshot test process.
            services.forEach { $0.close() }
            session.clearTransactions()
            session.resetToDefaultState()
            trace.capture("cleanup", session: session)
            let attachment = trace.attachment()
            add(attachment)
            XCTAssertTrue(session.allTransactions().isEmpty, "Local StoreKit cleanup left transactions behind.")
        }
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        trace.capture("local session configured", session: session)

        let first = NativePurchases(legacy: false, productLoader: {
            await Self.readLocalProduct(trace: trace, service: "first")
        }) { fields in
            trace.record("first service entitlement", fields: fields)
        }
        services.append(first)
        XCTAssertTrue(first.configured)
        let initial = try await bounded("Read empty local catalogue and entitlements", trace: trace, session: session) {
            await first.refresh()
        }
        assertEntitlement(initial, state: "discovery", owned: false, source: "none")
        XCTAssertFalse((initial["price"] as? String ?? "").isEmpty, "Local product did not load.")
        XCTAssertTrue(session.allTransactions().isEmpty)

        // Call the production purchase method; SKTestSession only supplies the
        // local StoreKit environment, it does not inject a granted JS entitlement.
        trace.capture("before native purchase", session: session, fields: first.snapshot())
        let (status, purchased) = try await bounded("Purchase the local non-consumable", trace: trace, session: session,
                                                    state: { first.snapshot() }) {
            await first.purchase()
        }
        XCTAssertEqual(status, "ok")
        assertEntitlement(purchased, state: "purchased", owned: true, source: "store")
        let transactions = session.allTransactions().filter { $0.productIdentifier == NativeProtocol.productID }
        XCTAssertEqual(transactions.count, 1, "Expected one local non-consumable purchase.")
        let transaction = try XCTUnwrap(transactions.first)
        XCTAssertEqual(transaction.state, .purchased)

        let verifiedProducts = try await bounded("Verify the local transaction environment", trace: trace, session: session) {
            var products: [String] = []
            for await result in StoreKit.Transaction.currentEntitlements {
                switch result {
                case .verified(let transaction):
                    if #available(iOS 16.0, *) {
                        XCTAssertEqual(transaction.environment, .xcode,
                                       "This test must never exercise a sandbox or production transaction.")
                    }
                    XCTAssertEqual(transaction.productType, .nonConsumable)
                    XCTAssertNil(transaction.revocationDate)
                    products.append(transaction.productID)
                case .unverified:
                    XCTFail("The local StoreKit transaction was not verified.")
                }
            }
            return products
        }
        XCTAssertEqual(verifiedProducts, [NativeProtocol.productID])
        let unfinished = try await bounded("Verify purchase completion", trace: trace, session: session) {
            var products: [String] = []
            for await result in StoreKit.Transaction.unfinished {
                if case .verified(let transaction) = result { products.append(transaction.productID) }
            }
            return products
        }
        XCTAssertTrue(unfinished.isEmpty, "NativePurchases must finish the successful transaction.")

        first.close()
        assertEntitlement(first.snapshot(), state: "purchased", owned: true, source: "store")
        var revoked: XCTestExpectation?
        var receivedRevocation = false
        let restoredService = NativePurchases(legacy: false, productLoader: {
            await Self.readLocalProduct(trace: trace, service: "restored")
        }) { fields in
            trace.record("restored service entitlement", fields: fields)
            if fields["state"] as? String == "revoked", fields["owned"] as? Bool == false,
               fields["source"] as? String == "none", !receivedRevocation {
                receivedRevocation = true
                revoked?.fulfill()
            }
        }
        services.append(restoredService)
        assertEntitlement(restoredService.snapshot(), state: "discovery", owned: false, source: "none")
        let restored = try await bounded("Explicitly restore with a new NativePurchases instance", trace: trace, session: session,
                                         state: { restoredService.snapshot() }) {
            await restoredService.refresh(restore: true)
        }
        assertEntitlement(restored, state: "purchased", owned: true, source: "store")
        XCTAssertEqual(session.allTransactions().map(\.identifier), [transaction.identifier],
                       "Restoration must recover the existing purchase without buying again.")

        let refundReceived = expectation(description: "The new service receives the local refund")
        revoked = refundReceived
        try session.refundTransaction(identifier: transaction.identifier)
        await fulfillment(of: [refundReceived], timeout: 15)
        trace.capture(receivedRevocation ? "refund received" : "refund callback timeout",
                      session: session, fields: restoredService.snapshot())
        XCTAssertTrue(receivedRevocation)
        assertEntitlement(restoredService.snapshot(), state: "revoked", owned: false, source: "none")
        XCTAssertNotNil(session.allTransactions().first { $0.identifier == transaction.identifier }?.cancelDate)

        let evidence = XCTAttachment(string: """
        Environment: StoreKit Testing in Xcode, local simulation.
        Fixture: ScanCamLocal.storekit; fictional price; no real charge or store configuration.
        Product: \(NativeProtocol.productID), non-consumable.
        Verified: native purchase, finished transaction, restoration in a fresh service,
        no duplicate purchase, and entitlement revocation from the local refund.
        Not qualified: App Store sandbox, production, payments, or cross-device restoration.
        """)
        evidence.name = "Local StoreKit qualification scope"
        evidence.lifetime = .keepAlways
        add(evidence)
    }

    /// Calls the real StoreKit catalogue API. These boundaries distinguish a
    /// catalogue wait from sync/entitlement work without replacing restoration.
    @MainActor private static func readLocalProduct(trace: LocalStoreKitTrace, service: String) async -> Product? {
        trace.record("\(service) catalogue: start")
        do {
            let products = try await Product.products(for: [NativeProtocol.productID])
            let product = products.first { $0.type == .nonConsumable }
            trace.record("\(service) catalogue: complete", fields: ["found": product != nil, "cancelled": Task.isCancelled])
            return product
        } catch {
            let error = error as NSError
            trace.record("\(service) catalogue: failed", fields: ["errorDomain": error.domain,
                         "errorCode": error.code, "cancelled": Task.isCancelled])
            return nil
        }
    }

    @MainActor private func assertEntitlement(_ value: [String: Any], state: String, owned: Bool,
                                              source: String, file: StaticString = #filePath,
                                              line: UInt = #line) {
        XCTAssertEqual(value["state"] as? String, state, file: file, line: line)
        XCTAssertEqual(value["owned"] as? Bool, owned, file: file, line: line)
        XCTAssertEqual(value["source"] as? String, source, file: file, line: line)
    }

    @MainActor private func bounded<Value>(_ label: String, timeout: TimeInterval = 20,
                                           trace: LocalStoreKitTrace, session: SKTestSession,
                                           state: @escaping @MainActor () -> [String: Any] = { [:] },
                                           operation: @escaping @MainActor () async -> Value) async throws -> Value {
        let completed = expectation(description: label)
        trace.record("start: \(label)")
        var value: Value?
        let task = Task { @MainActor in
            let result = await operation()
            guard !Task.isCancelled else { return }
            value = result
            trace.record("complete: \(label)")
            completed.fulfill()
        }
        defer { task.cancel() }
        await fulfillment(of: [completed], timeout: timeout)
        if value == nil { trace.capture("timeout: \(label)", session: session, fields: state()) }
        return try XCTUnwrap(value, "Local StoreKit operation timed out: \(label)")
    }

    /// Records actual host/StoreKit state without changing the app or accepting
    /// a payment dialog. Native callbacks locate refresh, purchase, and finish.
    @MainActor private final class LocalStoreKitTrace {
        private let started = Date()
        private var events: [[String: Any]] = []

        func record(_ stage: String, fields: [String: Any] = [:]) {
            let entry: [String: Any] = ["stage": stage, "elapsedSeconds": Date().timeIntervalSince(started),
                                        "entitlement": fields]
            events.append(entry)
            if let data = try? JSONSerialization.data(withJSONObject: entry, options: [.sortedKeys]),
               let text = String(data: data, encoding: .utf8) { print("SCANCAM_LOCAL_STOREKIT \(text)") }
        }

        func capture(_ stage: String, session: SKTestSession, fields: [String: Any] = [:]) {
            let scenes = UIApplication.shared.connectedScenes.compactMap { scene -> [String: Any]? in
                guard let windowScene = scene as? UIWindowScene else { return nil }
                return ["activationState": windowScene.activationState.rawValue,
                        "foregroundActive": windowScene.activationState == .foregroundActive,
                        "windows": windowScene.windows.map { window -> [String: Any] in
                            ["key": window.isKeyWindow, "hidden": window.isHidden,
                             "rootController": window.rootViewController.map { String(describing: type(of: $0)) } ?? "none",
                             "presentedController": window.rootViewController?.presentedViewController.map {
                                 String(describing: type(of: $0))
                             } ?? "none"]
                        }]
            }
            let transactions = session.allTransactions().map { transaction -> [String: Any] in
                ["id": transaction.identifier, "product": transaction.productIdentifier,
                 "state": transaction.state.rawValue, "hasPurchaseIssue": transaction.hasPurchaseIssue,
                 "pendingAskToBuyConfirmation": transaction.pendingAskToBuyConfirmation,
                 "refunded": transaction.cancelDate != nil]
            }
            let details: [String: Any] = ["nativeSnapshot": fields,
                "applicationState": UIApplication.shared.applicationState.rawValue,
                "applicationActive": UIApplication.shared.applicationState == .active,
                "scenes": scenes, "transactions": transactions,
                "disableDialogs": session.disableDialogs, "askToBuyEnabled": session.askToBuyEnabled,
                "interruptedPurchasesEnabled": session.interruptedPurchasesEnabled]
            record(stage, fields: details)
        }

        func attachment() -> XCTAttachment {
            let value: [String: Any] = ["environment": "Xcode local StoreKitTest; fictional price; no payment", "events": events]
            let data = (try? JSONSerialization.data(withJSONObject: value, options: [.prettyPrinted, .sortedKeys])) ?? Data()
            let result = XCTAttachment(data: data, uniformTypeIdentifier: "public.json")
            result.name = "Local StoreKit transitions and host state"
            result.lifetime = .keepAlways
            return result
        }
    }
}
