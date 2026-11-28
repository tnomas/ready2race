package de.lambda9.ready2race.backend.app.globalConfigurations.boundary

import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.globalConfigurations.entity.UpdateGlobalConfigurationsRequest
import de.lambda9.ready2race.backend.app.globalConfigurations.entity.UpdateThemeRequest
import de.lambda9.ready2race.backend.calls.requests.RequestError
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.file.File
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.tailwind.core.KIO
import io.ktor.http.content.*
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.routing.*
import io.ktor.utils.io.*

fun Route.globalConfigurations(env: JEnv) {

    route("/globalConfigurations") {
        put {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateAdministrationConfigGlobal)
                val request = !receiveKIO(UpdateGlobalConfigurationsRequest.example)

                GlobalConfigurationsService.updateConfigurations(request, user.id!!)
            }
        }
        get("/createClubOnRegistration") {
            call.respondComprehension {
                GlobalConfigurationsService.getCreateClubOnRegistration()
            }
        }

        route("/theme") {
            put {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateAdministrationConfigGlobal)

                    val upload = !receiveThemeUpload()

                    ThemeService.updateTheme(upload.request, upload.fontFile, upload.logoFile)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateAdministrationConfigGlobal)
                    ThemeService.resetTheme()
                }
            }
        }
    }
}
/** Ein Theme-Upload (Multipart: `request` als JSON, wahlweise `fontFile`, `logoFile`). */
data class ThemeUpload(
    val request: UpdateThemeRequest,
    val fontFile: File?,
    val logoFile: File?,
)

/**
 * Liest einen Theme-Upload - für das Theme der Installation und das eines Ausrichters (ADR-0126)
 * derselbe Weg. Eine Datei doppelt oder ein fehlender bzw. ungültiger `request` ist ein Fehler der Anfrage.
 */
suspend fun ApplicationCall.receiveThemeUpload(): App<RequestError, ThemeUpload> {
    var request: UpdateThemeRequest? = null
    var fontFile: File? = null
    var logoFile: File? = null
    var multiple = false

    receiveMultipart().forEachPart { part ->
        when (part) {
            is PartData.FileItem -> {
                val file = File(part.originalFileName!!, part.provider().toByteArray())
                when (part.name) {
                    "fontFile" -> if (fontFile == null) fontFile = file else multiple = true
                    "logoFile" -> if (logoFile == null) logoFile = file else multiple = true
                }
            }

            is PartData.FormItem -> {
                if (part.name == "request") {
                    request = jsonMapper.readValue<UpdateThemeRequest>(part.value)
                }
            }

            else -> {}
        }
        part.dispose()
    }

    if (multiple) return KIO.fail(RequestError.File.Multiple)
    val received = request ?: return KIO.fail(RequestError.BodyMissing(UpdateThemeRequest.example))
    val validation = received.validate()
    if (validation is ValidationResult.Invalid) return KIO.fail(RequestError.BodyValidationFailed(validation))
    return KIO.ok(ThemeUpload(received, fontFile, logoFile))
}
