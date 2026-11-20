package de.lambda9.ready2race.backend.app.competition.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competition.entity.AssignDaysToCompetitionRequest
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionForClubWithPropertiesSort
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionPublicSort
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionWithPropertiesSort
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.competitionExecution
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.roundProgression
import de.lambda9.ready2race.backend.app.competitionProperties.entity.CompetitionPropertiesRequest
import de.lambda9.ready2race.backend.app.competitionProperties.boundary.contextObjects
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.competitionRegistration
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.competitionSetup
import de.lambda9.ready2race.backend.app.timing.boundary.competitionTimingStations
import de.lambda9.ready2race.backend.calls.requests.*
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.parsing.Parser.Companion.enum
import de.lambda9.ready2race.backend.parsing.Parser.Companion.int
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

fun Route.competition() {
    route("/competition") {

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                val eventId = !pathParam("eventId", uuid)

                val body = !receiveKIO(CompetitionPropertiesRequest.example)
                // Objekte im Rumpf gehören zum Kontext der Anfrage (ADR-0115).
                !requireInContext(*body.contextObjects())
                CompetitionService.addCompetition(body, user.id!!, eventId)
            }
        }

        get {
            call.respondComprehension {
                val optionalUserWithScope = !optionalAuthenticate(Privilege.Action.READ, Privilege.Resource.EVENT)
                val eventId = !pathParam("eventId", uuid)

                val params =
                    if (optionalUserWithScope?.second == Privilege.Scope.OWN) {
                        !pagination<CompetitionForClubWithPropertiesSort>()
                    } else if ((optionalUserWithScope?.second == Privilege.Scope.GLOBAL)) {
                        !pagination<CompetitionWithPropertiesSort>()
                    } else {
                        !pagination<CompetitionPublicSort>()
                    }
                val eventDayId = !optionalQueryParam("eventDayId", uuid)

                CompetitionService.pageWithPropertiesByEvent(
                    eventId,
                    params,
                    eventDayId,
                    optionalUserWithScope?.first,
                    optionalUserWithScope?.second
                )
            }
        }

        get("/registration") {
            call.respondComprehension {
                val eventId = !pathParam("eventId", uuid)
                val birthYear = !queryParam("birthYear", int)
                // Öffentlich: ein unbekanntes Geschlecht ist 400, nicht 500 (Gender.valueOf warf).
                val gender = !queryParam("gender", enum<Gender>())

                CompetitionService.getForRegistration(
                    eventId,
                    birthYear,
                    gender = gender
                )
            }
        }

        route("/{competitionId}") {

            get {
                call.respondComprehension {
                    val optionalUserAndScope = !optionalAuthenticate(Privilege.Action.READ, Privilege.Resource.EVENT)
                    val competitionId = !pathParam("competitionId", uuid)
                    CompetitionService.getCompetitionWithProperties(
                        competitionId,
                        optionalUserAndScope?.first,
                        optionalUserAndScope?.second
                    )
                }
            }

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                    val competitionId = !pathParam("competitionId", uuid)
                    val eventId = !pathParam("eventId", uuid)

                    val body = !receiveKIO(CompetitionPropertiesRequest.example)
                    // Objekte im Rumpf gehören zum Kontext der Anfrage (ADR-0115).
                    !requireInContext(*body.contextObjects())
                    CompetitionService.updateCompetition(body, user.id!!, competitionId, eventId)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateCompetitionGlobal)
                    val competitionId = !pathParam("competitionId", uuid)
                    CompetitionService.deleteCompetition(competitionId)
                }
            }

            put("/days") {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                    val competitionId = !pathParam("competitionId", uuid)

                    val body = !receiveKIO(AssignDaysToCompetitionRequest.example)
                    // Tage einer anderen Veranstaltung: 404 wie ein fremdes Objekt im Pfad (ADR-0115).
                    !requireInContext("eventDayId" to body.days)
                    CompetitionService.updateEventDayHasCompetition(body, user.id!!, competitionId)
                }
            }

            competitionRegistration()
            competitionSetup("competitionId")
            competitionExecution()
            roundProgression()
            competitionTimingStations()
        }
    }
}