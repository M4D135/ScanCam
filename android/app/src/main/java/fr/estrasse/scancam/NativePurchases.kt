package fr.estrasse.scancam

import android.app.Activity
import android.content.Context
import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.*
import java.io.File
import org.json.JSONObject

/** One non-consumable. Only native, cryptographically checked receipts can grant a Store right. */
class NativePurchases(private val activity: Activity, private val changed: (JSONObject) -> Unit) : PurchasesUpdatedListener {
    private val handler = Handler(Looper.getMainLooper())
    private val preferences = activity.getSharedPreferences("scancam_commercial_v2", Context.MODE_PRIVATE)
    private val legacy = initializeLegacy()
    private var receipt: Purchase? = readReceipt()
    private var state = if (receipt != null || legacy) "purchased" else "discovery"
    private var price: String? = null
    private var closed = false
    private var connecting = false
    private val awaitingConnection = mutableListOf<(Boolean) -> Unit>()
    private var purchaseCompletion: ((String, JSONObject) -> Unit)? = null
    private var purchaseRequestId: String? = null
    private var purchaseFlowLaunched = false
    private var generation = 0
    private var refreshSequence = 0
    val configured = BuildConfig.STORE_EDITION && CommercialProtocol.validPublicKey(BuildConfig.PLAY_PUBLIC_KEY)
    private val client = BillingClient.newBuilder(activity.applicationContext)
        .setListener(this)
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    /** Evaluate before creating the first v2 WebView, never from a JavaScript claim. */
    private fun initializeLegacy(): Boolean {
        if (preferences.contains("migration_done")) return preferences.getBoolean("legacy_granted", false)
        val existingInstall = try {
            @Suppress("DEPRECATION") val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
            val storage = File(activity.applicationInfo.dataDir, "app_webview")
            info.firstInstallTime < info.lastUpdateTime && storage.isDirectory &&
                storage.walkTopDown().maxDepth(5).any { it.isFile && it.length() > 0 && it.path.contains("Local Storage") }
        } catch (_: Exception) { false }
        // A launched free edition has already granted free use. It is not a purchase receipt.
        val granted = !BuildConfig.STORE_EDITION || existingInstall
        preferences.edit().putBoolean("legacy_granted", granted).putBoolean("migration_done", true).commit()
        return granted
    }

    private fun verified(purchase: Purchase): Boolean =
        purchase.purchaseState == Purchase.PurchaseState.PURCHASED &&
        BuildConfig.UNLOCK_PRODUCT_ID in purchase.products && purchase.purchaseToken.isNotBlank() &&
        purchase.packageName == activity.packageName &&
        CommercialProtocol.verifyPurchaseSignature(BuildConfig.PLAY_PUBLIC_KEY, purchase.originalJson, purchase.signature)

    private fun readReceipt(): Purchase? = try {
        val data = preferences.getString("receipt_json", null)
        val signature = preferences.getString("receipt_signature", null)
        if (data == null || signature == null) null else Purchase(data, signature).takeIf(::verified)
    } catch (_: Exception) { null }

    fun snapshot(): JSONObject = JSONObject()
        .put("state", state)
        .put("owned", receipt != null || legacy)
        .put("source", if (receipt != null) "store" else if (legacy) "legacy" else "none")
        .also { json -> price?.let { json.put("price", it) } }

    private fun publish(next: String) {
        state = next
        if (!closed) changed(snapshot())
    }

    private fun connect(done: (Boolean) -> Unit) {
        if (closed || !configured) { done(false); return }
        if (client.isReady) { done(true); return }
        awaitingConnection.add(done)
        if (connecting) return
        connecting = true
        client.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                handler.post {
                    connecting = false
                    val callbacks = awaitingConnection.toList()
                    awaitingConnection.clear()
                    callbacks.forEach { it(!closed && result.responseCode == BillingClient.BillingResponseCode.OK) }
                }
            }
            override fun onBillingServiceDisconnected() {
                handler.post { if (!closed) publish("unavailable") }
            }
        })
    }

    /** A failed refresh never discards an already verified local receipt. */
    fun refresh(done: (JSONObject) -> Unit = {}) {
        if (!BuildConfig.STORE_EDITION) { done(snapshot()); return }
        val sequence = ++refreshSequence
        connect { ready ->
            if (!ready) { publish("unavailable"); done(snapshot()); return@connect }
            val startedGeneration = generation
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { result, purchases ->
                handler.post {
                    if (closed) return@post
                    if (sequence != refreshSequence || startedGeneration != generation) { done(snapshot()); return@post }
                    if (result.responseCode == BillingClient.BillingResponseCode.OK) reconcile(purchases, authoritative = true)
                    else publish("unavailable")
                    queryProduct { _, _ -> done(snapshot()) }
                }
            }
        }
    }

    private fun reconcile(purchases: List<Purchase>, authoritative: Boolean) {
        val matching = purchases.filter { BuildConfig.UNLOCK_PRODUCT_ID in it.products }
        val confirmed = matching.firstOrNull(::verified)
        if (confirmed != null) {
            // Persist the signed receipt, not a boolean. Re-check the signature on every app launch.
            val stored = preferences.edit().putString("receipt_json", confirmed.originalJson)
                .putString("receipt_signature", confirmed.signature).commit()
            if (!stored) { publish("unavailable"); return }
            receipt = confirmed
            generation += 1
            publish("purchased")
            if (!confirmed.isAcknowledged) client.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(confirmed.purchaseToken).build()
            ) { result ->
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    // Retry at the next foreground/refresh; no consumption of this permanent purchase.
                    handler.post { if (!closed) changed(snapshot().put("acknowledgementPending", true)) }
                }
            }
        } else if (matching.any { it.purchaseState == Purchase.PurchaseState.PENDING }) {
            publish("pending")
        } else if (matching.isNotEmpty()) {
            // An unverified response never grants a right or destroys a prior confirmed receipt.
            publish("unavailable")
        } else if (authoritative) {
            val wasOwned = receipt != null
            receipt = null
            generation += 1
            preferences.edit().remove("receipt_json").remove("receipt_signature").commit()
            publish(if (legacy) "purchased" else if (wasOwned) "revoked" else "discovery")
        }
    }

    private fun queryProduct(done: (ProductDetails?, ProductDetails.OneTimePurchaseOfferDetails?) -> Unit) {
        if (closed || !client.isReady) { done(null, null); return }
        val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(
            QueryProductDetailsParams.Product.newBuilder().setProductId(BuildConfig.UNLOCK_PRODUCT_ID)
                .setProductType(BillingClient.ProductType.INAPP).build()
        )).build()
        client.queryProductDetailsAsync(query) { result, details ->
            handler.post {
                if (closed) return@post
                val product = details.productDetailsList.firstOrNull { it.productId == BuildConfig.UNLOCK_PRODUCT_ID }
                    ?.takeIf { result.responseCode == BillingClient.BillingResponseCode.OK }
                // The Console must contain a permanent buy option, never a rental or preorder.
                val offer = product?.oneTimePurchaseOfferDetailsList?.firstOrNull {
                    it.rentalDetails == null && it.preorderDetails == null && !it.offerToken.isNullOrBlank()
                }
                price = offer?.formattedPrice
                changed(snapshot())
                done(product, offer)
            }
        }
    }

    fun purchase(id: String, done: (String, JSONObject) -> Unit) {
        if (purchaseRequestId != null) { done("failed", snapshot().put("error", "purchase-busy")); return }
        if (!configured) { publish("unavailable"); done("unavailable", snapshot()); return }
        if (receipt != null || legacy) { done("ok", snapshot()); return }
        purchaseCompletion = done
        purchaseRequestId = id
        connect { ready ->
            if (purchaseRequestId != id || closed) return@connect
            if (!ready) { publish("unavailable"); completePurchase("unavailable"); return@connect }
            queryProduct { product, offer ->
                if (purchaseRequestId != id || closed) return@queryProduct
                // Billing 9.1 declares this token nullable. Never select an
                // unspecified offer or pass a fabricated/empty token to checkout.
                val offerToken = offer?.offerToken?.takeIf { it.isNotBlank() }
                if (product == null || offerToken == null) { publish("unavailable"); completePurchase("unavailable"); return@queryProduct }
                publish("purchasing")
                val params = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product)
                        .setOfferToken(offerToken).build()
                )).build()
                purchaseFlowLaunched = true
                val result = client.launchBillingFlow(activity, params)
                if (result.responseCode != BillingClient.BillingResponseCode.OK) {
                    publish(if (result.responseCode == BillingClient.BillingResponseCode.USER_CANCELED) "cancelled" else "unavailable")
                    completePurchase(if (state == "cancelled") "cancelled" else "unavailable")
                }
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        handler.post {
            if (closed) return@post
            when (result.responseCode) {
                BillingClient.BillingResponseCode.OK -> {
                    reconcile(purchases.orEmpty(), authoritative = false)
                    completePurchase(if (state == "purchased" || state == "pending") "ok" else "unavailable")
                }
                BillingClient.BillingResponseCode.USER_CANCELED -> { publish("cancelled"); completePurchase("cancelled") }
                BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> refresh {
                    completePurchase(if (receipt != null || legacy) "ok" else "unavailable")
                }
                else -> { publish("unavailable"); completePurchase("unavailable") }
            }
        }
    }

    private fun completePurchase(status: String) {
        val callback = purchaseCompletion
        purchaseCompletion = null
        purchaseRequestId = null
        purchaseFlowLaunched = false
        callback?.invoke(status, snapshot())
    }

    fun cancel(id: String) {
        if (purchaseRequestId == id) {
            purchaseCompletion = null
            if (!purchaseFlowLaunched) purchaseRequestId = null
        }
        // Cancelling a page request cannot cancel or revoke a transaction in the system Store.
    }

    fun close() {
        closed = true
        awaitingConnection.clear()
        purchaseCompletion = null
        client.endConnection()
    }
}
