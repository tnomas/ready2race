package de.lambda9.ready2race.backend.app.competitionRegistration

import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationError
import kotlin.test.Test
import kotlin.test.assertNotNull

/**
 * R-19: Jede Ablehnung einer Wettkampfmeldung außer „nicht gefunden“ trägt einen eigenen
 * Fehlercode - die Oberfläche nennt damit den Grund statt „Anmeldung nicht aktualisiert“.
 */
class CompetitionRegistrationErrorCodeTest {

    @Test
    fun everyRejectionHasItsOwnCode() {
        val withCode = CompetitionRegistrationError.entries
            .filterNot { it == CompetitionRegistrationError.NotFound || it == CompetitionRegistrationError.EventRegistrationNotFound }
        withCode.forEach { assertNotNull(it.respond().errorCode, "$it ohne Fehlercode") }
        assert(withCode.map { it.respond().errorCode }.toSet().size == withCode.size) { "Codes doppelt vergeben" }
    }
}
