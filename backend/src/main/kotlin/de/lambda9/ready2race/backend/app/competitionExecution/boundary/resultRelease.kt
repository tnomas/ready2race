package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

/**
 * Freigabe über die ganze Veranstaltung (ADR-0122): was wartet, und alles auf einmal freigeben.
 * Die Freigabe je Lauf bleibt an der Durchführung (`…/competitionExecution/{id}/release`).
 */
fun Route.resultRelease() {
    route("/event/{eventId}/resultRelease") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadResultGlobal)
                val eventId = !pathParam("eventId", uuid)
                ResultReleaseService.pending(eventId)
            }
        }
        put {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateResultGlobal)
                val eventId = !pathParam("eventId", uuid)
                ResultReleaseService.releaseAll(eventId, user.id!!)
            }
        }
    }
}
