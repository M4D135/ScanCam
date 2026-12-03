package fr.estrasse.scancam

import android.content.ContentResolver
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.core.content.IntentCompat
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream

/** Images received with « Partager → ScanCam », read with strict size limits. */
object SharedImages {

    class Image(val name: String, val mime: String, val bytes: ByteArray)

    class Batch(val images: List<Image>, val skipped: Int)

    /** content:// images carried by a SEND or SEND_MULTIPLE intent, or nothing. */
    fun urisFrom(intent: Intent?): List<Uri> {
        if (intent == null || intent.type?.startsWith("image/") != true) return emptyList()
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return emptyList()
        val uris = when (intent.action) {
            Intent.ACTION_SEND -> listOfNotNull(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java))
            Intent.ACTION_SEND_MULTIPLE ->
                IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
            else -> emptyList()
        }
        return uris.filter { it.scheme == ContentResolver.SCHEME_CONTENT }.distinct()
    }

    /** Runs off the main thread. Unreadable, non-image or oversized files are counted as skipped. */
    fun read(resolver: ContentResolver, uris: List<Uri>): Batch {
        val images = ArrayList<Image>()
        var skipped = 0
        var total = 0L
        for (uri in uris) {
            if (images.size >= HostProtocol.MAX_SHARED_FILES) {
                skipped += 1
                continue
            }
            val image = try {
                readOne(resolver, uri, minOf(HostProtocol.MAX_SHARED_BYTES, HostProtocol.MAX_SHARED_TOTAL_BYTES - total))
            } catch (error: IOException) {
                null
            } catch (error: SecurityException) {
                null
            } catch (error: IllegalArgumentException) {
                null
            }
            if (image == null) {
                skipped += 1
            } else {
                images += image
                total += image.bytes.size
            }
        }
        return Batch(images, skipped)
    }

    private fun readOne(resolver: ContentResolver, uri: Uri, limit: Long): Image? {
        if (limit <= 0) return null
        val mime = resolver.getType(uri)?.takeIf { it.startsWith("image/") } ?: return null
        val bytes = resolver.openInputStream(uri)?.use { readBounded(it, limit) } ?: return null
        val name = displayName(resolver, uri)?.takeIf { it.isNotBlank() } ?: "Image partagée"
        return Image(name.take(200), mime, bytes)
    }

    private fun readBounded(input: InputStream, limit: Long): ByteArray? {
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(64 * 1024)
        var total = 0L
        while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            total += count
            if (total > limit) return null
            output.write(buffer, 0, count)
        }
        return output.toByteArray().takeIf { it.isNotEmpty() }
    }

    private fun displayName(resolver: ContentResolver, uri: Uri): String? =
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst() && !cursor.isNull(0)) cursor.getString(0) else null
        }
}
