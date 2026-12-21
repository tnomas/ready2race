package de.lambda9.ready2race.backend.app.liveDashboard.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.liveDashboard.entity.LiveDashboardScope
import de.lambda9.ready2race.backend.app.liveDashboard.entity.MatchClarificationRequest
import de.lambda9.ready2race.backend.app.liveDashboard.entity.MatchTeamNoteRequest
import de.lambda9.ready2race.backend.app.liveDashboard.entity.OpenResultHandling
import de.lambda9.ready2race.backend.app.liveDashboard.entity.UpdateCheckSeverityRequest
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.optionalQueryParam
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.queryParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.requests.requireInContext
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.boolean
import de.lambda9.ready2race.backend.parsing.Parser.Companion.enum
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

fun Route.liveDashboard() {
    route("/event/{eventId}/liveDashboard") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val scope = !optionalQueryParam("scope", enum<LiveDashboardScope>())
                // Zweiter Schalter neben `scope`: die Crew je Boot ist der größte Posten im Poll
                // und wird nur von der breitesten Anzeigestufe gebraucht.
                val crew = !optionalQueryParam("crew", boolean)

                LiveDashboardService.getLiveDashboard(
                    eventId,
                    scope ?: LiveDashboardScope.ALL,
                    crew == true,
                )
            }
        }

        route("/match/{matchId}/team/{teamId}") {
            // Personendaten einer Mannschaft; bewusst nicht Teil des Polls.
            get {
                call.respondComprehension {
                    !authenticate(Privilege.ReadLiveDashboardGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val matchId = !pathParam("matchId", uuid)
                    val teamId = !pathParam("teamId", uuid)

                    LiveDashboardService.getTeamDetail(eventId, matchId, teamId)
                }
            }

            // Schiedsrichter-Notizen zu diesem Boot - Kommunikation, keine Wertung. Dasselbe
            // Schreibrecht wie die übrigen Schiedsrichter-Aktionen (/finish, /start, /activation):
            // Notizen schreibt, wer den Ablauf steuern darf.
            route("/note") {
                post {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val matchId = !pathParam("matchId", uuid)
                        val teamId = !pathParam("teamId", uuid)
                        val body = !receiveKIO(MatchTeamNoteRequest.example)

                        LiveDashboardService.createTeamNote(eventId, matchId, teamId, user.id!!, body)
                    }
                }

                // Löschen dürfen alle mit demselben Schreibrecht, nicht nur die Autorin: die
                // Notizen sind ein Werkzeug für den internen Austausch, und eine falsche Notiz
                // muss auch entfernbar sein, wenn die Autorin gerade auf dem Wasser ist.
                delete("/{noteId}") {
                    call.respondComprehension {
                        !authenticate(Privilege.UpdateLiveDashboardGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val matchId = !pathParam("matchId", uuid)
                        val teamId = !pathParam("teamId", uuid)
                        val noteId = !pathParam("noteId", uuid)

                        LiveDashboardService.deleteTeamNote(eventId, matchId, teamId, noteId)
                    }
                }
            }
        }

        // Lauf offiziell beenden; die Läufe der nächsten Startzeit werden dabei aktiv.
        // Optional trägt `openResults` bei allen Booten ohne Ergebnis denselben Grund ein.
        put("/match/{matchId}/finish") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val matchId = !pathParam("matchId", uuid)
                val openResults = !optionalQueryParam("openResults", enum<OpenResultHandling>())

                LiveDashboardService.finishMatch(eventId, matchId, user.id!!, openResults)
            }
        }

        // „Wieder öffnen“: das Beenden zurücknehmen, mit demselben Recht wie das Beenden selbst
        // (ADR-0138). Gesperrt, sobald aus dem Beenden die nächste Runde entstanden ist.
        delete("/match/{matchId}/finish") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val matchId = !pathParam("matchId", uuid)

                LiveDashboardService.reopenMatch(eventId, matchId, user.id!!)
            }
        }

        // Markiert den echten Start des Laufs; die geplante Startzeit bleibt unangetastet.
        put("/match/{matchId}/start") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val matchId = !pathParam("matchId", uuid)

                LiveDashboardService.markMatchStarted(eventId, matchId, user.id!!)
            }
        }

        // Ruft den Lauf an den Start oder nimmt das zurück — nicht zu verwechseln mit `/start`
        // darüber, das den Ist-Start festhält.
        put("/match/{matchId}/activation") {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val matchId = !pathParam("matchId", uuid)
                val activated = !queryParam("activated") { it.toBoolean() }

                LiveDashboardService.setMatchActivated(eventId, matchId, activated, user.id!!)
            }
        }

        // Ein Lauf in Klärung: Einspruch läuft, die Schiedsrichter geben ihn noch nicht frei. Er
        // verschwindet damit aus den öffentlichen Anzeigen und aus der Kette, bleibt aber auf dem
        // Dashboard.
        //
        // authenticateAny statt authenticate: Dieselbe Handlung gibt es auf zwei Oberflächen mit
        // zwei verschiedenen Rechten - Dashboard (UpdateLiveDashboardGlobal) und
        // Durchführungsseite (UpdateExecutionGlobal, bis B3a UPDATE EVENT). Ein eigenes Privileg wäre der dritte Schlüssel
        // für dieselbe Tür.
        route("/match/{matchId}/clarification") {
            put {
                call.respondComprehension {
                    val user = !authenticateAny(
                        Privilege.UpdateLiveDashboardGlobal,
                        Privilege.UpdateExecutionGlobal,
                    )
                    val eventId = !pathParam("eventId", uuid)
                    val matchId = !pathParam("matchId", uuid)
                    val body = !receiveKIO(MatchClarificationRequest.example)

                    LiveDashboardService.setMatchClarification(eventId, matchId, body, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    val user = !authenticateAny(
                        Privilege.UpdateLiveDashboardGlobal,
                        Privilege.UpdateExecutionGlobal,
                    )
                    val eventId = !pathParam("eventId", uuid)
                    val matchId = !pathParam("matchId", uuid)

                    LiveDashboardService.clearMatchClarification(eventId, matchId, user.id!!)
                }
            }
        }
    }

    // Verwaltung der Schweregrade; bewusst nicht Teil des Dashboard-Polls oben, sondern eigene
    // Ressource, denn hier liest/schreibt die Veranstaltungsverwaltung, nicht der Steg.
    route("/event/{eventId}/checkSeverity") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadEventGlobal)
                val eventId = !pathParam("eventId", uuid)

                LiveDashboardService.getCheckSeverityConfig(eventId)
            }
        }

        put {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateLiveDashboardGlobal)
                val eventId = !pathParam("eventId", uuid)
                val body = !receiveKIO(UpdateCheckSeverityRequest.example)
                // Objekte im Rumpf gehören zur Veranstaltung des Pfads (ADR-0115).
                !requireInContext("competitionId" to body.entries.map { it.competitionId }, "requirementId" to body.entries.mapNotNull { it.requirementId })

                LiveDashboardService.updateCheckSeverityConfig(eventId, body, user.id!!)
            }
        }
    }
}
