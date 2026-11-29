package de.lambda9.ready2race.backend.app.qrCodeApp

import de.lambda9.ready2race.backend.app.qrCodeApp.entity.QrCodeUpdateDto
import de.lambda9.ready2race.backend.validation.ValidationResult
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals

/**
 * Befund D-7 (Regatta-Durchlauf 29.11.): „QR Code Wert bearbeiten“ speicherte freien Text, den die
 * Helfer-App beim Scannen nie findet – sie liest aus jedem Band-Code eine Kennung (UUID). Der Server
 * nimmt deshalb nur noch eine UUID an, für Personen wie für Konten.
 */
class QrCodeUpdateDtoTest {

    private fun participant(code: String) =
        QrCodeUpdateDto.QrCodeParticipantUpdate(UUID.randomUUID(), code, UUID.randomUUID())

    private fun appUser(code: String) =
        QrCodeUpdateDto.QrCodeAppuserUpdate(UUID.randomUUID(), code, UUID.randomUUID())

    @Test
    fun `eine Kennung ist ein gueltiger Code`() {
        val code = UUID.randomUUID().toString()
        assertEquals(ValidationResult.Valid, participant(code).validate())
        assertEquals(ValidationResult.Valid, appUser(code).validate())
    }

    @Test
    fun `freier Text oder leer wird abgewiesen`() {
        listOf("D3MERLE2911", "", "  ", "https://x.invalid/${UUID.randomUUID()}").forEach { code ->
            assertNotEquals(ValidationResult.Valid, participant(code).validate(), code)
            assertNotEquals(ValidationResult.Valid, appUser(code).validate(), code)
        }
    }
}
