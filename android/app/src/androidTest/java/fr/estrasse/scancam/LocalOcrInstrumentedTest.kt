package fr.estrasse.scancam

import android.Manifest
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.net.ConnectivityManager
import android.os.Build
import android.os.SystemClock
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.ByteArrayOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONObject
import org.json.JSONTokener
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith

/** Real WebView -> v2 native bridge -> bundled ML Kit -> WebView, with a fictitious label. */
@RunWith(AndroidJUnit4::class)
class LocalOcrInstrumentedTest {
    @Test fun bundledModelReadsASyntheticLabelThroughTheNativeBridge() {
        assertOfflineWhenRequested()
        val image = printedLabel()
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            val readyDeadline = SystemClock.uptimeMillis() + 30_000
            var ready = false
            while (SystemClock.uptimeMillis() < readyDeadline && !ready) {
                ready = evaluate(scenario, "Boolean(window.ScanCamHost && window.ScanCamHost.protocolVersion === 2 && document.readyState === 'complete')") == "true"
                if (!ready) SystemClock.sleep(100)
            }
            assertTrue("The real app never exposed its v2 native bridge", ready)

            val capabilities = request(scenario, JSONObject().put("action", "capabilities").put("id", "instrumented-capabilities"))
            assertEquals("ok", capabilities.optString("status"))
            assertEquals("android", capabilities.optString("platform"))
            assertTrue("Bundled OCR capability is absent", capabilities.optBoolean("ocr"))

            val response = request(scenario, JSONObject().put("action", "ocr").put("id", "instrumented-ocr")
                .put("mime", "image/png").put("base64", Base64.encodeToString(image, Base64.NO_WRAP)))
            assertEquals("Native OCR failed: ${response.optString("error")}", "ok", response.optString("status"))
            assertEquals(2, response.optInt("v"))
            val recognized = response.optString("text")
            assertTrue("The fictitious word was not recognized: $recognized", recognized.uppercase().contains("SCANCAM"))
            assertTrue("The fictitious numeric identifier was not recognized: $recognized", recognized.contains("123456"))
            assertTrue("OCR returned no lines", (response.optJSONArray("lines")?.length() ?: 0) > 0)
        }
        image.fill(0)
    }

    /** CI opts into this assertion after disabling networking on its disposable emulator.
     * The test itself never changes device-wide connectivity or adds app permissions. */
    private fun assertOfflineWhenRequested() {
        if (InstrumentationRegistry.getArguments().getString("requireOffline") != "true") return
        assertTrue("Offline network assertion requires Android 10+", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        instrumentation.uiAutomation.adoptShellPermissionIdentity(Manifest.permission.ACCESS_NETWORK_STATE)
        try {
            val connectivity = requireNotNull(instrumentation.targetContext.getSystemService(ConnectivityManager::class.java)) {
                "Connectivity service is unavailable"
            }
            val deadline = SystemClock.uptimeMillis() + 10_000
            while (connectivity.activeNetwork != null && SystemClock.uptimeMillis() < deadline) SystemClock.sleep(100)
            assertNull("This first-use OCR test requires an emulator with no active network", connectivity.activeNetwork)
        } finally {
            instrumentation.uiAutomation.dropShellPermissionIdentity()
        }
    }

    private fun printedLabel(): ByteArray {
        val bitmap = Bitmap.createBitmap(1000, 240, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.WHITE)
            val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.BLACK
                textSize = 64f
                typeface = Typeface.MONOSPACE
            }
            canvas.drawText("SCANCAM 123456", 50f, 140f, ink)
            return ByteArrayOutputStream().use { output ->
                check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, output))
                output.toByteArray()
            }
        } finally { bitmap.recycle() }
    }

    private fun request(scenario: ActivityScenario<MainActivity>, body: JSONObject): JSONObject {
        val request = JSONObject(body.toString()).put("v", 2).put("type", "request")
        val id = JSONObject.quote(request.getString("id"))
        evaluate(scenario, """
            (() => {
              window.__scancamInstrumentedOcr = null;
              const listener = event => {
                let message;
                try { message = JSON.parse(event.data); } catch (_) { return; }
                if (message.v === 2 && message.type === 'response' && message.id === $id) {
                  window.__scancamInstrumentedOcr = message;
                  window.ScanCamHost.removeEventListener('message', listener);
                }
              };
              window.ScanCamHost.addEventListener('message', listener);
              window.ScanCamHost.postMessage(JSON.stringify($request));
              return true;
            })();
        """.trimIndent())
        val deadline = SystemClock.uptimeMillis() + 20_000
        while (SystemClock.uptimeMillis() < deadline) {
            // evaluateJavascript JSON-encodes the string returned by JSON.stringify.
            val encoded = evaluate(scenario, "JSON.stringify(window.__scancamInstrumentedOcr || null)")
            val decoded = JSONTokener(encoded).nextValue()
            if (decoded is String && decoded != "null") return JSONObject(decoded)
            SystemClock.sleep(100)
        }
        fail("The real native bridge did not reply to ${request.getString("action")}")
        throw AssertionError("Unreachable")
    }

    private fun evaluate(scenario: ActivityScenario<MainActivity>, script: String): String {
        val result = AtomicReference("null")
        val delivered = CountDownLatch(1)
        scenario.onActivity { activity ->
            val webView = findWebView(activity.window.decorView)
                ?: throw AssertionError("The app did not create its WebView")
            webView.evaluateJavascript(script) { value -> result.set(value ?: "null"); delivered.countDown() }
        }
        assertTrue("WebView evaluation timed out", delivered.await(5, TimeUnit.SECONDS))
        return result.get()
    }

    private fun findWebView(view: View): WebView? {
        if (view is WebView) return view
        if (view is ViewGroup) {
            for (index in 0 until view.childCount) findWebView(view.getChildAt(index))?.let { return it }
        }
        return null
    }
}
