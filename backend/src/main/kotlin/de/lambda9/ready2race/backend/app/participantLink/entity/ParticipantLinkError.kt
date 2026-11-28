package de.lambda9.ready2race.backend.app.participantLink.entity

import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import io.ktor.http.*

/** Fehler der Verbindung Person–Konto (ADR-0129). */
sealed interface ParticipantLinkError : ServiceError {

    /** Person gibt es nicht oder nicht in diesem Verein (Stammverein). */
    data object ParticipantNotFound : ParticipantLinkError

    /**
     * Einladung unbekannt, abgelaufen oder schon eingelöst, bzw. keine eigene aktive Verbindung: eine
     * Antwort für alle Fälle, damit der Weg nicht verrät, welche Tokens oder Verbindungen es gibt.
     */
    data object NotFound : ParticipantLinkError

    data object EmailMissing : ParticipantLinkError

    data object AlreadyLinked : ParticipantLinkError

    data object AccountAlreadyLinkedInClub : ParticipantLinkError

    override fun respond(): ApiError = when (this) {
        ParticipantNotFound -> ApiError(status = HttpStatusCode.NotFound, message = "Participant not found")
        NotFound -> ApiError(status = HttpStatusCode.NotFound, message = "Link or invitation not found")
        EmailMissing -> ApiError(
            status = HttpStatusCode.UnprocessableEntity,
            message = "Participant has no email address",
            errorCode = ErrorCode.PARTICIPANT_EMAIL_MISSING,
        )
        AlreadyLinked -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "Participant is already linked to an account",
            errorCode = ErrorCode.PARTICIPANT_ALREADY_LINKED,
        )
        AccountAlreadyLinkedInClub -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "Account is already linked to another participant of this club",
            errorCode = ErrorCode.ACCOUNT_ALREADY_LINKED_IN_CLUB,
        )
    }
}
