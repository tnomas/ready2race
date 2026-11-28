package de.lambda9.ready2race.backend.app.email.entity

import java.util.UUID

/**
 * In wessen Namen eine Mail geht (ADR-0126). Die technische Absenderadresse ist immer die der
 * Installation (SMTP-Konto); ein Ausrichter setzt nur Absendername und Antwortadresse.
 */
sealed interface MailSender {
    /** Der Ausrichter der Anfrage bzw. des Jobs (`OrganizerContext.ofRequestOrNull`) - die Vorgabe. */
    data object OfRequest : MailSender

    /** Ein bestimmter Ausrichter, wenn kein geprüfter Kontext ihn trägt (Hintergrundjobs). */
    data class Organizer(val id: UUID) : MailSender

    /** Konto-Mails der Plattform (Registrierung, Passwort, Vereinsfreigabe): immer der Absender der Installation. */
    data object Platform : MailSender
}

/** Absendername und Antwortadresse einer Mail; `null` = wie die Installation. */
data class MailSenderValues(val name: String?, val replyTo: String?) {
    companion object {
        val installation = MailSenderValues(null, null)
    }
}
