package de.lambda9.ready2race.backend.app.organizer.boundary

import de.lambda9.ready2race.backend.app.appuser.boundary.PlatformAssignmentService
import de.lambda9.ready2race.backend.app.appuser.entity.DemoteAssignmentRequest
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.organizer.entity.CreateOrganizerRequest
import de.lambda9.ready2race.backend.app.organizer.entity.UpdatePlatformOrganizerRequest
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.checkCallbackUrl
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

/**
 * Bereich „Plattform“ (ADR-0127): Ausrichter anlegen und pflegen, plattformweite Zuweisungen herabstufen.
 * READ/UPDATE ADMINISTRATION wirken nur aus Zuweisungen ohne Kontext - eine Leitung eines Ausrichters
 * erreicht hier nichts, auch nicht mit dessen Kennung im Pfad.
 */
fun Route.platform() {
    route("/platform/organizer") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadAdministrationConfigGlobal)
                PlatformOrganizerService.list()
            }
        }

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateAdministrationConfigGlobal)
                val body = !receiveKIO(CreateOrganizerRequest.example)
                body.leadInvitation?.let { !call.checkCallbackUrl(it.callbackUrl) }
                PlatformOrganizerService.create(body, user)
            }
        }

        put("/{organizerId}") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateAdministrationConfigGlobal)
                val id = !pathParam("organizerId", uuid)
                val body = !receiveKIO(UpdatePlatformOrganizerRequest.example)
                PlatformOrganizerService.update(id, body, user.id!!)
            }
        }
    }

    // Plattformweite Zuweisungen (Konten mit Zuweisung ohne Kontext) und ihr Herabstufen auf einen Ausrichter.
    route("/platform/assignment") {
        get {
            call.respondComprehension {
                val user = !authenticate(Privilege.ReadAdministrationConfigGlobal)
                PlatformAssignmentService.list(user)
            }
        }

        post("/{assignmentId}/demote") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateAdministrationConfigGlobal)
                val id = !pathParam("assignmentId", uuid)
                val body = !receiveKIO(DemoteAssignmentRequest.example)
                PlatformAssignmentService.demote(id, body, user)
            }
        }
    }
}
