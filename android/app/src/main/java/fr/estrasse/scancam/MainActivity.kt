package fr.estrasse.scancam

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentResolver
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebChromeClient.FileChooserParams
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.IOException
import java.io.ByteArrayInputStream
import org.json.JSONObject
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * ScanCam for Android: the self-contained web reader (assets/index.html),
 * served from a private https origin, plus what a browser cannot give it —
 * the volume and camera buttons as a trigger, « Enregistrer sous » and the
 * share sheet for the CSV, the system photo picker, the clipboard and haptics.
 */
class MainActivity : ComponentActivity(), HostBridge.Actions {

    private lateinit var frame: InsetFrame
    private var webView: WebView? = null
    private var bridge: HostBridge? = null
    private lateinit var services: NativeServices
    private var foreground = false
    private val io: ExecutorService = Executors.newSingleThreadExecutor()
    private var pendingPermission: PermissionRequest? = null
    private var pendingFiles: ValueCallback<Array<Uri>>? = null
    private var pendingShared: SharedImages.Batch? = null
    private var lightBars: Boolean? = null
    private var pageVisible = false
    /** CSV waiting in the cache for its place, chosen in « Enregistrer sous ». */
    private var pendingExport: File? = null

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val request = pendingPermission ?: return@registerForActivityResult
        pendingPermission = null
        if (granted) request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) else request.deny()
    }

    private val pickImage = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        finishFileChooser(uri?.let { arrayOf(it) })
    }

    private val pickImages = registerForActivityResult(ActivityResultContracts.PickMultipleVisualMedia()) { uris ->
        finishFileChooser(uris.takeIf { it.isNotEmpty() }?.toTypedArray())
    }

    private val openDocument = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        finishFileChooser(uri?.let { arrayOf(it) })
    }

    private val vibrator: Vibrator? by lazy {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) getSystemService(VibratorManager::class.java)?.defaultVibrator
        else @Suppress("DEPRECATION") getSystemService(Vibrator::class.java)
    }

    private val createCsv = registerForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        finishSave(uri)
    }

    /** Back walks the reader's own screens and windows (#scanner, #listes, #reglages…), then leaves. */
    private val back = object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            val view = webView
            if (view != null && view.canGoBack()) {
                view.goBack()
            } else {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
                isEnabled = true
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        applyBars(light = false)
        super.onCreate(savedInstanceState)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        frame = InsetFrame(this)
        setContentView(frame)
        ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime())
            view.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, keyboard.bottom))
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, back)
        services = NativeServices(this, savedInstanceState) { bridge?.sendV2(it) }
        // Android may close the app while « Enregistrer sous » is open: the CSV waits in the cache.
        pendingExport = savedInstanceState?.getString(STATE_PENDING_EXPORT)?.let(::File)
            ?.takeIf { it.parentFile == exportDirectory() && it.isFile }
        // Android 12+ shows a launch screen until the first frame; older versions only a dark window.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) holdFirstFrame() else pageVisible = true
        // A restored activity must not import the images of its original share again.
        if (createWebView() && savedInstanceState == null) receiveShare(intent)
    }

    /**
     * Keeps the launch screen until the page has started, instead of showing an
     * empty WebView first; never longer than FIRST_FRAME_TIMEOUT_MS after onCreate.
     * The limit is checked here, at each frame: while drawing is held, Android
     * keeps a sync barrier on the main thread, so a posted timeout would not run.
     */
    private fun holdFirstFrame() {
        val content = findViewById<View>(android.R.id.content)
        val started = SystemClock.uptimeMillis()
        content.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
            override fun onPreDraw(): Boolean {
                if (!pageVisible && SystemClock.uptimeMillis() - started < FIRST_FRAME_TIMEOUT_MS) return false
                pageVisible = true
                content.viewTreeObserver.removeOnPreDrawListener(this)
                return true
            }
        })
    }

    private fun revealPage() {
        if (pageVisible) return
        pageVisible = true
        findViewById<View>(android.R.id.content).invalidate()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createWebView(): Boolean {
        val view = try {
            WebView(this)
        } catch (error: RuntimeException) {
            // Android System WebView is missing, disabled or being updated.
            showFatal(R.string.webview_missing)
            return false
        }
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            builtInZoomControls = true
            displayZoomControls = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        view.setBackgroundColor(HostProtocol.DEFAULT_BACKGROUND)
        view.overScrollMode = View.OVER_SCROLL_NEVER
        view.webViewClient = PageClient()
        view.webChromeClient = PageChrome()
        frame.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        webView = view
        val channel = HostBridge(view, this)
        bridge = channel
        if (!channel.install()) {
            frame.removeView(view)
            view.destroy()
            webView = null
            bridge = null
            showFatal(R.string.webview_outdated)
            return false
        }
        view.loadUrl(HostProtocol.START_URL)
        return true
    }

    private fun showFatal(message: Int) {
        val text = TextView(this).apply {
            setText(message)
            setTextColor(Color.WHITE)
            textSize = 18f
            gravity = Gravity.CENTER
            val padding = (24 * resources.displayMetrics.density).toInt()
            setPadding(padding, padding, padding, padding)
        }
        frame.addView(text, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        revealPage()
    }

    private inner class PageClient : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
            assetLoader.shouldInterceptRequest(request.url)
                ?: WebResourceResponse("text/plain", "UTF-8", 403, "Local content only", emptyMap(), ByteArrayInputStream(ByteArray(0)))

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.scheme == "https" && url.host == HostProtocol.ASSET_HOST && (url.port == -1 || url.port == 443) &&
                url.userInfo == null && url.path == "/assets/index.html") return false
            // Nothing else loads inside the app; a followed link opens in the browser.
            if (request.isForMainFrame && request.hasGesture()) {
                HostProtocol.safeExternalUrl(url.toString())?.let { openExternal(it) }
            }
            return true
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (view !== webView) return true
            // The page process crashed or was reclaimed: start again with a clean WebView.
            bridge?.reset()
            services.background()
            bridge = null
            webView = null
            frame.removeView(view)
            view.destroy()
            onStateChanged(HostBridge.State())
            createWebView()
            return true
        }
    }

    private inner class PageChrome : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
            val camera = PermissionRequest.RESOURCE_VIDEO_CAPTURE
            if (!HostProtocol.isAppOrigin(request.origin.toString()) || camera !in request.resources) {
                request.deny()
                return
            }
            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                // Only the camera, never anything requested alongside it.
                request.grant(arrayOf(camera))
            } else {
                pendingPermission?.deny()
                pendingPermission = request
                cameraPermission.launch(Manifest.permission.CAMERA)
            }
        }

        override fun onPermissionRequestCanceled(request: PermissionRequest) {
            if (pendingPermission === request) pendingPermission = null
        }

        /** The reader's own lines (engine ready or not) reach the Android log; scanned codes never do. */
        override fun onConsoleMessage(message: ConsoleMessage): Boolean {
            val text = message.message()
            if (text.startsWith("ScanCam ")) Log.i(LOG_TAG, text.take(MAX_LOG_CHARS))
            return false
        }

        override fun onShowFileChooser(
            webView: WebView,
            filePathCallback: ValueCallback<Array<Uri>>,
            fileChooserParams: FileChooserParams,
        ): Boolean {
            pendingFiles?.onReceiveValue(null)
            pendingFiles = filePathCallback
            // A list import asks for a CSV: the document picker. Images use the
            // system photo picker. Neither needs a storage permission.
            val documents = HostProtocol.documentTypes(fileChooserParams.acceptTypes)
            val request = PickVisualMediaRequest.Builder()
                .setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly)
                .build()
            return try {
                when {
                    documents != null -> openDocument.launch(documents)
                    fileChooserParams.mode == FileChooserParams.MODE_OPEN_MULTIPLE -> pickImages.launch(request)
                    else -> pickImage.launch(request)
                }
                true
            } catch (error: ActivityNotFoundException) {
                pendingFiles = null
                false
            }
        }
    }

    private fun finishFileChooser(uris: Array<Uri>?) {
        val callback = pendingFiles ?: return
        pendingFiles = null
        callback.onReceiveValue(uris)
    }

    /**
     * Volume ± and the camera key trigger a scan only while the page claims
     * that very key; otherwise they keep their system role.
     * Intercepted before the WebView, which never passes these keys to a page.
     * RestrictedApi: androidx.core's ComponentActivity marks its own override
     * as library-internal; overriding Activity.dispatchKeyEvent is public API.
     */
    @SuppressLint("RestrictedApi")
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val channel = bridge
        val key = HostProtocol.webKeyFor(event.keyCode)
        if (!foreground || key == null || channel == null || !channel.state.camera || key !in channel.state.keys) return super.dispatchKeyEvent(event)
        when (event.action) {
            KeyEvent.ACTION_DOWN -> channel.sendKey("keydown", key, event.repeatCount > 0)
            KeyEvent.ACTION_UP -> channel.sendKey("keyup", key, repeat = false)
        }
        return true
    }

    override fun onStart() {
        super.onStart()
        foreground = true
        webView?.onResume()
        bridge?.sendLifecycle(visible = true)
        services.foreground()
    }

    override fun onStop() {
        // The page releases the camera before Android pauses the WebView.
        bridge?.sendLifecycle(visible = false)
        foreground = false
        services.background()
        webView?.onPause()
        super.onStop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        pendingExport?.let { outState.putString(STATE_PENDING_EXPORT, it.path) }
        services.saveState(outState)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        receiveShare(intent)
    }

    override fun onDestroy() {
        pendingPermission?.deny()
        pendingPermission = null
        finishFileChooser(null)
        io.shutdownNow()
        services.close()
        webView?.let {
            frame.removeView(it)
            it.destroy()
        }
        webView = null
        bridge = null
        super.onDestroy()
    }

    /** « Partager → ScanCam » from the gallery: read in the background, imported by the page. */
    private fun receiveShare(intent: Intent?) {
        val uris = SharedImages.urisFrom(intent)
        if (uris.isEmpty()) return
        // Consumed once, so a recreated activity does not import it again.
        intent?.removeExtra(Intent.EXTRA_STREAM)
        val resolver = contentResolver
        try {
            io.execute {
                val batch = SharedImages.read(resolver, uris)
                runOnUiThread {
                    pendingShared = batch
                    deliverShared()
                }
            }
        } catch (error: RejectedExecutionException) {
            // The activity is closing.
        }
    }

    private fun deliverShared() {
        val batch = pendingShared ?: return
        val channel = bridge ?: return
        if (channel.sendSharedImages(batch.images, batch.skipped)) pendingShared = null
    }

    private fun applyBars(light: Boolean) {
        if (lightBars == light) return
        lightBars = light
        val style = if (light) SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT) else SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = style)
    }

    // ---- Requests from the page (HostBridge.Actions) ----

    override fun onPageReady() {
        // One line per page load: also how CI's emulator check knows the bridge works.
        Log.i(LOG_TAG, "Page prête, pont actif")
        revealPage()
        deliverShared()
    }

    override fun onNativeRequest(message: JSONObject) { services.request(message) }
    override fun onNativeCancel(id: String) { services.cancel(id) }

    override fun onStateChanged(state: HostBridge.State) {
        if (state.camera) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        frame.setColors(state.page, state.top, state.bottom)
        webView?.setBackgroundColor(state.page)
        applyBars(state.light)
    }

    override fun copyText(text: String) {
        getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("ScanCam", text))
    }

    private fun exportDirectory() = File(cacheDir, "exports")

    /** Writes the CSV in the app's cache, off the main thread, then hands the file over. */
    private fun prepareExport(name: String, text: String, then: (File) -> Unit) {
        val directory = exportDirectory()
        try {
            io.execute {
                val file = try {
                    directory.mkdirs()
                    directory.listFiles()?.forEach { it.delete() }
                    File(directory, HostProtocol.csvFileName(name)).also { it.writeText(text, Charsets.UTF_8) }
                } catch (error: IOException) {
                    null
                }
                runOnUiThread {
                    if (isDestroyed) return@runOnUiThread
                    if (file != null) then(file) else Toast.makeText(this, R.string.export_failed, Toast.LENGTH_SHORT).show()
                }
            }
        } catch (error: RejectedExecutionException) {
            // The activity is closing.
        }
    }

    override fun shareCsv(name: String, text: String) {
        prepareExport(name, text, ::shareExport)
    }

    private fun shareExport(file: File) {
        val uri = FileProvider.getUriForFile(this, "$packageName.files", file)
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/csv"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, file.name)
            clipData = ClipData.newRawUri(file.name, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        try {
            startActivity(Intent.createChooser(send, getString(R.string.export_chooser)))
        } catch (error: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_share_target, Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * « Enregistrer sous » of Android: Téléchargements, the phone's storage, an
     * SD card or a cloud folder, chosen by the user. No storage permission.
     */
    override fun saveCsv(name: String, text: String) {
        prepareExport(name, text) { file ->
            pendingExport = file
            try {
                createCsv.launch(file.name)
            } catch (error: ActivityNotFoundException) {
                // No document picker on this device: the share sheet is the way out.
                pendingExport = null
                shareExport(file)
            }
        }
    }

    private fun finishSave(destination: Uri?) {
        val file = pendingExport ?: return
        pendingExport = null
        if (destination == null) {
            bridge?.sendSaveResult("cancelled", null)
            return
        }
        val resolver = contentResolver
        try {
            io.execute {
                val saved = try {
                    // A new, empty document: "w" needs no truncation.
                    (resolver.openOutputStream(destination, "w") ?: throw IOException("No output stream")).use { output ->
                        file.inputStream().use { it.copyTo(output) }
                    }
                    displayName(resolver, destination) ?: file.name
                } catch (error: IOException) {
                    null
                } catch (error: RuntimeException) {
                    // SecurityException or IllegalArgumentException from the chosen provider.
                    null
                }
                runOnUiThread { reportSave(saved) }
            }
        } catch (error: RejectedExecutionException) {
            // The activity is closing.
        }
    }

    private fun reportSave(name: String?) {
        if (isDestroyed) return
        if (bridge?.sendSaveResult(if (name != null) "saved" else "failed", name) == true) return
        // No page to tell yet (it is reloading): Android says it.
        val text = if (name != null) getString(R.string.export_saved, name) else getString(R.string.export_failed)
        Toast.makeText(this, text, Toast.LENGTH_LONG).show()
    }

    private fun displayName(resolver: ContentResolver, uri: Uri): String? = try {
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    } catch (error: RuntimeException) {
        null
    }

    override fun openExternal(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (error: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_browser, Toast.LENGTH_SHORT).show()
        }
    }

    override fun haptic(kind: String) {
        val device = vibrator
        if (device?.hasVibrator() == true) {
            device.vibrate(VibrationEffect.createWaveform(HostProtocol.vibrationFor(kind), -1))
            return
        }
        val feedback = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM
        else HapticFeedbackConstants.LONG_PRESS
        (webView ?: frame).performHapticFeedback(feedback)
    }

    override fun openAppSettings() {
        try {
            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
        } catch (error: ActivityNotFoundException) {
            // No settings screen on this device: nothing else to offer.
        }
    }

    private companion object {
        const val FIRST_FRAME_TIMEOUT_MS = 1500L
        const val STATE_PENDING_EXPORT = "pendingExport"
        const val LOG_TAG = "ScanCam"
        const val MAX_LOG_CHARS = 300
    }
}
