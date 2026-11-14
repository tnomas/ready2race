package de.lambda9.ready2race.backend.app.qrCodeApp.boundary

import de.lambda9.ready2race.backend.app.auth.boundary.AuthService
import de.lambda9.ready2race.backend.app.auth.entity.LoginRequest
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.qrCodeApp.entity.QrCodeUpdateDto
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.authenticateIn
import de.lambda9.ready2race.backend.calls.requests.optionalAuthenticate
import de.lambda9.ready2race.backend.calls.requests.optionalQueryParam
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.queryParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import de.lambda9.ready2race.backend.sessions.UserSession
import io.ktor.server.plugins.ratelimit.*
import io.ktor.server.routing.*
import de.lambda9.ready2race.backend.plugins.rateLimitWithBodyKey
import io.ktor.server.sessions.*

fun Route.qrCodeApp() {

    route("/app") {
        route("/login") {
            rateLimitWithBodyKey(RateLimitName("login")) {
                post {
                    call.respondComprehension {
                        val body = !receiveKIO(LoginRequest.example)
                        // Passwortprüfung vor der Transaktion: Argon2 hält so keine Poolverbindung.
                        val verified = !AuthService.verifyCredentials(body)
                        AuthService.startSession(verified) { token ->
                            sessions.set(UserSession(token))
                        }
                    }
                }
            }
        }

        put("/appuser") {
            call.respondComprehension {
                // Die Veranstaltung steht nur im Rumpf: dort prüfen (ADR-0115). Ohne das galt der
                // Kontext der Anfrage (Ausrichter des Kontos), und ein Band ließ sich in eine fremde
                // Veranstaltung schreiben; Helfer mit Rolle nur an der Veranstaltung kamen nicht durch.
                val payload = !receiveKIO(QrCodeUpdateDto.QrCodeAppuserUpdate.example)
                val user = !authenticateIn(Privilege.UpdateAppQrManagementGlobal, "eventId" to payload.eventId)
                QrCodeAppService.updateQrCode(payload, user)
            }
        }

        put("/participant") {
            call.respondComprehension {
                val payload = !receiveKIO(QrCodeUpdateDto.QrCodeParticipantUpdate.example)
                val user = !authenticateIn(Privilege.UpdateAppQrManagementGlobal, "eventId" to payload.eventId)
                QrCodeAppService.updateQrCode(payload, user)
            }
        }

        route("/{qrCodeId}") {
            get {
                call.respondComprehension {
                    val maybeUser = !optionalAuthenticate()
                    val qrCodeId = !pathParam("qrCodeId")

                    // Die Einzelheiten nur für, wer in der Veranstaltung des Bands ein volles Recht
                    // hat (ADR-0115: der Nutzer ist auf deren Kontext verengt); jedes andere Konto
                    // sieht wie ein anonymer Aufruf nur den öffentlichen Zuschnitt.
                    val staff = maybeUser?.privileges?.any { it?.scope == Privilege.Scope.GLOBAL.name } == true
                    QrCodeAppService.loadQrCode(qrCodeId, isAnonymous = !staff)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.Action.UPDATE, Privilege.Resource.APP_QR_MANAGEMENT)
                    val qrCodeId = !pathParam("qrCodeId")

                    QrCodeAppService.deleteQrCode(qrCodeId)
                }
            }
        }



        route("/qr-assignment/participants") {
            get {
                call.respondComprehension {
                    !authenticate(Privilege.Action.UPDATE, Privilege.Resource.APP_QR_MANAGEMENT)
                    val eventId = !queryParam("eventId", uuid)
                    val clubId = !optionalQueryParam("clubId", uuid)

                    ParticipantQrAssignmentService.getGroupedParticipants(eventId, clubId)
                }
            }
        }
    }

}

