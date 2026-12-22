package de.lambda9.ready2race.backend.app.event.entity

import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import io.ktor.http.*

enum class EventError : ServiceError {
    NotFound,
    ChallengeResultTypeNotAllowed,
    NoChallengeResultTypeProvided,

    /** Eine Testveranstaltung wird nie veröffentlicht und erzeugt keine Rechnungen (ADR-0135). */
    TestEvent,

    /** Eine echte Veranstaltung mit Meldungen wird nicht gelöscht (ADR-0135). */
    HasRegistrations,

    /** Meldungen reisen nur in eine Testveranstaltung mit (ADR-0135). */
    RegistrationsOnlyIntoTestEvent,

    /** Ein gewählter Teil der Kopie braucht einen anderen, der nicht gewählt ist (ADR-0141). */
    CopyPartDependency,

    /** Ein gewählter Teil besteht aus Terminen, die Kopie soll aber keine tragen (ADR-0141). */
    CopyPartNeedsDates;

    override fun respond(): ApiError = when (this) {
        NotFound -> ApiError(status = HttpStatusCode.NotFound, message = "Event not found")
        ChallengeResultTypeNotAllowed -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "The challenge result type is not allowed in non-challenge events"
        )

        NoChallengeResultTypeProvided -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Challenge result type was not provided but is necessary for challenge events"
        )

        TestEvent -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "A test event is never published and produces no invoices",
            errorCode = ErrorCode.EVENT_IS_TEST,
        )

        HasRegistrations -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "An event with registrations cannot be deleted",
            errorCode = ErrorCode.EVENT_HAS_REGISTRATIONS,
        )

        RegistrationsOnlyIntoTestEvent -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Registrations are only copied into a test event",
        )

        CopyPartDependency -> ApiError(
            status = HttpStatusCode.UnprocessableEntity,
            message = "A selected part of the copy requires another part that is not selected",
            errorCode = ErrorCode.EVENT_COPY_PART_DEPENDENCY,
        )

        CopyPartNeedsDates -> ApiError(
            status = HttpStatusCode.UnprocessableEntity,
            message = "A selected part of the copy consists of dates, but the copy is to carry none",
            errorCode = ErrorCode.EVENT_COPY_PART_NEEDS_DATES,
        )
    }
}