package fr.estrasse.scancam

import android.view.KeyEvent
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class HostProtocolTest {

    @Test
    fun forwardsOnlyTheScannerButtons() {
        assertEquals("AudioVolumeUp", HostProtocol.webKeyFor(KeyEvent.KEYCODE_VOLUME_UP))
        assertEquals("AudioVolumeDown", HostProtocol.webKeyFor(KeyEvent.KEYCODE_VOLUME_DOWN))
        assertEquals("Camera", HostProtocol.webKeyFor(KeyEvent.KEYCODE_CAMERA))
        for (code in listOf(KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_VOLUME_MUTE,
                KeyEvent.KEYCODE_POWER, KeyEvent.KEYCODE_A, KeyEvent.KEYCODE_FOCUS, KeyEvent.KEYCODE_HEADSETHOOK)) {
            assertNull("touche $code", HostProtocol.webKeyFor(code))
        }
        val mapped = listOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_CAMERA)
            .mapNotNull(HostProtocol::webKeyFor).toSet()
        assertEquals(HostProtocol.FORWARDED_KEYS, mapped)
    }

    @Test
    fun recognisesOnlyTheAppOrigin() {
        assertTrue(HostProtocol.isAppOrigin("https://appassets.androidplatform.net"))
        assertTrue(HostProtocol.isAppOrigin("https://appassets.androidplatform.net/"))
        for (origin in listOf(null, "", "null", "http://appassets.androidplatform.net",
                "https://appassets.androidplatform.net.example.org", "https://example.org", "file://")) {
            assertFalse("origine $origin", HostProtocol.isAppOrigin(origin))
        }
        assertEquals("https://appassets.androidplatform.net/assets/index.html", HostProtocol.START_URL)
    }

    @Test
    fun opensOnlyPlainWebLinks() {
        assertEquals("https://example.org/a?b=1#c", HostProtocol.safeExternalUrl("https://example.org/a?b=1#c"))
        assertEquals("http://example.org/", HostProtocol.safeExternalUrl("http://example.org/"))
        assertEquals("HTTPS://xn--exmple-cua.fr/", HostProtocol.safeExternalUrl("HTTPS://xn--exmple-cua.fr/"))
        for (url in listOf(null, "", "javascript:alert(1)", "intent://scan/#Intent;scheme=zxing;end",
                "file:///sdcard/a.html", "content://media/external/1", "data:text/html,x",
                "https://user:secret@example.org/", "https://exa mple.org/", "https://example.org/\n",
                "https:///chemin", "ftp://example.org/", "https://example.org\\@evil.example/",
                "https://example.org/" + "a".repeat(5000))) {
            assertNull("lien $url", HostProtocol.safeExternalUrl(url))
        }
    }

    @Test
    fun buildsPlainCsvNames() {
        assertEquals("ScanCam-2026-12-03.csv", HostProtocol.csvFileName("ScanCam-2026-12-03.csv"))
        assertEquals("ScanCam-2026-12-03-selection.csv", HostProtocol.csvFileName("ScanCam-2026-12-03-selection.csv"))
        assertEquals("etc_passwd.csv", HostProtocol.csvFileName("../../etc/passwd"))
        assertEquals("rapport__t.csv", HostProtocol.csvFileName("rapport été.csv"))
        assertEquals("ScanCam.csv", HostProtocol.csvFileName(null))
        assertEquals("ScanCam.csv", HostProtocol.csvFileName("..."))
        assertEquals(84, HostProtocol.csvFileName("x".repeat(500)).length)
    }

    @Test
    fun readsPageColours() {
        val page = 0xFF0D121E.toInt()
        assertEquals(page, HostProtocol.parseCssColor("#0d121e"))
        assertEquals(0xFFFFFFFF.toInt(), HostProtocol.parseCssColor(" #FFF "))
        assertEquals(0xFF161E2E.toInt(), HostProtocol.parseCssColor("rgb(22, 30, 46)"))
        // getComputedStyle of the mobile navigation bar: 98 % opaque over the page.
        assertEquals(0xFF161E2E.toInt(), HostProtocol.parseCssColor("rgba(22, 30, 46, 0.98)", page))
        assertEquals(page, HostProtocol.parseCssColor("rgba(255, 255, 255, 0)", page))
        assertEquals(0xFF808080.toInt(), HostProtocol.parseCssColor("rgb(128 128 128 / 100%)"))
        for (value in listOf(null, "", "red", "#12", "#1234567", "rgb(300, 0, 0)", "rgba(0, 0, 0, 2)",
                "rgb(a, b, c)", "url(x)", "#" + "0".repeat(80))) {
            assertNull("couleur $value", HostProtocol.parseCssColor(value))
        }
    }

    @Test
    fun vibrationsDifferForANewCodeARepeatAndAMiss() {
        assertArrayEquals(longArrayOf(0, 45), HostProtocol.vibrationFor("new"))
        assertArrayEquals(longArrayOf(0, 30, 70, 30), HostProtocol.vibrationFor("repeat"))
        assertArrayEquals(longArrayOf(0, 250), HostProtocol.vibrationFor("miss"))
        assertArrayEquals(HostProtocol.vibrationFor("new"), HostProtocol.vibrationFor(""))
        assertArrayEquals(HostProtocol.vibrationFor("new"), HostProtocol.vibrationFor(null))
        assertArrayEquals(HostProtocol.vibrationFor("new"), HostProtocol.vibrationFor("inconnu"))
    }

    @Test
    fun csvImportsOpenTheDocumentPickerAndImagesThePhotoPicker() {
        assertNull(HostProtocol.documentTypes(arrayOf("image/*")))
        assertNull(HostProtocol.documentTypes(arrayOf("")))
        assertNull(HostProtocol.documentTypes(null))
        val csv = HostProtocol.documentTypes(arrayOf(".csv,text/csv,text/comma-separated-values,text/plain"))!!
        assertTrue(csv.contains("text/csv") && csv.contains("text/plain") && csv.contains("application/vnd.ms-excel"))
        assertEquals(csv.toSet().size, csv.size)
        assertArrayEquals(arrayOf("*/*"), HostProtocol.documentTypes(arrayOf(".xyz")))
        assertArrayEquals(arrayOf("application/json"), HostProtocol.documentTypes(arrayOf("application/json")))
    }
}
