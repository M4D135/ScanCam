package fr.estrasse.scancam

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import org.json.JSONArray
import org.json.JSONObject

/** Local OCR and bounded binary exports. At most one OCR and one file operation run at once. */
class NativeServices(
    private val activity: ComponentActivity,
    savedState: Bundle?,
    private val send: (JSONObject) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    private val purchases = NativePurchases(activity) { fields ->
        send(JSONObject(fields.toString()).put("v", 2).put("type", "entitlement"))
    }
    private val requests = mutableSetOf<String>()
    private val completed = linkedMapOf<String, JSONObject>()
    private var closed = false
    private data class OcrJob(val id: String, var cancelled: Boolean = false)
    private var ocrJob: OcrJob? = null
    private data class Export(val id: String, val mime: String, var file: File? = null, var cancelled: Boolean = false, var selecting: Boolean = false)
    private var export: Export? = restoreExport(savedState)
    private val createDocument = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (closed) return@registerForActivityResult
        val operation = export ?: return@registerForActivityResult
        val file = operation.file
        val destination = result.data?.data
        if (operation.cancelled || result.resultCode != Activity.RESULT_OK || destination == null) {
            export = null
            file?.delete(); complete(operation.id, "cancelled"); return@registerForActivityResult
        }
        if (file == null) { export = null; complete(operation.id, "failed", JSONObject().put("error", "file-missing")); return@registerForActivityResult }
        operation.selecting = false
        io.execute {
            val saved = try {
                activity.contentResolver.openOutputStream(destination, "wt")?.use { output ->
                    file.inputStream().use { input -> input.copyTo(output) }; output.flush()
                } ?: throw java.io.IOException("No output stream")
                true
            } catch (_: Exception) { false }
            file.delete()
            main.post {
                if (export === operation) export = null
                complete(operation.id, if (saved) "ok" else "failed", JSONObject().put("saved", saved).put("name", file.name))
            }
        }
    }

    init {
        // A shared file may still be read by its recipient. Only remove old temporary exports.
        io.execute {
            directory().listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86_400_000L }
                ?.forEach { if (it.isDirectory) it.deleteRecursively() else it.delete() }
        }
    }

    private fun directory() = File(activity.cacheDir, "exports-v2").also { it.mkdirs() }

    private fun restoreExport(state: Bundle?): Export? {
        val id = state?.getString("commercial_export_id") ?: return null
        val mime = state.getString("commercial_export_mime") ?: return null
        val path = state.getString("commercial_export_path") ?: return null
        return try {
            val file = File(path).canonicalFile
            val root = File(activity.cacheDir, "exports-v2").canonicalFile
            if (!CommercialProtocol.validId(id) || mime !in CommercialProtocol.fileTypes || !file.isFile ||
                !file.path.startsWith(root.path + File.separator) || file.length() > CommercialProtocol.MAX_FILE_BYTES) null
            else Export(id, mime, file, selecting = true)
        } catch (_: Exception) { null }
    }

    fun saveState(state: Bundle) {
        export?.takeIf { !it.cancelled && it.selecting }?.let { operation -> operation.file?.let {
            state.putString("commercial_export_id", operation.id)
            state.putString("commercial_export_mime", operation.mime)
            state.putString("commercial_export_path", it.path)
        } }
    }

    fun request(message: JSONObject) {
        val id = message.opt("id") as? String ?: return
        if (!CommercialProtocol.validId(id) || closed) return
        completed[id]?.let { send(JSONObject(it.toString())); return }
        if (id !in requests && requests.size >= 8) { complete(id, "failed", JSONObject().put("error", "busy")); return }
        if (!requests.add(id)) return
        when (message.opt("action") as? String) {
            "capabilities" -> complete(id, "ok", JSONObject()
                .put("platform", "android").put("edition", if (BuildConfig.STORE_EDITION) "store" else "free")
                .put("ocr", true).put("purchases", purchases.configured)
                .put("files", JSONArray(CommercialProtocol.fileTypes.keys.toList()))
                .put("limits", JSONObject().put("maxFileBytes", CommercialProtocol.MAX_FILE_BYTES)
                    .put("maxImageBytes", CommercialProtocol.MAX_IMAGE_BYTES).put("maxImagePixels", CommercialProtocol.MAX_IMAGE_PIXELS)))
            "entitlement" -> {
                // The signed local receipt is available even when connecting to Play stalls.
                complete(id, "ok", purchases.snapshot())
                purchases.refresh()
            }
            "restore" -> purchases.refresh { complete(id, "ok", it) }
            "purchase" -> purchases.purchase(id) { status, fields -> complete(id, status, fields) }
            "ocr" -> recognize(id, message)
            "save-file", "share-file" -> export(id, message, message.optString("action") == "share-file")
            else -> complete(id, "failed", JSONObject().put("error", "unknown-action"))
        }
    }

    private fun complete(id: String, status: String, fields: JSONObject = JSONObject()) {
        if (closed || completed.containsKey(id)) return
        requests.remove(id)
        val message = JSONObject(fields.toString()).put("v", 2).put("type", "response").put("id", id).put("status", status)
        completed[id] = message
        while (completed.size > 64) completed.remove(completed.keys.first())
        send(message)
    }

    fun cancel(id: String) {
        if (!CommercialProtocol.validId(id) || id !in requests) return
        ocrJob?.takeIf { it.id == id }?.cancelled = true
        export?.takeIf { it.id == id }?.cancelled = true
        purchases.cancel(id)
        complete(id, "cancelled")
    }

    private fun export(id: String, message: JSONObject, share: Boolean) {
        if (export != null) { complete(id, "failed", JSONObject().put("error", "file-busy")); return }
        val mime = message.opt("mime") as? String ?: ""
        val name = CommercialProtocol.fileName(message.opt("name") as? String, mime)
        val base64 = message.opt("base64") as? String
        val text = message.opt("text") as? String
        if (name == null || (base64 == null && (text == null || mime == CommercialProtocol.XLSX))) {
            complete(id, "failed", JSONObject().put("error", "invalid-file")); return
        }
        val operation = Export(id, mime)
        export = operation
        io.execute {
            val file = try {
                val data = if (base64 != null) CommercialProtocol.bytes(base64, CommercialProtocol.MAX_FILE_BYTES)
                    else text?.toByteArray(Charsets.UTF_8)?.takeIf { it.size <= CommercialProtocol.MAX_FILE_BYTES }
                require(data != null)
                val folder = File(directory(), UUID.randomUUID().toString()).also { check(it.mkdirs()) }
                File(folder, name).also { it.writeBytes(data) }
            } catch (_: Exception) { null }
            main.post {
                if (closed || operation.cancelled) { file?.delete(); if (export === operation) export = null; return@post }
                if (file == null) { export = null; complete(id, "failed", JSONObject().put("error", "file-preparation")); return@post }
                operation.file = file
                try {
                    if (share) {
                        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", file)
                        val intent = Intent(Intent.ACTION_SEND).setType(mime)
                            .putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_SUBJECT, file.name)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        intent.clipData = ClipData.newRawUri(file.name, uri)
                        activity.startActivity(Intent.createChooser(intent, activity.getString(R.string.export_chooser)))
                        export = null
                        // This confirms system handoff, not a save by the selected receiving app.
                        complete(id, "ok", JSONObject().put("delivered", true).put("saved", false).put("name", file.name))
                    } else {
                        operation.selecting = true
                        createDocument.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime).putExtra(Intent.EXTRA_TITLE, file.name))
                    }
                } catch (_: Exception) {
                    export = null; file.delete(); complete(id, "failed", JSONObject().put("error", "file-dialog-unavailable"))
                }
            }
        }
    }

    private fun recognize(id: String, message: JSONObject) {
        if (ocrJob != null) { complete(id, "failed", JSONObject().put("error", "ocr-busy")); return }
        val mime = message.opt("mime") as? String
        val base64 = message.opt("base64") as? String
        if (mime !in setOf("image/png", "image/jpeg") || base64 == null) {
            complete(id, "failed", JSONObject().put("error", "invalid-image")); return
        }
        val job = OcrJob(id)
        ocrJob = job
        val timeout = Runnable {
            if (ocrJob === job && !job.cancelled) {
                job.cancelled = true
                complete(id, "failed", JSONObject().put("error", "ocr-timeout"))
            }
        }
        main.postDelayed(timeout, CommercialProtocol.OCR_TIMEOUT_MS)
        io.execute {
            val bitmap: Bitmap? = try {
                val bytes = CommercialProtocol.bytes(base64, CommercialProtocol.MAX_IMAGE_BYTES) ?: error("Invalid image")
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
                require(bounds.outWidth > 0 && bounds.outHeight > 0 && bounds.outWidth.toLong() * bounds.outHeight <= CommercialProtocol.MAX_IMAGE_PIXELS)
                require(bounds.outMimeType == mime)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            } catch (_: Exception) { null }
            main.post {
                if (bitmap == null || job.cancelled || closed) {
                    bitmap?.recycle(); main.removeCallbacks(timeout); if (ocrJob === job) ocrJob = null
                    if (!job.cancelled && !closed) complete(id, "failed", JSONObject().put("error", "invalid-image"))
                    return@post
                }
                // The caller supplies an upright crop of its existing camera frame; no second camera.
                recognizer.process(InputImage.fromBitmap(bitmap, 0))
                    .addOnSuccessListener { result ->
                        if (!job.cancelled && !closed) {
                            val lines = result.textBlocks.flatMap { it.lines }.map { it.text }
                            if (lines.size > 200 || lines.sumOf { it.length } > 65_536) {
                                complete(id, "failed", JSONObject().put("error", "ocr-result-too-large"))
                            } else complete(id, "ok", JSONObject().put("text", lines.joinToString("\n"))
                                .put("lines", JSONArray(lines.map { JSONObject().put("text", it) })))
                        }
                    }
                    .addOnFailureListener {
                        if (!job.cancelled && !closed) complete(id, "failed", JSONObject().put("error", "ocr-failed"))
                    }
                    .addOnCompleteListener {
                        bitmap.recycle(); main.removeCallbacks(timeout); if (ocrJob === job) ocrJob = null
                    }
            }
        }
    }

    fun foreground() { purchases.refresh() }
    fun background() { ocrJob?.let { cancel(it.id) } }
    fun close() {
        closed = true
        ocrJob?.cancelled = true
        purchases.close()
        recognizer.close()
        io.shutdown()
    }
}
