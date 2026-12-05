import Foundation
import StoreKit
import XCTest
@testable import ScanCam

final class NativePurchasesLifecycleTests: XCTestCase {
    /// Reproduces a catalogue request that ignores cancellation and returns after
    /// close. Its late nil must not publish unavailable or mutate the snapshot.
    @MainActor func testLateCatalogueCannotPublishAfterClose() async {
        guard NativeProtocol.storeEdition else {
            return XCTFail("This lifecycle test requires SCANCAM_STORE_EDITION=YES.")
        }
        let started = expectation(description: "The controlled catalogue request starts")
        let completed = expectation(description: "The late catalogue request returns")
        let catalogue = PendingCatalogue(started: started)
        var events: [String] = []
        let service = NativePurchases(legacy: false, productLoader: { await catalogue.load() }) {
            events.append($0["state"] as? String ?? "missing")
        }
        let operation = Task { @MainActor in
            await service.loadProducts()
            completed.fulfill()
        }
        defer { service.close(); catalogue.release(); operation.cancel() }
        await fulfillment(of: [started], timeout: 5)
        XCTAssertTrue(catalogue.waiting)
        let beforeClose = service.snapshot()
        service.close()
        catalogue.release()
        await fulfillment(of: [completed], timeout: 5)

        XCTAssertTrue(events.isEmpty, "A cancelled catalogue published to the closed service.")
        XCTAssertTrue(NSDictionary(dictionary: beforeClose).isEqual(to: service.snapshot()))
        XCTAssertEqual(catalogue.calls, 1)

        // A closed instance must not start another StoreKit operation, including
        // an explicit restoration, or change its retained entitlement snapshot.
        _ = await service.refresh(restore: true)
        await service.loadProducts()
        let (status, snapshot) = await service.purchase()
        XCTAssertEqual(status, "cancelled")
        XCTAssertTrue(NSDictionary(dictionary: beforeClose).isEqual(to: snapshot))
        XCTAssertEqual(catalogue.calls, 1)
        XCTAssertTrue(events.isEmpty)
    }

    @MainActor func testClosePreservesExistingLegacyEntitlement() async {
        var events = 0
        let service = NativePurchases(legacy: true, productLoader: {
            XCTFail("A closed service must not load its catalogue.")
            return nil
        }) { _ in events += 1 }
        service.close()
        service.close()
        let snapshot = await service.refresh(restore: true)
        XCTAssertEqual(snapshot["state"] as? String, "purchased")
        XCTAssertEqual(snapshot["owned"] as? Bool, true)
        XCTAssertEqual(snapshot["source"] as? String, "legacy")
        XCTAssertEqual(events, 0)
    }

    @MainActor private final class PendingCatalogue {
        private let started: XCTestExpectation
        private var continuation: CheckedContinuation<Product?, Never>?
        private(set) var calls = 0
        var waiting: Bool { continuation != nil }

        init(started: XCTestExpectation) { self.started = started }

        func load() async -> Product? {
            calls += 1
            return await withCheckedContinuation { pending in
                continuation = pending
                started.fulfill()
            }
        }

        func release() {
            let pending = continuation
            continuation = nil
            pending?.resume(returning: nil)
        }
    }
}
