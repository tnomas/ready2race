package de.lambda9.ready2race.backend.app.bankAccount.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.bankAccount.entity.AssignBankAccountRequest
import de.lambda9.ready2race.backend.app.bankAccount.entity.BankAccountRequest
import de.lambda9.ready2race.backend.app.bankAccount.entity.BankAccountSort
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

fun Route.bankAccount() {

    route("/assignedBankAccount") {
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.ReadInvoiceGlobal)
                val event = !optionalQueryParam("event", uuid)
                BankAccountService.getAssigned(event)
            }
        }
        put {
            call.respondComprehension {
                val payload = !receiveKIO(AssignBankAccountRequest.example)
                // Veranstaltung und Bankverbindung stehen im Rumpf: dort prüfen (ADR-0115). Mit
                // Veranstaltung ist es die Kasse der Veranstaltung, ohne die Vorgabe des Ausrichters
                // (Katalog, nur beim Ausrichter; ADR-0117).
                val privilege = if (payload.event != null) Privilege.UpdateInvoiceGlobal else Privilege.UpdateTemplateGlobal
                val user = !authenticateIn(privilege, "event" to payload.event, "bankAccountId" to payload.bankAccount)
                BankAccountService.assignAccount(payload, user.id!!)
            }
        }
    }

    route("/bankAccount") {

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateTemplateGlobal)
                val payload = !receiveKIO(BankAccountRequest.example)
                BankAccountService.addAccount(payload, user.id!!)
            }
        }

        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateInvoiceGlobal, Privilege.ReadInvoiceGlobal)
                val params = !pagination<BankAccountSort>()
                BankAccountService.page(params)
            }
        }

        route("/{bankAccountId}") {

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("bankAccountId", uuid)
                    val payload = !receiveKIO(BankAccountRequest.example)
                    BankAccountService.updateAccount(id, payload, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("bankAccountId", uuid)
                    BankAccountService.deleteAccount(id)
                }
            }
        }
    }
}