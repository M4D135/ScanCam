package fr.estrasse.scancam

import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

/** Limits shared by the v2 bridge. No file path or store entitlement is supplied by the page. */
object CommercialProtocol {
    const val VERSION = 2
    const val MAX_FILE_BYTES = 16 * 1024 * 1024
    const val MAX_IMAGE_BYTES = 4 * 1024 * 1024
    const val MAX_IMAGE_PIXELS = 4_000_000L
    const val OCR_TIMEOUT_MS = 15_000L
    const val XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    val fileTypes = mapOf("text/csv" to "csv", "application/json" to "json", XLSX to "xlsx")
    val actions = setOf("capabilities", "ocr", "save-file", "share-file", "purchase", "restore", "entitlement")
    private val requestPattern = Regex("^[A-Za-z0-9._:-]{1,64}$")

    fun validId(value: String?) = value != null && requestPattern.matches(value)

    fun bytes(base64: String?, limit: Int): ByteArray? {
        if (base64 == null || base64.length > ((limit + 2L) / 3L) * 4L) return null
        return try {
            Base64.getDecoder().decode(base64).takeIf { it.size <= limit }
        } catch (_: IllegalArgumentException) { null }
    }

    fun fileName(raw: String?, mime: String): String? {
        val extension = fileTypes[mime] ?: return null
        if (raw != null && raw.length > 512) return null
        val clean = raw.orEmpty().replace(Regex("[^A-Za-z0-9._-]"), "_")
            .trim('.', '_', '-').take(100).ifEmpty { "ScanCam" }
        val stem = if (clean.endsWith(".$extension", ignoreCase = true)) clean.dropLast(extension.length + 1) else clean
        return "${stem.ifEmpty { "ScanCam" }}.$extension"
    }

    fun validPublicKey(value: String): Boolean = try {
        value.length in 1..16_384 && KeyFactory.getInstance("RSA")
            .generatePublic(X509EncodedKeySpec(Base64.getDecoder().decode(value))).algorithm == "RSA"
    } catch (_: Exception) { false }

    /** Play's signed purchase JSON is verified locally; server verification is a documented stronger option. */
    fun verifyPurchaseSignature(publicKey: String, data: String, signature: String): Boolean = try {
        if (publicKey.isBlank() || publicKey.length > 16_384 || data.length > 131_072 || signature.length > 16_384) false
        else {
            val key = KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(Base64.getDecoder().decode(publicKey)))
            Signature.getInstance("SHA1withRSA").run {
                initVerify(key)
                update(data.toByteArray(Charsets.UTF_8))
                verify(Base64.getDecoder().decode(signature))
            }
        }
    } catch (_: Exception) { false }
}
