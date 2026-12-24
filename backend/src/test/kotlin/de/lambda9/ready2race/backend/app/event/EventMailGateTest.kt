package de.lambda9.ready2race.backend.app.event

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Sperrklinke zu ADR-0135: Mails, die wegen einer Veranstaltung entstehen, gehen durch
 * `EmailService.enqueueForEvent` – nur dort bleiben die einer Testveranstaltung liegen. Wer
 * `EmailService.enqueue` unmittelbar ruft, steht hier in der Liste, und in der Liste stehen nur
 * Konto-Mails ohne Veranstaltung (Registrierung, Passwort, Einladung, Verbindung Person–Konto).
 *
 * Eine neue Mail einer Veranstaltung ruft `enqueueForEvent`; eine neue Konto-Mail trägt ihre Datei hier ein.
 */
class EventMailGateTest {

    private val accountMails = setOf(
        "app/appuser/boundary/AppUserService.kt",
        "app/participantLink/boundary/ParticipantLinkService.kt",
        // Der Übernahme-Link eines Anbieters: Der Anbieter gehört der Plattform, nicht der Veranstaltung.
        "app/material/boundary/MaterialProviderClaimService.kt",
    )

    private val direct = Regex("""EmailService\s*\.\s*enqueue\s*\(""")

    @Test
    fun onlyAccountMailsBypassTheEventGate() {
        val root = File("src/main/kotlin/de/lambda9/ready2race/backend")
        assertTrue(root.isDirectory, "Quellverzeichnis nicht gefunden: ${root.absolutePath}")

        val callers = root.walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .filter { direct.containsMatchIn(it.readText()) }
            .map { it.relativeTo(root).invariantSeparatorsPath }
            .toSet()

        assertEquals(accountMails, callers, "EmailService.enqueue wird außerhalb der Konto-Mails unmittelbar gerufen")
    }
}
