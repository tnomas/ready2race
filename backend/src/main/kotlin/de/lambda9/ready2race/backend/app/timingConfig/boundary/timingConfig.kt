package de.lambda9.ready2race.backend.app.timingConfig.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.timingConfig.entity.EventTimingConfigRequest
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.requests.requireInContext
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

/** Die Zeitnahme-Einstellungen der Veranstaltung - unterhalb der Event-Route zu mounten. */
fun Route.eventTimingConfig() {
    route("/timing-config") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadEventGlobal)
                val eventId = !pathParam("eventId", uuid)

                TimingConfigService.getEventTimingConfig(eventId)
            }
        }
        put {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateTimingGlobal)
                val eventId = !pathParam("eventId", uuid)

                val body = !receiveKIO(EventTimingConfigRequest.example)
                // Startlisten- und Importformat gehören dem Ausrichter der Veranstaltung (ADR-0115).
                !requireInContext("startListConfigId" to body.startlistConfig, "matchResultImportConfigId" to body.resultImportConfig)
                TimingConfigService.updateEventTimingConfig(
                    eventId = eventId,
                    userId = user.id!!,
                    request = body,
                )
            }
        }
    }
}
