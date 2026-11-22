package de.lambda9.ready2race.backend.app.appuser.boundary

import de.lambda9.ready2race.backend.app.appuser.entity.AssignRoleRequest
import de.lambda9.ready2race.backend.app.appuser.entity.InviteRequest
import de.lambda9.ready2race.backend.app.appuser.entity.ResendInvitationRequest
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.calls.requests.*
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

/**
 * Team einer Veranstaltung und eines Ausrichters (ADR-0115, Design 6.3). Der Kontext steht im Pfad;
 * die zentrale Prüfung löst ihn auf und prüft STAFF dort. Oberfläche: Stufe C2.
 */
fun Route.staff() {
    route("/event/{eventId}/staff") { staffRoutes() }
    route("/organizer/{organizerId}/staff") { staffRoutes() }
}

private fun Route.staffRoutes() {
    get {
        call.respondComprehension {
            !authenticate(Privilege.ReadStaffGlobal)
            StaffService.list(!requestContext())
        }
    }

    post {
        call.respondComprehension {
            val user = !authenticate(Privilege.UpdateStaffGlobal)
            val context = !requestContext()
            val body = !receiveKIO(AssignRoleRequest.example)
            StaffService.assign(body, user, context)
        }
    }

    delete("/{assignmentId}") {
        call.respondComprehension {
            val user = !authenticate(Privilege.UpdateStaffGlobal)
            val context = !requestContext()
            val id = !pathParam("assignmentId", uuid)
            StaffService.remove(id, user, context)
        }
    }

    // Einladen in Rollen dieses Kontexts: braucht STAFF hier, nicht CREATE USER der Plattform
    // (Rechtekonzept 7.2).
    post("/invitation") {
        call.respondComprehension {
            val user = !authenticate(Privilege.UpdateStaffGlobal)
            val context = !requestContext()
            val body = !receiveKIO(InviteRequest.example)
            !checkCallbackUrl(body.callbackUrl)
            AppUserService.invite(body, user, context)
        }
    }

    // Offene Einladungen dieses Kontexts: sehen mit READ STAFF, zurückziehen und erneut senden mit
    // UPDATE STAFF – nicht CREATE/READ USER der Plattform (Restposten 22.11.).
    get("/invitation") {
        call.respondComprehension {
            !authenticate(Privilege.ReadStaffGlobal)
            StaffService.listInvitations(!requestContext())
        }
    }

    delete("/invitation/{invitationId}") {
        call.respondComprehension {
            !authenticate(Privilege.UpdateStaffGlobal)
            val context = !requestContext()
            val id = !pathParam("invitationId", uuid)
            StaffService.deleteInvitation(id, context)
        }
    }

    put("/invitation/{invitationId}/resend") {
        call.respondComprehension {
            val user = !authenticate(Privilege.UpdateStaffGlobal)
            val context = !requestContext()
            val id = !pathParam("invitationId", uuid)
            val body = !receiveKIO(ResendInvitationRequest.example)
            !checkCallbackUrl(body.callbackUrl)
            StaffService.resendInvitation(body, id, user, context)
        }
    }
}
