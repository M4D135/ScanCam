package fr.estrasse.scancam

import java.security.KeyPairGenerator
import java.security.Signature
import java.util.Base64
import org.junit.Assert.*
import org.junit.Test

class CommercialProtocolTest {
    @Test fun requestIdentityAndFileBoundaries() {
        assertTrue(CommercialProtocol.validId("sc-1234:request.1"))
        for (id in listOf("", "../request", "a b", "a\n", "é", "x".repeat(65))) assertFalse(CommercialProtocol.validId(id))
        assertNull(CommercialProtocol.bytes("!!!!", 4))
        assertNull(CommercialProtocol.bytes(Base64.getEncoder().encodeToString(ByteArray(5)), 4))
        assertArrayEquals(byteArrayOf(0, 1, -1), CommercialProtocol.bytes("AAH/", 3))
        assertEquals("ScanCam.xlsx", CommercialProtocol.fileName("../../", CommercialProtocol.XLSX))
        assertFalse(CommercialProtocol.fileName("../export.xlsx", CommercialProtocol.XLSX)!!.contains('/'))
        assertNull(CommercialProtocol.fileName("payload.html", "text/html"))
    }

    @Test fun aPurchaseRequiresTheConfiguredKeyAndUnmodifiedContent() {
        val generator = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }
        val pair = generator.generateKeyPair()
        val publicKey = Base64.getEncoder().encodeToString(pair.public.encoded)
        val data = "{\"productId\":\"scancam_unlock\",\"purchaseState\":0}"
        val signature = Signature.getInstance("SHA1withRSA").run {
            initSign(pair.private); update(data.toByteArray(Charsets.UTF_8)); Base64.getEncoder().encodeToString(sign())
        }
        assertTrue(CommercialProtocol.verifyPurchaseSignature(publicKey, data, signature))
        assertFalse(CommercialProtocol.verifyPurchaseSignature(publicKey, data + " ", signature))
        assertFalse(CommercialProtocol.verifyPurchaseSignature("", data, signature))
        assertFalse(CommercialProtocol.verifyPurchaseSignature(publicKey, data, "not-a-signature"))
    }
}
