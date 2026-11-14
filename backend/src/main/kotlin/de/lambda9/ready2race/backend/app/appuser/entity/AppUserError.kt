package de.lambda9.ready2race.backend.app.appuser.entity

import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import io.ktor.http.*

enum class AppUserError : ServiceError {

    EmailAlreadyInUse,
    NotFound,
    RegistrationNotFound,
    InvitationNotFound,
    PasswordResetNotFound,
    ClubNameAlreadyExists,
    ClubRepresentativeCanNotBeApproved,

    /** Die Einladung gilt einem bestehenden Konto: annehmen heißt dort angemeldet bestätigen. */
    InvitationForExistingAccount,

    /** Die Zuweisung gehört nicht zum Kontext der Route. */
    AssignmentNotFound;

    override fun respond(): ApiError = when (this) {
        EmailAlreadyInUse ->
            ApiError(
                status = HttpStatusCode.Conflict,
                message = "Email already in use",
                errorCode = ErrorCode.EMAIL_IN_USE
            )

        NotFound ->
            ApiError(
                status = HttpStatusCode.NotFound,
                message = "User not found",
            )

        RegistrationNotFound ->
            ApiError(
                status = HttpStatusCode.NotFound,
                message = "Registration not found",
            )

        InvitationNotFound ->
            ApiError(
                status = HttpStatusCode.NotFound,
                message = "Invitation not found",
            )

        PasswordResetNotFound ->
            ApiError(
                status = HttpStatusCode.NotFound,
                message = "Reset password request not found",
            )

        ClubNameAlreadyExists ->
            ApiError(
                status = HttpStatusCode.Conflict,
                message = "Club name already exists",
                errorCode = ErrorCode.CLUB_NAME_ALREADY_EXISTS
            )

        InvitationForExistingAccount ->
            ApiError(
                status = HttpStatusCode.Conflict,
                message = "Invitation is for an existing account; confirm it while logged in",
            )

        AssignmentNotFound ->
            ApiError(
                status = HttpStatusCode.NotFound,
                message = "Role assignment not found",
            )

        ClubRepresentativeCanNotBeApproved ->
            ApiError(
                status = HttpStatusCode.BadRequest,
                message = "The user can not be approved as a club representative",
            )
    }
}