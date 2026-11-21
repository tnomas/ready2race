package de.lambda9.ready2race.backend.app.timing

import de.lambda9.ready2race.backend.app.timing.boundary.TIMING_DEVICE_TOKEN_HEADER
import de.lambda9.ready2race.backend.app.timing.boundary.TimingDeviceTokenService
import de.lambda9.ready2race.backend.app.timing.control.TimingSequenceRepo
import de.lambda9.ready2race.backend.app.timing.entity.TimingDeviceTokenRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingStationType
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMING_START_SEQUENCE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Befund R-26 der Regatta-Probe: Der per „Gerät verbinden“ geteilte Startposten (Geräte-Token,
 * ohne Anmeldung) konnte die Startsequenz weder anlegen noch steuern. Jetzt bedient das Gerät die
 * Sequenz SEINES Postens - dieselbe Bindung wie Zeitmarken und Scharfschaltung (ADR-0088); fremde
 * Posten bleiben verwehrt (401).
 */
class TimingSequenceDeviceTokenAuthTest {

    private fun sequenceBody(station: UUID, teams: List<UUID>) =
        """{"station":"$station","mode":"MASS","intervalMillis":null,"teams":[${teams.joinToString(",") { "\"$it\"" }}]}"""

    @Test
    fun ownStartStationTokenRunsTheSequence() = testApplicationComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        val startStation = !addTestStation(eventId, userId, TimingStationType.START)
        val teams = !createTestMatchTeams(eventId, 2)
        val issued = (!TimingDeviceTokenService.issue(
            eventId,
            TimingDeviceTokenRequest("Startposten Handy", startStation),
            userId,
        )).dto

        val created = client.post("/api/event/$eventId/timing/sequences") {
            header(TIMING_DEVICE_TOKEN_HEADER, issued.token)
            contentType(ContentType.Application.Json)
            setBody(sequenceBody(startStation, teams))
        }
        assertEquals(HttpStatusCode.Created, created.status)
        val sequence = !Jooq.query {
            selectFrom(TIMING_START_SEQUENCE).where(TIMING_START_SEQUENCE.STATION.eq(startStation)).fetchOne()
        }
        val sequenceId = sequence!!.id

        for (action in listOf("start", "pause", "resume", "abort")) {
            val response = client.post("/api/event/$eventId/timing/sequences/$sequenceId/$action") {
                header(TIMING_DEVICE_TOKEN_HEADER, issued.token)
            }
            assertEquals(HttpStatusCode.NoContent, response.status, action)
        }
        assertEquals("ABORTED", (!TimingSequenceRepo.get(sequenceId).orDie())!!.state)
    }

    @Test
    fun tokenOfAnotherStationMayNotRunTheSequence() = testApplicationComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        val startStation = !addTestStation(eventId, userId, TimingStationType.START)
        val finishStation = !addTestStation(eventId, userId, TimingStationType.FINISH)
        val teams = !createTestMatchTeams(eventId, 2)
        val finishToken = (!TimingDeviceTokenService.issue(
            eventId,
            TimingDeviceTokenRequest("Zielposten Handy", finishStation),
            userId,
        )).dto
        val startToken = (!TimingDeviceTokenService.issue(
            eventId,
            TimingDeviceTokenRequest("Startposten Handy", startStation),
            userId,
        )).dto

        // Das Ziel-Gerät legt am Start keine Sequenz an ...
        val foreignCreate = client.post("/api/event/$eventId/timing/sequences") {
            header(TIMING_DEVICE_TOKEN_HEADER, finishToken.token)
            contentType(ContentType.Application.Json)
            setBody(sequenceBody(startStation, teams))
        }
        assertEquals(HttpStatusCode.Unauthorized, foreignCreate.status)

        // ... und startet die Sequenz des Starts nicht.
        val created = client.post("/api/event/$eventId/timing/sequences") {
            header(TIMING_DEVICE_TOKEN_HEADER, startToken.token)
            contentType(ContentType.Application.Json)
            setBody(sequenceBody(startStation, teams))
        }
        assertEquals(HttpStatusCode.Created, created.status)
        val sequenceId = (!Jooq.query {
            selectFrom(TIMING_START_SEQUENCE).where(TIMING_START_SEQUENCE.STATION.eq(startStation)).fetchOne()
        })!!.id
        val foreignStart = client.post("/api/event/$eventId/timing/sequences/$sequenceId/start") {
            header(TIMING_DEVICE_TOKEN_HEADER, finishToken.token)
        }
        assertEquals(HttpStatusCode.Unauthorized, foreignStart.status)
        assertEquals("ARMED", (!TimingSequenceRepo.get(sequenceId).orDie())!!.state)

        // Ohne Token und ohne Sitzung: nichts.
        val anonymous = client.post("/api/event/$eventId/timing/sequences/$sequenceId/start")
        assertEquals(HttpStatusCode.Unauthorized, anonymous.status)
    }
}
