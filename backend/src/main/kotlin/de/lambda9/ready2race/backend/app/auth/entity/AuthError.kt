package de.lambda9.ready2race.backend.app.auth.entity

import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.calls.responses.ApiError
import io.ktor.http.*

enum class AuthError : ServiceError {

    CredentialsIncorrect,
    TokenInvalid,
    PrivilegeMissing,

    /**
     * Die Objekte einer Anfrage gehören nicht zusammen (z. B. ein Wettkampf einer anderen
     * Veranstaltung unter `/event/{eventId}`) oder die Kopfzeile `X-Organizer` widerspricht ihnen.
     * Antwortet wie ein fehlendes Objekt.
     */
    ContextMismatch,

    /**
     * Für die Anfrage ist kein Ausrichter bestimmbar (weder Objekt, Kopfzeile `X-Organizer`, eindeutige
     * Zuweisungen noch ein einziger Ausrichter der Installation), sie braucht aber einen (ADR-0123).
     */
    OrganizerRequired;

    override fun respond(): ApiError = when (this) {
        CredentialsIncorrect -> ApiError(status = HttpStatusCode.Unauthorized, message = "Incorrect credentials")
        TokenInvalid -> ApiError(status = HttpStatusCode.Unauthorized, message = "Invalid session token")
        PrivilegeMissing -> ApiError(
            status = HttpStatusCode.Forbidden,
            message = "Missing privilege",
        )
        ContextMismatch -> ApiError(
            status = HttpStatusCode.NotFound,
            message = "Object not found in this context",
        )
        OrganizerRequired -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Organizer required: send the X-Organizer header",
            errorCode = ErrorCode.ORGANIZER_REQUIRED,
        )
    }
}