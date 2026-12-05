package fr.estrasse.scancam

import android.Manifest
import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.os.Build
import android.os.SystemClock
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Opt-in test assets only. Real app/WebView/bridge, OS screenshots, fictional records. */
@RunWith(AndroidJUnit4::class)
class NativeScreenshotsInstrumentedTest {
    private val instrumentation get() = InstrumentationRegistry.getInstrumentation()

    @Test fun captureRealApplicationInFrenchAndEnglish() {
        assumeTrue("Run with captureNativeScreenshots=true on a disposable emulator",
            InstrumentationRegistry.getArguments().getString("captureNativeScreenshots") == "true")
        val context = instrumentation.targetContext
        // Gradle/UTP copies this directory before uninstalling the app and test
        // APKs. An app-specific external-files directory is deleted at uninstall,
        // so a later adb pull cannot preserve those screenshots.
        val managedOutput = InstrumentationRegistry.getArguments().getString("additionalTestOutputDir")
        check(!managedOutput.isNullOrBlank()) { "Run with Gradle/UTP additionalTestOutputDir enabled" }
        val output = File(managedOutput, "native-screenshots")
        check(output.mkdirs() || output.isDirectory) { "Cannot create the managed screenshot output directory" }
        check(!File(output, "qa.json").exists()) { "Use a fresh disposable installation; previous evidence is preserved" }
        val report = JSONObject().put("format", "scancam-native-screenshots/v1")
            .put("platform", "android").put("environment", "Android emulator; real app and WebView")
            .put("model", Build.MODEL).put("sdk", Build.VERSION.SDK_INT).put("appIdentifier", context.packageName)
            .put("version", BuildConfig.VERSION_NAME).put("versionCode", BuildConfig.VERSION_CODE)
            .put("htmlSha256", context.assets.open("index.html").use { sha256(it.readBytes()) })
            .put("outputTransport", "Gradle/UTP additionalTestOutputDir; copied to host before uninstall")
            .put("fictionalData", true).put("physicalCameraVerified", false).put("storePurchaseVerified", false)
            .put("nativeFileSaveVerified", false).put("screenshots", JSONArray()).put("status", "running")
        try {
            assertOfflineWhenRequested()
            report.put("networkAbsentBeforeScenario", InstrumentationRegistry.getArguments().getString("requireOffline") == "true")
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                until("Actual native app ready", 30_000) {
                    evaluate(scenario, "Boolean(window.ScanCamHost?.protocolVersion === 2 && document.getElementById('engineStatus')?.dataset.state === 'success')") == "true"
                }
                val script = instrumentation.context.assets.open("native-screenshots.js").bufferedReader().use { it.readText() }
                evaluate(scenario, script)
                val qr = instrumentation.context.assets.open("qr-demo.png").use { it.readBytes() }
                report.put("fixtureSha256", sha256(qr))
                report.put("seed", action(scenario, "seed", Base64.encodeToString(qr, Base64.NO_WRAP)))
                for (language in listOf("fr", "en")) {
                    action(scenario, "language", language)
                    for (screen in listOf("scanner", "inventory", "equipment", "files")) {
                        val proof = action(scenario, "view", screen)
                        assertEquals("Fictional inventory must have seven manual records and one QR import", 8, proof.getInt("itemCount"))
                        assertEquals(language, proof.getString("language"))
                        hideKeyboard(scenario)
                        capture(output, "$language-$screen", action(scenario, "proof", ""), report)
                    }
                }
                // This is the actual Android document selector. Its presentation is
                // evidence; no file save or Store purchase is inferred from this image.
                action(scenario, "export", "")
                until("Real Android document picker", 15_000) {
                    documentPickerProof() != null
                }
                // Accessibility can switch to DocumentsUI before its surface
                // reaches the screen. Wait for its actual controls, an idle
                // accessibility stream and the system presentation to settle.
                instrumentation.uiAutomation.waitForIdle(500, 5_000)
                SystemClock.sleep(2_000)
                val pickerProof = requireNotNull(documentPickerProof()) { "Native export controls did not remain visible" }
                    .put("language", "en").put("nativeDialog", "Android DocumentsUI export selector")
                    .put("settleMilliseconds", 2000).put("saveVerified", false)
                capture(output, "en-native-file-picker", pickerProof, report)
                instrumentation.uiAutomation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)
            }
            report.put("status", "passed")
        } catch (failure: Throwable) {
            report.put("status", "failed").put("error", failure.stackTraceToString())
            runCatching { capture(output, "failure", JSONObject().put("failureEvidence", true), report) }
            throw failure
        } finally {
            File(output, "qa.json").writeText(report.toString(2))
        }
    }

    private fun capture(output: File, name: String, proof: JSONObject, report: JSONObject) {
        instrumentation.waitForIdleSync()
        SystemClock.sleep(300)
        val bitmap = requireNotNull(instrumentation.uiAutomation.takeScreenshot()) { "OS screenshot unavailable" }
        try {
            val file = File(output, "$name.png")
            file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)) }
            report.getJSONArray("screenshots").put(JSONObject().put("file", file.name)
                .put("width", bitmap.width).put("height", bitmap.height).put("sha256", sha256(file.readBytes()))
                .put("capture", "UiAutomation.takeScreenshot; native pixels; no resize").put("proof", proof))
        } finally { bitmap.recycle() }
        File(output, "qa.json").writeText(report.toString(2))
    }

    private fun hideKeyboard(scenario: ActivityScenario<MainActivity>) {
        scenario.onActivity { activity ->
            val webView = requireNotNull(findWebView(activity.window.decorView))
            val keyboard = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            keyboard.hideSoftInputFromWindow(webView.windowToken, 0)
        }
        SystemClock.sleep(350)
    }

    private fun action(scenario: ActivityScenario<MainActivity>, name: String, value: String): JSONObject {
        evaluate(scenario, "window.__scancamNativeScreenshots.run(${JSONObject.quote(name)}, ${JSONObject.quote(value)})")
        until("Screenshot action $name", 90_000) {
            val state = evaluate(scenario, "window.__scancamNativeScreenshots.status")
            state == "\"done\"" || state == "\"failed\""
        }
        val state = evaluate(scenario, "JSON.stringify(window.__scancamNativeScreenshots)")
        val data = JSONObject(JSONTokener(state).nextValue() as String)
        assertEquals("$name failed: ${data.optString("error")}", "done", data.getString("status"))
        return data.getJSONObject("result")
    }

    private fun evaluate(scenario: ActivityScenario<MainActivity>, script: String): String {
        val result = AtomicReference("null")
        val completed = CountDownLatch(1)
        scenario.onActivity { activity ->
            val webView = findWebView(activity.window.decorView) ?: throw AssertionError("Real WebView missing")
            webView.evaluateJavascript(script) { result.set(it ?: "null"); completed.countDown() }
        }
        assertTrue("WebView evaluation timed out", completed.await(5, TimeUnit.SECONDS))
        return result.get()
    }

    private fun until(description: String, milliseconds: Long, predicate: () -> Boolean) {
        val deadline = SystemClock.uptimeMillis() + milliseconds
        while (SystemClock.uptimeMillis() < deadline) { if (predicate()) return; SystemClock.sleep(100) }
        fail("Timed out: $description")
    }

    private fun findWebView(view: View): WebView? {
        if (view is WebView) return view
        if (view is ViewGroup) for (index in 0 until view.childCount) findWebView(view.getChildAt(index))?.let { return it }
        return null
    }

    private fun documentPickerProof(): JSONObject? {
        val root = instrumentation.uiAutomation.rootInActiveWindow ?: return null
        val packageName = root.packageName?.toString() ?: return null
        if (packageName != "com.google.android.documentsui" && packageName != "com.android.documentsui") return null
        val filenameVisible = containsNode(root) {
            it.isVisibleToUser && it.className?.toString()?.contains("EditText") == true &&
                it.text?.toString()?.startsWith("ScanCam-") == true
        }
        val saveVisible = containsNode(root) {
            it.isVisibleToUser && it.isEnabled && it.text?.toString()?.equals("Save", ignoreCase = true) == true
        }
        if (!filenameVisible || !saveVisible) return null
        return JSONObject().put("nativeWindowPackage", packageName)
            .put("filenameFieldVisible", true).put("saveActionVisible", true)
    }

    private fun containsNode(node: AccessibilityNodeInfo, predicate: (AccessibilityNodeInfo) -> Boolean): Boolean {
        if (predicate(node)) return true
        for (index in 0 until node.childCount) {
            val child = node.getChild(index) ?: continue
            if (containsNode(child, predicate)) return true
        }
        return false
    }

    private fun assertOfflineWhenRequested() {
        if (InstrumentationRegistry.getArguments().getString("requireOffline") != "true") return
        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        instrumentation.uiAutomation.adoptShellPermissionIdentity(Manifest.permission.ACCESS_NETWORK_STATE)
        try {
            val connectivity = requireNotNull(instrumentation.targetContext.getSystemService(ConnectivityManager::class.java))
            until("No active emulator network before launch", 10_000) { connectivity.activeNetwork == null }
        } finally { instrumentation.uiAutomation.dropShellPermissionIdentity() }
    }

    private fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
