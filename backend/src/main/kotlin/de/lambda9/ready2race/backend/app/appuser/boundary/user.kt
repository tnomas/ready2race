package de.lambda9.ready2race.backend.app.appuser.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext

import de.lambda9.ready2race.backend.app.appuser.entity.*
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competition.boundary.CompetitionService
import de.lambda9.ready2race.backend.app.task.boundary.TaskService
import de.lambda9.ready2race.backend.app.task.entity.TaskWithResponsibleUsersSort
import de.lambda9.ready2race.backend.app.workShift.boundary.WorkShiftService
import de.lambda9.ready2race.backend.app.workShift.entity.WorkShiftWithAssignedUsersSort
import de.lambda9.ready2race.backend.calls.requests.*
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.boolean
import de.lambda9.ready2race.backend.parsing.Parser.Companion.datetime
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import de.lambda9.tailwind.core.KIO
import io.ktor.server.application.*
import io.ktor.server.plugins.ratelimit.*
import io.ktor.server.routing.*
import java.util.UUID
import de.lambda9.ready2race.backend.plugins.rateLimitWithBodyKey

fun Route.user() {
    route("/user") {
        get {
            call.respondComprehension {
                val user = !authenticateAny(Privilege.ReadUserGlobal, Privilege.UpdateAppQrManagementGlobal)
                val noClub = !optionalQueryParam("noClub", boolean)

                // Regel 3 "nach oben ist dicht": nur wer UPDATE SYSTEM trägt, sieht auch die
                // Superadmin-Konten; für alle anderen blendet der View sie aus.
                if (user.hasPrivilege(Privilege.UpdateSystemGlobal)) {
                    val params = !pagination<EveryAppUserWithRolesSort>()
                    AppUserService.pageIncludingSuperadmins(params, noClub, user)
                } else {
                    val params = !pagination<AppUserWithRolesSort>()
                    AppUserService.page(params, noClub, user)
                }
            }
        }

        route("/{userId}") {
            get {
                call.respondComprehension {
                    val id = !pathParam("userId", uuid)
                    val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.USER)
                    if (OwnAccess.deniesSelf(user, scope, id)) {
                        KIO.fail(AuthError.PrivilegeMissing)
                    } else if (user.hasPrivilege(Privilege.UpdateSystemGlobal) || user.id == id) {
                        AppUserService.getIncludingSuperadmins(id)
                    } else {
                        AppUserService.get(id, user)
                    }
                }
            }

            put {
                call.respondComprehension {
                    val id = !pathParam("userId", uuid)
                    val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.USER)
                    val body = !receiveKIO(UpdateAppUserRequest.example)

                    AppUserService.update(body, scope, user, id)
                }
            }

            put("/materialProvider") {
                call.respondComprehension {
                    val id = !pathParam("userId", uuid)
                    val user = !authenticate(Privilege.UpdateUserGlobal)
                    val body = !receiveKIO(SetMaterialProviderRequest.example)

                    AppUserService.setMaterialProvider(id, body.materialProviderId, user)
                }
            }

            route("/task") {
                get {
                    call.respondComprehension {
                        val id = !pathParam("userId", uuid)
                        !authenticateOwnOrReadEvent(id)
                        val params = !pagination<TaskWithResponsibleUsersSort>()

                        TaskService.pageOpenForUser(params, id)
                    }
                }
            }

            route("/workshift") {
                get {
                    call.respondComprehension {
                        val id = !pathParam("userId", uuid)
                        !authenticateOwnOrReadEvent(id)
                        val params = !pagination<WorkShiftWithAssignedUsersSort>()
                        val timeFrom = !optionalQueryParam("timeFrom", datetime)
                        val timeTo = !optionalQueryParam("timeTo", datetime)

                        WorkShiftService.pageByUser(params, id, timeFrom, timeTo)
                    }
                }
            }
            route("/clubRepresentative/approval") {
                put {

                    call.respondComprehension {
                        val id = !pathParam("userId", uuid)
                        val (user, scope) = !authenticate(
                            Privilege.Action.UPDATE,
                            Privilege.Resource.CLUB
                        )
                        val approve = !queryParam("approve", boolean)

                        AppUserService.updateClubRepresentativeApproval(user, scope, id, approve)
                    }
                }
            }
        }

        route("/clubRepresentative/approval") {
            get {
                call.respondComprehension {
                    val user = !authenticate()
                    AppUserService.getOwnPendingClubRepresentativeApproval(user.id!!)
                }
            }
        }

        route("/registration") {
            post {
                call.respondComprehension {
                    !checkCaptcha()
                    val body = !receiveKIO(AppUserRegisterRequest.example)
                    !checkCallbackUrl(body.callbackUrl)
                    AppUserService.register(body)
                }
            }

            get {
                call.respondComprehension {
                    !authenticate(Privilege.ReadUserGlobal)
                    val params = !pagination<AppUserRegistrationSort>()
                    AppUserService.pageRegistrations(params)
                }
            }

            post("/verify") {
                call.respondComprehension {
                    val body = !receiveKIO(VerifyRegistrationRequest.example)
                    !checkCallbackUrl(body.callbackUrl)
                    AppUserService.verifyRegistration(body)
                }
            }

            get("/singleCompetitionSelfRegistrationsAvailable") {
                call.respondComprehension {
                    CompetitionService.getAnyAvailableForSelfRegistration()
                }
            }
        }

        route("invitation") {
            post {
                call.respondComprehension {
                    val user = !authenticate(Privilege.CreateUserGlobal)
                    val body = !receiveKIO(InviteRequest.example)
                    !checkCallbackUrl(body.callbackUrl)
                    AppUserService.invite(body, user)
                }
            }

            get {
                call.respondComprehension {
                    val user = !authenticate(Privilege.ReadUserGlobal)
                    val params = !pagination<AppUserInvitationWithRolesSort>()
                    AppUserService.pageInvitations(params, user)
                }
            }

            post("/confirm") {
                call.respondComprehension {
                    val user = !authenticate()
                    val body = !receiveKIO(ConfirmInvitationRequest.example)
                    AppUserService.confirmInvitation(body, user)
                }
            }

            post("/accept") {
                call.respondComprehension {
                    val body = !receiveKIO(AcceptInvitationRequest.example)
                    AppUserService.acceptInvitation(body)
                }
            }

            route("/{invitationId}") {

                delete {
                    call.respondComprehension {
                        !authenticate(Privilege.CreateUserGlobal)
                        val invitationId = !pathParam("invitationId", uuid)

                        AppUserService.deleteInvitation(invitationId)
                    }
                }

                put("/resend") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.CreateUserGlobal)
                        val invitationId = !pathParam("invitationId", uuid)
                        val body = !receiveKIO(ResendInvitationRequest.example)
                        !checkCallbackUrl(body.callbackUrl)

                        AppUserService.resendInvitation(body, invitationId, user)
                    }
                }
            }
        }
        route("/resetPassword") {
            rateLimitWithBodyKey(RateLimitName("resetPassword")) {
                post {
                    call.respondComprehension {
                        !checkCaptcha()
                        val body = !receiveKIO(PasswordResetInitRequest.example)
                        !checkCallbackUrl(body.callbackUrl)
                        AppUserService.initPasswordReset(body)
                    }
                }
            }

            put("/{passwordResetToken}") {
                call.respondComprehension {
                    val token = !pathParam("passwordResetToken")
                    val body = !receiveKIO(PasswordResetRequest.example)
                    AppUserService.resetPassword(token, body)
                }
            }
        }

        route("event/{eventId}") {
            get {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateAppQrManagementGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val params = !pagination<AppUserForEventSort>()

                    AppUserService.getAllAppUsersForEvent(eventId, params)
                }
            }
        }
    }
}

/**
 * Eigene Schichten und Aufgaben (Dashboard): Wer angemeldet ist, liest seine eigenen - ohne Recht
 * und ohne Veranstaltungs-Kontext, denn sie gehören ihm über alle Veranstaltungen. Vorher verlangte
 * die Route READ EVENT ohne Kontext, und ein Konto nur an einer Veranstaltung bekam 403
 * (Review A4, B1). Fremde Konten brauchen weiter READ EVENT im vollen Umfang (OWN = nur man selbst).
 */
private fun ApplicationCall.authenticateOwnOrReadEvent(userId: UUID): App<AuthError, Unit> = KIO.comprehension {
    val self = !authenticate()
    if (OwnAccess.isSelf(self, userId)) {
        KIO.unit
    } else {
        val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.EVENT)
        // Die Liste umfasst Schichten bzw. Aufgaben ALLER Veranstaltungen des fremden Kontos. READ
        // EVENT, das nur an einer Veranstaltung gilt (`?event=`), trägt das nicht - sonst liest ein
        // Helfer einer Regatta die Einsätze beliebiger Konten überall (Review der Korrekturrunde).
        val atEvent = (!requestContext()) is RequestContext.Event
        if (atEvent || OwnAccess.deniesSelf(user, scope, userId)) KIO.fail(AuthError.PrivilegeMissing) else KIO.unit
    }
}
