package fr.estrasse.scancam

import android.net.Uri
import android.util.Base64
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONException
import org.json.JSONObject

/**
 * Message channel between the page (src/platform.js) and the app.
 *
 * The page sees a `ScanCamHost` object only on the app's own origin, injected
 * by androidx.webkit. No method is exposed through reflection: every request
 * is a JSON message, validated here before the activity acts on it.
 */
class HostBridge(private val webView: WebView, private val actions: Actions) : WebViewCompat.WebMessageListener {

    interface Actions {
        fun onPageReady()
        fun onStateChanged(state: State)
        fun copyText(text: String)
        fun shareCsv(name: String, text: String)
        fun saveCsv(name: String, text: String)
        fun openExternal(url: String)
        fun haptic(kind: String)
        fun openAppSettings()
        fun onNativeRequest(message: JSONObject)
        fun onNativeCancel(id: String)
    }

    /** What the page reports: the hardware keys that currently trigger a scan, and its colours. */
    data class State(
        val keys: Set<String> = emptySet(),
        val camera: Boolean = false,
        val light: Boolean = false,
        val page: Int = HostProtocol.DEFAULT_BACKGROUND,
        val top: Int = HostProtocol.DEFAULT_BACKGROUND,
        val bottom: Int = HostProtocol.DEFAULT_BACKGROUND,
    )

    var state = State()
        private set

    private var replyProxy: JavaScriptReplyProxy? = null

    /** True once the page has answered: messages can then be delivered. */
    val isReady: Boolean get() = replyProxy != null

    /** Must run before the page loads. Returns false on a WebView too old for the bridge. */
    fun install(): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return false
        WebViewCompat.addWebMessageListener(webView, "_ScanCamNative", setOf(HostProtocol.APP_ORIGIN), this)
        WebViewCompat.addDocumentStartJavaScript(webView, """
            (() => {
              const native = window._ScanCamNative;
              if (!native || window.ScanCamHost) return;
              const listeners = new Set();
              native.onmessage = event => {
                for (const listener of listeners) { try { listener(event); } catch (_) {} }
              };
              Object.defineProperty(window, 'ScanCamHost', {value: Object.freeze({
                platform: 'android', protocolVersion: 2,
                postMessage(message) { native.postMessage(String(message)); },
                addEventListener(type, listener) { if (type === 'message' && typeof listener === 'function') listeners.add(listener); },
                removeEventListener(type, listener) { if (type === 'message') listeners.delete(listener); }
              })});
            })();
        """.trimIndent(), setOf(HostProtocol.APP_ORIGIN))
        return true
    }

    override fun onPostMessage(
        view: WebView,
        message: WebMessageCompat,
        sourceOrigin: Uri,
        isMainFrame: Boolean,
        replyProxy: JavaScriptReplyProxy,
    ) {
        if (!isMainFrame || !HostProtocol.isAppOrigin(sourceOrigin.toString())) return
        if (message.type != WebMessageCompat.TYPE_STRING) return
        val text = message.data ?: return
        if (text.length > HostProtocol.MAX_MESSAGE_CHARS) return
        val json = try {
            JSONObject(text)
        } catch (error: JSONException) {
            return
        }
        val version = json.opt("v")
        if (version != null && version != 1 && version != 2) return
        val type = json.opt("type") as? String ?: return
        if (type == "request" || type == "cancel") {
            val id = json.opt("id") as? String
            if (version != 2 || !CommercialProtocol.validId(id)) return
            this.replyProxy = replyProxy
            if (type == "cancel") actions.onNativeCancel(id!!) else actions.onNativeRequest(json)
            return
        }
        when (json.optString("type")) {
            "hello" -> {
                // A reload or a new renderer brings a new proxy.
                this.replyProxy = replyProxy
                actions.onPageReady()
            }
            "state" -> updateState(json)
            "copy" -> json.optString("text").takeIf { it.isNotEmpty() && it.length <= HostProtocol.MAX_COPY_CHARS }
                ?.let(actions::copyText)
            "share-file", "save-file" -> {
                val csv = json.optString("text")
                if (json.optString("mime") == "text/csv" && csv.length <= HostProtocol.MAX_EXPORT_CHARS) {
                    val name = json.optString("name")
                    if (json.optString("type") == "save-file") actions.saveCsv(name, csv) else actions.shareCsv(name, csv)
                }
            }
            "open-url" -> HostProtocol.safeExternalUrl(json.optString("url"))?.let(actions::openExternal)
            "haptic" -> actions.haptic(json.optString("kind"))
            "open-settings" -> actions.openAppSettings()
        }
    }

    private fun updateState(json: JSONObject) {
        val colors = json.optJSONObject("colors")
        val page = HostProtocol.parseCssColor(colors?.optString("page")) ?: state.page
        val requested = json.optJSONArray("keys")
        val keys = if (requested == null) emptySet() else (0 until requested.length())
            .map { requested.optString(it) }
            .filter { it in HostProtocol.FORWARDED_KEYS }
            .toSet()
        val next = State(
            keys = keys,
            camera = json.optBoolean("camera"),
            light = json.optBoolean("light"),
            page = page,
            top = HostProtocol.parseCssColor(colors?.optString("top"), page) ?: page,
            bottom = HostProtocol.parseCssColor(colors?.optString("bottom"), page) ?: page,
        )
        if (next != state) {
            state = next
            actions.onStateChanged(next)
        }
    }

    /** Forgets the page, e.g. after its renderer is gone. Buttons return to the system. */
    fun reset() {
        replyProxy = null
        state = State()
    }

    private fun post(json: JSONObject): Boolean {
        val proxy = replyProxy ?: return false
        return try {
            proxy.postMessage(json.put("v", HostProtocol.PROTOCOL_VERSION).toString())
            true
        } catch (error: RuntimeException) {
            false
        }
    }

    fun sendV2(json: JSONObject): Boolean {
        val proxy = replyProxy ?: return false
        return try { proxy.postMessage(json.toString()); true } catch (_: RuntimeException) { false }
    }

    fun sendKey(action: String, key: String, repeat: Boolean) {
        post(JSONObject().put("type", "key").put("action", action).put("key", key).put("repeat", repeat))
    }

    /** Outcome of « Enregistrer sous »: saved (with the file's name), failed or cancelled. False without a page. */
    fun sendSaveResult(status: String, name: String?): Boolean {
        val json = JSONObject().put("type", "save-result").put("status", status)
        if (name != null) json.put("name", name)
        return post(json)
    }

    fun sendLifecycle(visible: Boolean) {
        post(JSONObject().put("type", "lifecycle").put("state", if (visible) "visible" else "hidden"))
    }

    /** Sends images shared to the app; the page imports them like a picked file. */
    fun sendSharedImages(images: List<SharedImages.Image>, skipped: Int): Boolean {
        val proxy = replyProxy ?: return false
        if (!post(JSONObject().put("type", "shared-begin").put("count", images.size))) return false
        for (image in images) {
            val header = JSONObject()
                .put("type", "shared-file")
                .put("name", image.name)
                .put("mime", image.mime)
                .put("size", image.bytes.size)
            if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER)) {
                post(header)
                try {
                    proxy.postMessage(image.bytes)
                } catch (error: RuntimeException) {
                    // The page counts a header without content as nothing received.
                }
            } else {
                post(header.put("base64", Base64.encodeToString(image.bytes, Base64.NO_WRAP)))
            }
        }
        post(JSONObject().put("type", "shared-end").put("skipped", skipped))
        return true
    }
}
