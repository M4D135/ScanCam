import Foundation
import StoreKit

/// StoreKit verifies signed transactions and supplies its local entitlement cache offline.
/// A separate legacy grant preserves existing installations; it is never called a Store receipt.
@MainActor final class NativePurchases {
    private let legacy: Bool
    private let changed: ([String: Any]) -> Void
    private var owned = false
    private var state: String
    private var price: String?
    private var product: Product?
    private var generation = 0
    private var observer: Task<Void, Never>?
    var configured: Bool { NativeProtocol.storeEdition && !NativeProtocol.productID.isEmpty }

    init(legacy: Bool, changed: @escaping ([String: Any]) -> Void) {
        self.legacy = legacy
        self.changed = changed
        self.state = legacy ? "purchased" : "discovery"
        if NativeProtocol.storeEdition {
            observer = Task { [weak self] in
                for await result in Transaction.updates {
                    guard let self, !Task.isCancelled else { break }
                    await self.receive(result)
                }
            }
        }
    }

    deinit { observer?.cancel() }

    func snapshot() -> [String: Any] {
        var result: [String: Any] = ["state": state, "owned": owned || legacy,
                                    "source": owned ? "store" : legacy ? "legacy" : "none"]
        if let price { result["price"] = price }
        return result
    }

    private func publish(_ state: String) {
        self.state = state
        changed(snapshot())
    }

    private func receive(_ result: VerificationResult<Transaction>) async {
        switch result {
        case .verified(let transaction):
            guard transaction.productID == NativeProtocol.productID, transaction.productType == .nonConsumable else { return }
            generation += 1
            owned = transaction.revocationDate == nil
            publish(owned || legacy ? "purchased" : "revoked")
            await transaction.finish()
        case .unverified:
            // Preserve a previously confirmed right, without granting an unverified one.
            publish("unavailable")
        }
    }

    func refresh(restore: Bool = false) async -> [String: Any] {
        guard configured else { return snapshot() }
        if restore {
            // Only called by the explicit Restore button; never silently prompts for Store login.
            do { try await AppStore.sync() }
            catch { publish("unavailable"); return snapshot() }
        }
        let startedGeneration = generation
        var confirmed = false
        var unverified = false
        for await result in Transaction.currentEntitlements {
            switch result {
            case .verified(let transaction):
                if transaction.productID == NativeProtocol.productID && transaction.productType == .nonConsumable && transaction.revocationDate == nil {
                    confirmed = true
                }
            case .unverified(let transaction, _):
                if transaction.productID == NativeProtocol.productID { unverified = true }
            }
        }
        if unverified && !confirmed {
            publish("unavailable")
        } else if startedGeneration == generation || confirmed {
            let wasOwned = owned
            owned = confirmed
            publish(owned || legacy ? "purchased" : wasOwned ? "revoked" : "discovery")
        }
        do {
            product = try await Product.products(for: [NativeProtocol.productID]).first { $0.type == .nonConsumable }
            price = product?.displayPrice
            if product == nil && !owned && !legacy { publish("unavailable") }
        } catch {
            // Network/catalogue failures do not remove the StoreKit-confirmed right.
            product = nil
            price = nil
            publish("unavailable")
        }
        return snapshot()
    }

    func purchase() async -> (String, [String: Any]) {
        guard configured else { publish("unavailable"); return ("unavailable", snapshot()) }
        if owned || legacy { return ("ok", snapshot()) }
        _ = await refresh()
        guard !Task.isCancelled else { return ("cancelled", snapshot()) }
        if owned || legacy { return ("ok", snapshot()) }
        guard let product else { publish("unavailable"); return ("unavailable", snapshot()) }
        publish("purchasing")
        do {
            switch try await product.purchase() {
            case .success(let result):
                switch result {
                case .verified(let transaction):
                    guard transaction.productID == NativeProtocol.productID, transaction.productType == .nonConsumable,
                          transaction.revocationDate == nil else {
                        publish("unavailable"); return ("failed", snapshot())
                    }
                    generation += 1
                    owned = true
                    publish("purchased")
                    await transaction.finish()
                    return ("ok", snapshot())
                case .unverified:
                    publish("unavailable"); return ("failed", snapshot())
                }
            case .pending:
                publish("pending"); return ("ok", snapshot())
            case .userCancelled:
                publish("cancelled"); return ("cancelled", snapshot())
            @unknown default:
                publish("unavailable"); return ("unavailable", snapshot())
            }
        } catch {
            publish("unavailable")
            return (Task.isCancelled ? "cancelled" : "unavailable", snapshot())
        }
    }

    func close() { observer?.cancel(); observer = nil }
}
