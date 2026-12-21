package de.lambda9.ready2race.backend.health

import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.config.Config
import de.lambda9.tailwind.core.KIO
import io.ktor.server.routing.*

/** Was die Oberfläche über die Installation wissen muss, ohne Anmeldung. */
data class InstanceDto(
    /** Kennzeichnung der Installation (`INSTANCE_LABEL`), etwa „Testsystem“; `null` auf einem Echtsystem. */
    val label: String?,
)

/**
 * `GET /instance`: die Kennzeichnung der Installation (ADR-0135). Öffentlich, weil das Band auch auf der
 * Anmeldeseite und auf öffentlichen Seiten steht.
 */
fun Route.instance(config: Config) {
    get("/instance") {
        call.respondComprehension {
            KIO.ok(ApiResponse.Dto(InstanceDto(label = config.instanceLabel)))
        }
    }
}
