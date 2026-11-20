package de.lambda9.ready2race.backend.app.competitionTemplate.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionProperties.entity.CompetitionPropertiesRequest
import de.lambda9.ready2race.backend.app.competitionProperties.boundary.contextObjects
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.competitionSetup
import de.lambda9.ready2race.backend.app.competitionTemplate.entity.CompetitionTemplateWithPropertiesSort
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.pagination
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.requests.requireInContext
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

fun Route.competitionTemplate() {
    route("/competitionTemplate") {
        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateTemplateGlobal)

                val body = !receiveKIO(CompetitionPropertiesRequest.example)
                // Objekte im Rumpf gehören zum Kontext der Anfrage (ADR-0115).
                !requireInContext(*body.contextObjects())
                CompetitionTemplateService.addCompetitionTemplate(body, user.id!!)
            }
        }
        get {
            call.respondComprehension {
                !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateCompetitionGlobal)
                val params = !pagination<CompetitionTemplateWithPropertiesSort>()

                CompetitionTemplateService.page(params)
            }
        }

        route("/{competitionTemplateId}") {
            get {
                call.respondComprehension {
                    !authenticateAny(Privilege.ReadTemplateGlobal, Privilege.UpdateCompetitionGlobal)
                    val competitionTemplateId = !pathParam("competitionTemplateId", uuid)
                    CompetitionTemplateService.getCompetitionTemplateWithProperties(competitionTemplateId)
                }
            }
            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateTemplateGlobal)
                    val competitionTemplateId = !pathParam("competitionTemplateId", uuid)

                    val body = !receiveKIO(CompetitionPropertiesRequest.example)
                    // Objekte im Rumpf gehören zum Kontext der Anfrage (ADR-0115).
                    !requireInContext(*body.contextObjects())
                    CompetitionTemplateService.updateCompetitionTemplate(competitionTemplateId, body, user.id!!)
                }
            }
            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateTemplateGlobal)
                    val competitionTemplateId = !pathParam("competitionTemplateId", uuid)
                    CompetitionTemplateService.deleteCompetitionTemplate(competitionTemplateId)
                }
            }

            competitionSetup("competitionTemplateId")
        }
    }
}