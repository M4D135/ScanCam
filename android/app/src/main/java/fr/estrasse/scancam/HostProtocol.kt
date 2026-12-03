package fr.estrasse.scancam

import android.view.KeyEvent
import java.net.URI
import java.net.URISyntaxException
import kotlin.math.roundToInt

/**
 * Pure rules shared by the activity and the page bridge. Nothing here touches
 * the Android runtime, so the JVM unit tests cover it directly.
 */
object HostProtocol {
    /** WebViewAssetLoader's default domain: an https origin, hence a secure context. */
    const val ASSET_HOST = "appassets.androidplatform.net"
    const val APP_ORIGIN = "https://$ASSET_HOST"
    const val START_URL = "$APP_ORIGIN/assets/index.html"
    /** Name of the object injected in the page (src/platform.js reads the same name). */
    const val JS_OBJECT = "ScanCamHost"
    const val PROTOCOL_VERSION = 1

    const val DEFAULT_BACKGROUND = 0xFF0D121E.toInt()
    const val MAX_MESSAGE_CHARS = 32 * 1024 * 1024
    const val MAX_COPY_CHARS = 1_000_000
    const val MAX_EXPORT_CHARS = 25_000_000
    const val MAX_SHARED_FILES = 50
    const val MAX_SHARED_BYTES = 30L * 1024 * 1024
    /** Several large photos at once could exhaust the app heap; the rest is skipped. */
    const val MAX_SHARED_TOTAL_BYTES = 60L * 1024 * 1024

    /** KeyboardEvent.key values of the Android buttons the page may claim. */
    val FORWARDED_KEYS = setOf("AudioVolumeUp", "AudioVolumeDown", "Camera")

    /** Android buttons forwarded to the page, as KeyboardEvent.key values. */
    fun webKeyFor(keyCode: Int): String? = when (keyCode) {
        KeyEvent.KEYCODE_VOLUME_UP -> "AudioVolumeUp"
        KeyEvent.KEYCODE_VOLUME_DOWN -> "AudioVolumeDown"
        KeyEvent.KEYCODE_CAMERA -> "Camera"
        else -> null
    }

    fun isAppOrigin(origin: String?): Boolean = origin?.trimEnd('/') == APP_ORIGIN

    /** Same acceptance as safeHttpUrl() in src/core.js: http(s), a host, no credentials. */
    fun safeExternalUrl(raw: String?): String? {
        val text = raw ?: return null
        if (text.isEmpty() || text.length > 4096) return null
        if (text.any { it.isWhitespace() || Character.isISOControl(it) || it == '\\' }) return null
        val uri = try {
            URI(text)
        } catch (error: URISyntaxException) {
            return null
        }
        val scheme = uri.scheme?.lowercase() ?: return null
        if (scheme != "http" && scheme != "https") return null
        if (uri.host.isNullOrEmpty() || uri.rawUserInfo != null) return null
        return text
    }

    /** A plain file name for the share sheet, always ending in .csv. */
    fun csvFileName(raw: String?): String {
        val cleaned = raw.orEmpty()
            .replace(Regex("[^A-Za-z0-9._-]"), "_")
            .trim('.', '_', '-')
            .removeSuffix(".csv")
            .take(80)
            .trim('.', '_', '-')
        return "${cleaned.ifEmpty { "ScanCam" }}.csv"
    }

    private val HEX = Regex("^#([0-9a-f]{3}|[0-9a-f]{6})$")
    private val RGB = Regex("""^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$""")

    /**
     * Parses the colours the page reports (getComputedStyle: #rgb, #rrggbb,
     * rgb() or rgba()) and flattens any transparency over [background].
     */
    fun parseCssColor(css: String?, background: Int = DEFAULT_BACKGROUND): Int? {
        val value = css?.trim()?.lowercase()
        if (value.isNullOrEmpty() || value.length > 64) return null
        HEX.matchEntire(value)?.let { match ->
            val hex = match.groupValues[1]
            val full = if (hex.length == 3) hex.map { "$it$it" }.joinToString("") else hex
            return 0xFF000000.toInt() or full.toInt(16)
        }
        val match = RGB.matchEntire(value) ?: return null
        val channels = (1..3).map { match.groupValues[it].toFloatOrNull() ?: return null }
        if (channels.any { it < 0f || it > 255f }) return null
        val alphaText = match.groupValues[4]
        val alpha = when {
            alphaText.isEmpty() -> 1f
            alphaText.endsWith("%") -> (alphaText.dropLast(1).toFloatOrNull() ?: return null) / 100f
            else -> alphaText.toFloatOrNull() ?: return null
        }
        if (alpha < 0f || alpha > 1f) return null
        val backgroundChannels = listOf(16, 8, 0).map { ((background shr it) and 0xFF).toFloat() }
        val (red, green, blue) = channels.mapIndexed { index, channel ->
            (channel * alpha + backgroundChannels[index] * (1f - alpha)).roundToInt().coerceIn(0, 255)
        }
        return (0xFF shl 24) or (red shl 16) or (green shl 8) or blue
    }
}
