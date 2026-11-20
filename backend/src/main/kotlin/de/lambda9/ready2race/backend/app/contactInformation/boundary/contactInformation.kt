package de.lambda9.ready2race.backend.app.contactInformation.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.contactInformation.entity.AssignContactInformationRequest
import de.lambda9.ready2race.backend.app.contactInformation.entity.ContactInformationRequest
import de.lambda9.ready2race.backend.app.contactInformation.entity.ContactInformationSort
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.authenticateIn
import de.lambda9.ready2race.backend.calls.requests.optionalQueryParam
import de.lambda9.ready2race.backend.calls.requests.pagination
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.Route
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route

fun Route.contactInformation() {

    route("/assignedContact") {

        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.ReadInvoiceGlobal)
                val event = !optionalQueryParam("event", uuid)
                ContactInformationService.getAssigned(event)
            }
        }

        put {
            call.respondComprehension {
                val payload = !receiveKIO(AssignContactInformationRequest.example)
                // Veranstaltung und Kontakt stehen im Rumpf: dort prüfen (ADR-0115).
                // Mit Veranstaltung die Kasse der Veranstaltung, ohne die Vorgabe des Ausrichters (ADR-0117).
                val privilege = if (payload.event != null) Privilege.UpdateInvoiceGlobal else Privilege.UpdateTemplateGlobal
                val user = !authenticateIn(privilege, "event" to payload.event, "contactId" to payload.contact)
                ContactInformationService.assignContact(payload, user.id!!)
            }
        }

    }

    route("/contact") {

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateTemplateGlobal)
                val payload = !receiveKIO(ContactInformationRequest.example)
                ContactInformationService.addContact(payload, user.id!!)
            }
        }

        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.ReadInvoiceGlobal)
                val params = !pagination<ContactInformationSort>()
                ContactInformationService.page(params)
            }
        }

        route("/{contactId}") {

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("contactId", uuid)
                    val payload = !receiveKIO(ContactInformationRequest.example)
                    ContactInformationService.updateContact(id, payload, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("contactId", uuid)
                    ContactInformationService.deleteContact(id)
                }
            }

        }

    }

}