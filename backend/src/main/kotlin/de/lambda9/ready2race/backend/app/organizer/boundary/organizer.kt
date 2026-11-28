package de.lambda9.ready2race.backend.app.organizer.boundary

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.globalConfigurations.boundary.receiveThemeUpload
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerAssetKind
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerRequest
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.application.*
import io.ktor.server.response.*
import io.ktor.server.routing.*

/**
 * Auftritt eines Ausrichters (ADR-0126). Lesen und Schreiben im Kontext des Ausrichters aus dem Pfad
 * (bzw. dem der Anfrage): READ TEMPLATE liest, UPDATE TEMPLATE schreibt - Schreiben auf TEMPLATE wirkt
 * nie aus einer Zuweisung an einer Veranstaltung (ADR-0117). Einstiegsseite, Logo, Schrift und das
 * Erscheinungsbild einer Veranstaltung sind öffentlich.
 */
fun Route.organizer() {
    route("/organizer") {
        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadTemplateGlobal)
                OrganizerService.getCurrent()
            }
        }

        // Ausrichter mit veröffentlichter Veranstaltung: die Wurzel gruppiert danach (ADR-0127). Ein neuer
        // Ausrichter ohne Veröffentlichung steht hier nicht.
        get("/public") {
            call.respondComprehension {
                PlatformOrganizerService.listPublic()
            }
        }

        get("/public/{shortName}") {
            call.respondComprehension {
                val shortName = !pathParam("shortName")
                OrganizerService.getPublic(shortName)
            }
        }

        route("/{organizerId}") {
            get {
                call.respondComprehension {
                    !authenticate(Privilege.ReadTemplateGlobal)
                    OrganizerService.get(!pathParam("organizerId", uuid))
                }
            }

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateTemplateGlobal)
                    val id = !pathParam("organizerId", uuid)
                    val body = !receiveKIO(OrganizerRequest.example)
                    OrganizerService.update(id, body, user.id!!)
                }
            }

            route("/theme") {
                put {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateTemplateGlobal)
                        val id = !pathParam("organizerId", uuid)
                        val upload = !receiveThemeUpload()
                        OrganizerService.updateTheme(id, upload, user.id!!)
                    }
                }

                delete {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateTemplateGlobal)
                        OrganizerService.resetTheme(!pathParam("organizerId", uuid), user.id!!)
                    }
                }
            }

            get("/logo") {
                call.assetHeaders()
                call.respondComprehension {
                    OrganizerService.asset(!pathParam("organizerId", uuid), OrganizerAssetKind.LOGO)
                }
            }

            get("/font") {
                call.assetHeaders()
                call.respondComprehension {
                    OrganizerService.asset(!pathParam("organizerId", uuid), OrganizerAssetKind.FONT)
                }
            }
        }
    }

    get("/event/{eventId}/theme") {
        call.respondComprehension {
            OrganizerService.themeOfEvent(!pathParam("eventId", uuid))
        }
    }
}

/**
 * Logo und Schrift eines Ausrichters kommen vom selben Origin wie die App und stammen von Konten eines
 * Ausrichters (erlaubt sind u. a. SVG). Sie werden nur als Bild bzw. Schrift eingebunden, nie als Seite:
 * kein Erraten des Typs, und ein direkt geöffnetes SVG läuft ohne Skript in einer Sandbox.
 */
private fun ApplicationCall.assetHeaders() {
    response.header("X-Content-Type-Options", "nosniff")
    response.header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
}
