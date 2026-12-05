import Foundation
import StoreKit
import StoreKitTest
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
        var services: [NativePurchases] = []
        defer {
            // Also runs when an assertion/operation throws. Do not leave an owned
            // local transaction for the later native screenshot test process.
            services.forEach { $0.close() }
            session.clearTransactions()
            session.resetToDefaultState()
            XCTAssertTrue(session.allTransactions().isEmpty, "Local StoreKit cleanup left transactions behind.")
        }
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true

        let first = NativePurchases(legacy: false) { _ in }
        services.append(first)
        XCTAssertTrue(first.configured)
        let initial = try await bounded("Read empty local catalogue and entitlements") {
            await first.refresh()
        }
        assertEntitlement(initial, state: "discovery", owned: false, source: "none")
        XCTAssertFalse((initial["price"] as? String ?? "").isEmpty, "Local product did not load.")
        XCTAssertTrue(session.allTransactions().isEmpty)

        // Call the production purchase method; SKTestSession only supplies the
        // local StoreKit environment, it does not inject a granted JS entitlement.
        let (status, purchased) = try await bounded("Purchase the local non-consumable") {
            await first.purchase()
        }
        XCTAssertEqual(status, "ok")
        assertEntitlement(purchased, state: "purchased", owned: true, source: "store")
        let transactions = session.allTransactions().filter { $0.productIdentifier == NativeProtocol.productID }
        XCTAssertEqual(transactions.count, 1, "Expected one local non-consumable purchase.")
        let transaction = try XCTUnwrap(transactions.first)
        XCTAssertEqual(transaction.state, .purchased)

        let verifiedProducts = try await bounded("Verify the local transaction environment") {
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
        let unfinished = try await bounded("Verify purchase completion") {
            var products: [String] = []
            for await result in StoreKit.Transaction.unfinished {
                if case .verified(let transaction) = result { products.append(transaction.productID) }
            }
            return products
        }
        XCTAssertTrue(unfinished.isEmpty, "NativePurchases must finish the successful transaction.")

        first.close()
        let revoked = expectation(description: "The new service receives the local refund")
        var receivedRevocation = false
        let restoredService = NativePurchases(legacy: false) { fields in
            if fields["state"] as? String == "revoked", fields["owned"] as? Bool == false,
               fields["source"] as? String == "none", !receivedRevocation {
                receivedRevocation = true
                revoked.fulfill()
            }
        }
        services.append(restoredService)
        assertEntitlement(restoredService.snapshot(), state: "discovery", owned: false, source: "none")
        let restored = try await bounded("Explicitly restore with a new NativePurchases instance") {
            await restoredService.refresh(restore: true)
        }
        assertEntitlement(restored, state: "purchased", owned: true, source: "store")
        XCTAssertEqual(session.allTransactions().map(\.identifier), [transaction.identifier],
                       "Restoration must recover the existing purchase without buying again.")

        try session.refundTransaction(identifier: transaction.identifier)
        await fulfillment(of: [revoked], timeout: 15)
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

    @MainActor private func assertEntitlement(_ value: [String: Any], state: String, owned: Bool,
                                              source: String, file: StaticString = #filePath,
                                              line: UInt = #line) {
        XCTAssertEqual(value["state"] as? String, state, file: file, line: line)
        XCTAssertEqual(value["owned"] as? Bool, owned, file: file, line: line)
        XCTAssertEqual(value["source"] as? String, source, file: file, line: line)
    }

    @MainActor private func bounded<Value>(_ label: String, timeout: TimeInterval = 20,
                                           operation: @escaping @MainActor () async -> Value) async throws -> Value {
        let completed = expectation(description: label)
        var value: Value?
        let task = Task { @MainActor in
            let result = await operation()
            guard !Task.isCancelled else { return }
            value = result
            completed.fulfill()
        }
        defer { task.cancel() }
        await fulfillment(of: [completed], timeout: timeout)
        return try XCTUnwrap(value, "Local StoreKit operation timed out: \(label)")
    }
}
