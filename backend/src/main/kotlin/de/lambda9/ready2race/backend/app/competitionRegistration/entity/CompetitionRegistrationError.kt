package de.lambda9.ready2race.backend.app.competitionRegistration.entity

import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import io.ktor.http.*

/** Jede Ablehnung trägt einen eigenen Fehlercode, damit die Oberfläche den Grund nennen kann (R-19). */
enum class CompetitionRegistrationError : ServiceError {
    RegistrationClosed,
    EventRegistrationNotFound,
    RegistrationInvalid,
    DuplicateParticipant,
    NotFound,
    RatingCategoryMissing,
    ParticipantOutOfAgeRestriction,
    RoundAlreadyExisting;

    override fun respond(): ApiError = when (this) {

        NotFound -> ApiError(
            status = HttpStatusCode.NotFound,
            message = "Registration not found"
        )

        RegistrationInvalid -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Invalid request",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_INVALID,
        )

        DuplicateParticipant -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Invalid request",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_DUPLICATE_PARTICIPANT,
        )

        EventRegistrationNotFound -> ApiError(
            status = HttpStatusCode.NotFound,
            message = "Event registration not found"
        )

        RegistrationClosed -> ApiError(
            status = HttpStatusCode.Forbidden,
            message = "Registration already closed",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_CLOSED,
        )

        RatingCategoryMissing -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "Rating category is missing. This competition requires a rating category.",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_RATING_CATEGORY_MISSING,
        )

        ParticipantOutOfAgeRestriction -> ApiError(
            status = HttpStatusCode.BadRequest,
            message = "A participant is outside of the age restriction of the rating category",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_AGE_RESTRICTION,
        )

        RoundAlreadyExisting -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "A round has already been created.",
            errorCode = ErrorCode.COMPETITION_REGISTRATION_ROUND_EXISTING,
        )
    }
}