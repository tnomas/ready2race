package de.lambda9.ready2race.backend.app.eventDocumentType.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.eventDocumentType.entity.EventDocumentTypeRequest
import de.lambda9.ready2race.backend.app.eventDocumentType.entity.EventDocumentTypeSort
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.pagination
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

fun Route.eventDocumentType() {
    route("/eventDocumentType") {

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateTemplateGlobal)

                val body = !receiveKIO(EventDocumentTypeRequest.example)
                EventDocumentTypeService.addDocumentType(body, user.id!!)
            }
        }

        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateEventGlobal)
                val params = !pagination<EventDocumentTypeSort>()
                EventDocumentTypeService.page(params)
            }
        }

        route("/{eventDocumentTypeId}") {

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("eventDocumentTypeId", uuid)

                    val body = !receiveKIO(EventDocumentTypeRequest.example)
                    EventDocumentTypeService.updateDocumentType(id, body, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("eventDocumentTypeId", uuid)
                    EventDocumentTypeService.deleteDocumentType(id)
                }
            }

        }
    }
}