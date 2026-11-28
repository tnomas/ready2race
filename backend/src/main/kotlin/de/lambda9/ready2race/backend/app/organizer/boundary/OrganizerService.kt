package de.lambda9.ready2race.backend.app.organizer.boundary

import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.globalConfigurations.boundary.ThemeService
import de.lambda9.ready2race.backend.app.globalConfigurations.boundary.ThemeUpload
import de.lambda9.ready2race.backend.app.globalConfigurations.entity.ThemeConfigDto
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerAssetKind
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerDto
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerError
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerPublicDto
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerRequest
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerThemeDto
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerAssetRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import org.jooq.JSONB
import java.time.LocalDateTime
import java.util.UUID

/**
 * Auftritt eines Ausrichters (ADR-0126): Stammdaten, Erscheinungsbild, Absender, Einstiegsseite.
 * Wer was darf, prüfen die Routen im Kontext des Ausrichters (READ/UPDATE TEMPLATE).
 */
object OrganizerService {

    /** So viele Veranstaltungen zeigt die Einstiegsseite höchstens. */
    private const val PUBLIC_EVENTS_LIMIT = 200

    /**
     * Das eigene Erscheinungsbild eines Ausrichters - die eine Stelle, die es aus der Datenbank liest.
     * `null` heißt: Er erbt das der Installation (`static/theme.json`), das die Oberfläche selbst lädt.
     */
    fun themeOf(record: OrganizerRecord): ThemeConfigDto? =
        record.theme?.data()?.let { jsonMapper.readValue<ThemeConfigDto>(it) }

    fun OrganizerRecord.toDto() = OrganizerDto(
        id = id,
        name = name,
        shortName = shortName,
        mailSenderName = mailSenderName,
        mailReplyTo = mailReplyTo,
        theme = themeOf(this),
    )

    private fun record(id: UUID): App<OrganizerError, OrganizerRecord> =
        OrganizerRepo.get(id).orDie().onNullFail { OrganizerError.NotFound }

    /** Der Ausrichter des geprüften Kontexts (Verwaltung ohne Kennung im Pfad). */
    fun getCurrent(): App<OrganizerError, ApiResponse.Dto<OrganizerDto>> = KIO.comprehension {
        get(!OrganizerContext.ofRequest())
    }

    fun get(id: UUID): App<OrganizerError, ApiResponse.Dto<OrganizerDto>> =
        record(id).map { ApiResponse.Dto(it.toDto()) }

    fun update(id: UUID, request: OrganizerRequest, userId: UUID): App<OrganizerError, ApiResponse.NoData> =
        KIO.comprehension {
            val organizer = !record(id)
            val shortName = request.shortName.trim()
            !KIO.failOn(!OrganizerRepo.shortNameTaken(shortName, id).orDie()) { OrganizerError.ShortNameTaken }
            // Zwei gleichzeitige Speichervorgänge kommen beide an der Vorabprüfung vorbei; der zweite trifft
            // dann den eindeutigen Index - auch das ist „Kurzadresse vergeben“ (409), kein Defekt.
            val saved = !OrganizerRepo.updateUnlessShortNameTaken(organizer) {
                name = request.name.trim()
                this.shortName = shortName
                mailSenderName = request.mailSenderName?.trim()?.takeIf { it.isNotEmpty() }
                mailReplyTo = request.mailReplyTo?.trim()?.takeIf { it.isNotEmpty() }
                updatedAt = LocalDateTime.now()
                updatedBy = userId
            }.orDie()
            !KIO.failOn(!saved) { OrganizerError.ShortNameTaken }
            KIO.ok(ApiResponse.NoData)
        }

    /** Einstiegsseite: nur, was eine öffentliche Seite braucht (kein Absender). */
    fun getPublic(shortName: String): App<OrganizerError, ApiResponse.Dto<OrganizerPublicDto>> = KIO.comprehension {
        val organizer = !OrganizerRepo.getByShortName(shortName).orDie().onNullFail { OrganizerError.NotFound }
        val contact = !OrganizerRepo.defaultContact(organizer.id).orDie()
        val events = !OrganizerRepo.publishedEvents(organizer.id, PUBLIC_EVENTS_LIMIT).orDie()
        val theme = themeOf(organizer)
        KIO.ok(
            ApiResponse.Dto(
                OrganizerPublicDto(
                    id = organizer.id,
                    name = organizer.name,
                    shortName = organizer.shortName,
                    hasLogo = theme?.customLogo?.enabled == true,
                    contact = contact,
                    theme = theme,
                    events = events,
                )
            )
        )
    }

    /** Erscheinungsbild im Kontext einer Veranstaltung: das ihres Ausrichters (ADR-0126). */
    fun themeOfEvent(eventId: UUID): App<OrganizerError, ApiResponse.Dto<OrganizerThemeDto>> = KIO.comprehension {
        val organizerId = !OrganizerRepo.ofEvent(eventId).orDie().onNullFail { OrganizerError.NotFound }
        val organizer = !record(organizerId)
        KIO.ok(ApiResponse.Dto(OrganizerThemeDto(organizerId = organizer.id, theme = themeOf(organizer))))
    }

    fun asset(id: UUID, kind: OrganizerAssetKind): App<OrganizerError, ApiResponse.File> = KIO.comprehension {
        val asset = !OrganizerRepo.getAsset(id, kind).orDie().onNullFail { OrganizerError.AssetNotFound }
        KIO.ok(ApiResponse.File(name = asset.filename, bytes = asset.data))
    }

    /**
     * Eigenes Erscheinungsbild setzen: dieselben Felder und Prüfungen wie das Theme der Installation,
     * Logo und Schrift als Zeilen in `organizer_asset`. Ohne neue Datei bleibt eine vorhandene.
     */
    fun updateTheme(id: UUID, upload: ThemeUpload, userId: UUID): App<ServiceError, ApiResponse.NoData> =
        KIO.comprehension {
            val organizer = !record(id)
            val request = upload.request
            !ThemeService.checkUploads(request, upload.fontFile, upload.logoFile)
            val current = themeOf(organizer)
            val now = LocalDateTime.now()

            fun store(kind: OrganizerAssetKind, file: de.lambda9.ready2race.backend.file.File): App<Nothing, String> {
                val filename = ThemeService.sanitizedFilename(file.name)
                return OrganizerRepo.upsertAsset(
                    OrganizerAssetRecord(
                        organizer = id,
                        kind = kind.name,
                        filename = filename,
                        contentType = contentTypeOf(filename),
                        data = file.bytes,
                        updatedAt = now,
                        updatedBy = userId,
                    )
                ).orDie().map { filename }
            }

            val font = when {
                request.enableCustomFont && upload.fontFile != null ->
                    ThemeConfigDto.CustomFontDto(enabled = true, filename = !store(OrganizerAssetKind.FONT, upload.fontFile))

                request.enableCustomFont && current?.customFont?.filename != null -> current.customFont
                else -> {
                    !OrganizerRepo.deleteAsset(id, OrganizerAssetKind.FONT).orDie()
                    ThemeConfigDto.CustomFontDto.default
                }
            }
            val logo = when {
                request.enableCustomLogo && upload.logoFile != null ->
                    ThemeConfigDto.CustomLogoDto(enabled = true, filename = !store(OrganizerAssetKind.LOGO, upload.logoFile))

                request.enableCustomLogo && current?.customLogo?.filename != null -> current.customLogo
                else -> {
                    !OrganizerRepo.deleteAsset(id, OrganizerAssetKind.LOGO).orDie()
                    ThemeConfigDto.CustomLogoDto.default
                }
            }

            val theme = JSONB.valueOf(jsonMapper.writeValueAsString(ThemeService.themeOf(request, font, logo)))
            !OrganizerRepo.update(organizer) {
                this.theme = theme
                updatedAt = now
                updatedBy = userId
            }.orDie()
            KIO.ok(ApiResponse.NoData)
        }

    /** Zurück auf das Erscheinungsbild der Installation: eigenes Theme, Logo und Schrift fallen weg. */
    fun resetTheme(id: UUID, userId: UUID): App<OrganizerError, ApiResponse.NoData> = KIO.comprehension {
        val organizer = !record(id)
        !OrganizerRepo.deleteAsset(id, OrganizerAssetKind.LOGO).orDie()
        !OrganizerRepo.deleteAsset(id, OrganizerAssetKind.FONT).orDie()
        !OrganizerRepo.update(organizer) {
            theme = null
            updatedAt = LocalDateTime.now()
            updatedBy = userId
        }.orDie()
        KIO.ok(ApiResponse.NoData)
    }

    private fun contentTypeOf(filename: String): String = when (filename.substringAfterLast('.', "").lowercase()) {
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "svg" -> "image/svg+xml"
        "webp" -> "image/webp"
        "woff" -> "font/woff"
        "woff2" -> "font/woff2"
        else -> "application/octet-stream"
    }
}
