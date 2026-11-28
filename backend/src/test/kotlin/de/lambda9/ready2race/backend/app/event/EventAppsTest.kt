package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.app.bankAccount.control.PayeeBankAccountRepo
import de.lambda9.ready2race.backend.app.contactInformation.control.ContactInformationUsageRepo
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.boundary.EventSettingsService
import de.lambda9.ready2race.backend.app.eventDay.control.EventDayRepo
import de.lambda9.ready2race.backend.app.eventInfo.control.BoardRepo
import de.lambda9.ready2race.backend.app.participantRequirement.control.EventHasParticipantRequirementRepo
import de.lambda9.ready2race.backend.app.webDAV.entity.DataEventExport
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.control.toRecord
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.event.entity.EventAppKey
import de.lambda9.ready2race.backend.app.event.entity.EventSetupRequest
import de.lambda9.ready2race.backend.app.timing.addTestStation
import de.lambda9.ready2race.backend.app.timing.boundary.TimingDeviceTokenService
import de.lambda9.ready2race.backend.app.timing.createTestEventWithAdmin
import de.lambda9.ready2race.backend.app.timing.entity.TimingDeviceTokenRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingError
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.io.File
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Apps je Veranstaltung (ADR-0125): Vorgaben, Speichern über den Abschnitt Einrichten, die ruhende
 * Außenwirkung der Geräte-Links und die eine Liste der Kennungen.
 */
class EventAppsTest {

    private val all = EventAppKey.entries.toList()

    private fun appsOf(eventId: UUID) =
        EventRepo.get(eventId).orDie().map { EventAppKey.fromColumn(it!!.apps) }

    @Test
    fun `Direkt-Insert ohne Angabe hat alle Apps (Vorgabe der Spalte wie beim Bestand)`() = testComprehension {
        val (eventId, _) = !createTestEventWithAdmin()
        assertEquals(all, !appsOf(eventId))
    }

    @Test
    fun `neue Veranstaltung über die API - ohne Angabe nur das Regattabüro, sonst die Auswahl samt Regattabüro`() =
        testComprehension {
            val (_, userId) = !createTestEventWithAdmin()
            val plain = CreateEventRequest.example
            val withoutChoice = !plain.copy(apps = null).toRecord(userId, FIRST_ORGANIZER)
            assertEquals(listOf(EventAppKey.raceOffice), EventAppKey.fromColumn(withoutChoice.apps))

            val chosen = !plain.copy(apps = listOf(EventAppKey.material, EventAppKey.timing)).toRecord(userId, FIRST_ORGANIZER)
            assertEquals(
                listOf(EventAppKey.raceOffice, EventAppKey.timing, EventAppKey.material),
                EventAppKey.fromColumn(chosen.apps),
            )
        }

    @Test
    fun `Einrichten setzt die Apps, null lässt sie, das Regattabüro bleibt immer`() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()

        !EventSettingsService.updateSetup(eventId, userId, EventSetupRequest(apps = listOf(EventAppKey.boards)))
        assertEquals(listOf(EventAppKey.raceOffice, EventAppKey.boards), !appsOf(eventId))

        !EventSettingsService.updateSetup(eventId, userId, EventSetupRequest(name = "Umbenannt"))
        assertEquals(listOf(EventAppKey.raceOffice, EventAppKey.boards), !appsOf(eventId))

        !EventSettingsService.updateSetup(eventId, userId, EventSetupRequest(apps = emptyList()))
        assertEquals(listOf(EventAppKey.raceOffice), !appsOf(eventId))
    }

    @Test
    fun `Unbekannte Kennungen aus einem neueren Stand zählen nicht`() {
        assertEquals(
            listOf(EventAppKey.raceOffice, EventAppKey.speaker),
            EventAppKey.fromColumn(arrayOf("speaker", "kuenftigeApp", null)),
        )
    }

    @Test
    fun `Geräte-Link der Zeitnahme ruht, solange die Zeitnahme aus ist, und gilt danach wieder`() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        val stationId = !addTestStation(eventId, userId)
        val issued = (!TimingDeviceTokenService.issue(
            eventId,
            TimingDeviceTokenRequest("Ziel", stationId),
            userId,
        )).dto
        !TimingDeviceTokenService.validate(issued.token, eventId, stationId)

        !EventSettingsService.updateSetup(eventId, userId, EventSetupRequest(apps = all - EventAppKey.timing))
        // Ein gültiger Link sagt unterscheidbar, dass seine App ruht – das Gerät zeigt dann „abgeschaltet“
        // statt „Sitzung abgelaufen“ und wartet auf das Einschalten.
        assertKIOFails(TimingError.DeviceAppInactive) {
            TimingDeviceTokenService.validate(issued.token, eventId, stationId)
        }
        assertKIOFails(TimingError.DeviceAppInactive) {
            TimingDeviceTokenService.validateForEvent(issued.token, eventId)
        }
        // Wer keinen gültigen Link hat, erfährt nichts über die Apps der Veranstaltung.
        assertKIOFails(TimingError.DeviceTokenInvalid) {
            TimingDeviceTokenService.validateForEvent("kein-gueltiges-token", eventId)
        }

        !EventSettingsService.updateSetup(eventId, userId, EventSetupRequest(apps = all))
        val record = !TimingDeviceTokenService.validate(issued.token, eventId, stationId)
        assertEquals(issued.deviceToken.id, record.id)
    }

    @Test
    fun `Was an einer App hängt - gültige Geräte-Links je App, widerrufene zählen nicht`() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        val stationId = !addTestStation(eventId, userId)
        !TimingDeviceTokenService.issue(eventId, TimingDeviceTokenRequest("Ziel", stationId), userId)
        val revoked = (!TimingDeviceTokenService.issue(eventId, TimingDeviceTokenRequest("Start", stationId), userId)).dto
        !TimingDeviceTokenService.revoke(eventId, revoked.deviceToken.id)

        val usage = (!TimingDeviceTokenService.appUsage(eventId)).associateBy { it.app }
        assertEquals(
            listOf(EventAppKey.timing, EventAppKey.boards, EventAppKey.livestream),
            usage.keys.toList(),
        )
        assertEquals(1, usage.getValue(EventAppKey.timing).deviceLinks)
        assertEquals(0, usage.getValue(EventAppKey.timing).connectedDevices)
        assertEquals(0, usage.getValue(EventAppKey.boards).deviceLinks)
        assertEquals(0, usage.getValue(EventAppKey.livestream).deviceLinks)
    }

    @Test
    fun `WebDAV-Export und -Import behalten die Apps der Veranstaltung`() = testComprehension {
        val (_, userId) = !createTestEventWithAdmin()
        val event = !EventService.addEvent(
            CreateEventRequest.example.copy(apps = listOf(EventAppKey.timing, EventAppKey.material)),
            userId,
        )
        val export = DataEventExport(
            event = jsonMapper.readTree(!EventRepo.getAsJson(event.id)),
            contactInformationUsage = jsonMapper.readTree(!ContactInformationUsageRepo.getAsJson(event.id)),
            payeeBankAccount = jsonMapper.readTree(!PayeeBankAccountRepo.getAsJson(event.id)),
            eventDays = jsonMapper.readTree(!EventDayRepo.getAsJson(event.id)),
            eventHasParticipantRequirements = jsonMapper.readTree(!EventHasParticipantRequirementRepo.getAsJson(event.id)),
            boards = jsonMapper.readTree(!BoardRepo.getAsJson(event.id)),
        )
        !EVENT.delete { ID.eq(event.id) }

        !DataEventExport.importData(export)

        assertEquals(
            listOf(EventAppKey.raceOffice, EventAppKey.timing, EventAppKey.material),
            !appsOf(event.id),
        )
    }

    @Test
    fun `Kennungen im Vertrag sind die des Enums`() {
        val yaml = File("src/main/resources/openapi/documentation.yaml").readLines()
        val start = yaml.indexOfFirst { it.trim() == "EventAppKey:" }
        val enumLine = yaml.drop(start).first { it.trim().startsWith("enum:") }
        val inYaml = enumLine.substringAfter("[").substringBefore("]").split(",").map { it.trim() }
        assertEquals(EventAppKey.entries.map { it.name }, inYaml)

        val tsp = File("../api/src/event.tsp").readText()
        val union = Regex("""enum EventAppKey \{([^}]*)\}""").find(tsp)!!.groupValues[1]
        assertEquals(EventAppKey.entries.map { it.name }, union.split(",").map { it.trim() }.filter { it.isNotEmpty() })
    }
}
