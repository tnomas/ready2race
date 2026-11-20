package de.lambda9.ready2race.backend.app.competitionSetup.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionSetup.entity.CompetitionSetupDto
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*
import java.util.*

/**
 * Rundenstruktur eines Wettkampfs (`competitionId`, Planung der Veranstaltung) oder einer
 * Wettkampf-Vorlage (`competitionTemplateId`, Katalog des Ausrichters). Die Rechte folgen dem
 * Besitzer (ADR-0117): Planung schreibt UPDATE COMPETITION und liest READ EVENT, die Vorlage schreibt
 * UPDATE TEMPLATE (nur beim Ausrichter) und liest wie jeder Katalog der Planung.
 */
fun Route.competitionSetup(pathParamKey: String) {
    val ofTemplate = pathParamKey == "competitionTemplateId"
    route("/competitionSetup") {
        put {
            call.respondComprehension {
                val user = !authenticate(if (ofTemplate) Privilege.UpdateTemplateGlobal else Privilege.UpdateCompetitionGlobal)
                val key = !pathParam(pathParamKey, uuid)

                val body = !receiveKIO(CompetitionSetupDto.example)
                CompetitionSetupService.updateCompetitionSetup(body, user.id!!, key)

            }
        }

        get {
            call.respondComprehension {
                if (ofTemplate) {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateCompetitionGlobal)
                } else {
                    !authenticate(Privilege.ReadEventGlobal)
                }
                val key = !pathParam(pathParamKey, uuid)

                CompetitionSetupService.getCompetitionSetup(key)
            }
        }
    }
}