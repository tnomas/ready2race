package de.lambda9.ready2race.backend.app.eventRegistration.boundary

import java.util.UUID

/**
 * Für welchen Verein eine Anfrage an den Meldeassistenten gilt (`?clubId=`), ohne Datenbank.
 *
 * Vereine melden für sich (CREATE REGISTRATION, OWN), das Regattabüro für jeden Verein (UPDATE
 * REGISTRATION im Kontext der Veranstaltung). Die Routen fragen nur diese Stelle.
 */
object RegisterForClubLogic {

    sealed interface Decision {
        /** Es wird für [club] gemeldet; `null` heißt: Konto ohne Verein und ohne Angabe. */
        data class For(val club: UUID?) : Decision

        /** Fremder Verein ohne das Recht des Regattabüros, oder gar kein Melderecht. */
        data object Refused : Decision
    }

    /**
     * [requested] ist `?clubId=`, [own] der Verein des Kontos. [mayOwn]: das Konto darf für seinen
     * Verein melden; [mayOffice]: es hält UPDATE REGISTRATION im Kontext der Veranstaltung.
     *
     * Das Büro darf jeden Verein nennen - auch den eigenen des Kontos: Wer im Büro sitzt und
     * zugleich einem Verein angehört, braucht dafür kein zweites Recht.
     */
    fun actingClub(requested: UUID?, own: UUID?, mayOwn: Boolean, mayOffice: Boolean): Decision = when {
        requested != null && mayOffice -> Decision.For(requested)
        requested != null && requested != own -> Decision.Refused
        mayOwn -> Decision.For(own)
        else -> Decision.Refused
    }
}
