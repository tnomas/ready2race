package de.lambda9.ready2race.backend.app.participantLink.boundary

import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkInviteRequest
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.checkCallbackUrl
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.plugins.ratelimit.*
import io.ktor.server.routing.*

/**
 * Die Seite des Kontos (ADR-0129): eigene Verbindungen sehen und lösen, eine Einladung ansehen und
 * bestätigen. Nur angemeldet, ohne Recht - jede Route arbeitet ausschließlich mit dem eigenen Konto.
 */
fun Route.participantLink() {
    route("/participantLink") {

        get {
            call.respondComprehension {
                val user = !authenticate()
                ParticipantLinkService.ownLinks(user.id!!)
            }
        }

        delete("/{participantId}") {
            call.respondComprehension {
                val user = !authenticate()
                val participantId = !pathParam("participantId", uuid)
                ParticipantLinkService.releaseOwn(participantId, user.id!!)
            }
        }

        route("/invitation/{linkToken}") {
            get {
                call.respondComprehension {
                    !authenticate()
                    val token = !pathParam("linkToken")
                    ParticipantLinkService.preview(token)
                }
            }

            post("/confirm") {
                call.respondComprehension {
                    val user = !authenticate()
                    val token = !pathParam("linkToken")
                    ParticipantLinkService.confirm(token, user.id!!)
                }
            }
        }
    }
}

/**
 * Die Seite des Vereins an der Person (`/club/{clubId}/participant/{participantId}/accountLink`): Zustand
 * lesen, einladen, lösen. Nur der Stammverein (OWN über [OwnAccess]) und Betreiber; ein Ausrichter-Konto
 * mit READ CLUB sieht den Zustand nicht (er gehört zur Pflege der Person, nicht zur Meldung).
 */
fun Route.participantAccountLink() {
    route("/accountLink") {
        get {
            call.respondComprehension {
                val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.CLUB)
                val clubId = !pathParam("clubId", uuid)
                val participantId = !pathParam("participantId", uuid)
                !OwnAccess.requireClubAdministration(user, scope, clubId)
                ParticipantLinkService.status(clubId, participantId)
            }
        }

        delete {
            call.respondComprehension {
                val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.CLUB)
                val clubId = !pathParam("clubId", uuid)
                val participantId = !pathParam("participantId", uuid)
                !OwnAccess.requireClub(user, scope, clubId)
                ParticipantLinkService.releaseByClub(clubId, participantId, user.id!!)
            }
        }

        // Je Person begrenzt (Requests.kt): „Erneut senden“ darf keine Adresse fluten.
        rateLimit(RateLimitName("participantLinkInvite")) {
            post("/invitation") {
                call.respondComprehension {
                    val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.CLUB)
                    val clubId = !pathParam("clubId", uuid)
                    val participantId = !pathParam("participantId", uuid)
                    !OwnAccess.requireClub(user, scope, clubId)
                    val body = !receiveKIO(ParticipantLinkInviteRequest.example)
                    !checkCallbackUrl(body.callbackUrl)
                    ParticipantLinkService.invite(clubId, participantId, body, user.id!!)
                }
            }
        }
    }
}
