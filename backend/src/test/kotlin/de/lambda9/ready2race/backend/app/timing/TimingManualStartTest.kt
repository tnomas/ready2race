package de.lambda9.ready2race.backend.app.timing

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.timing.boundary.TimingService
import de.lambda9.ready2race.backend.app.timing.control.TimingManualStartRepo
import de.lambda9.ready2race.backend.app.timing.control.TimingOfficialTimeRepo
import de.lambda9.ready2race.backend.app.timing.control.TimingTimeMarkRepo
import de.lambda9.ready2race.backend.app.timing.entity.ManualStartRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingError
import de.lambda9.ready2race.backend.app.timing.entity.TimingStationType
import de.lambda9.ready2race.backend.app.timingConfig.entity.TimingSystem
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMECODE
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * „Start nachtragen“ gegen echtes Postgres (Befund N-9 vom 21.12.2026): Zielzeiten ohne Start
 * ergeben keine Zeit; die nachgetragene Startzeit lässt sie sofort richtig rechnen, steht im
 * Protokoll und überschreibt keinen gemessenen Start.
 */
class TimingManualStartTest {

    // Nahe an "jetzt", damit die Uhren-Grenze der Anfrage (ein Tag) nicht greift.
    private val startMillis = System.currentTimeMillis() - 600_000L

    private fun internEvent(eventId: UUID): App<Any?, Unit> = KIO.comprehension {
        val event = (!EventRepo.get(eventId).orDie())!!
        !EventRepo.update(event) { timingSystem = TimingSystem.INTERN.name }.orDie()
        KIO.ok(Unit)
    }

    private fun timecodeMillis(teamId: UUID): App<Any?, Long?> = Jooq.query {
        selectFrom(TIMECODE).where(TIMECODE.ID.eq(teamId)).fetchOne()?.time
    }

    private fun matchStartedAt(setupMatchId: UUID): App<Any?, java.time.LocalDateTime?> = Jooq.query {
        select(COMPETITION_MATCH.STARTED_AT).from(COMPETITION_MATCH)
            .where(COMPETITION_MATCH.COMPETITION_SETUP_MATCH.eq(setupMatchId)).fetchOne()?.value1()
    }

    @Test
    fun finishTimesWithoutStartComputeOnceTheStartIsRecorded() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        !internEvent(eventId)
        !addTestStation(eventId, userId, TimingStationType.START)
        val finishStation = !addTestStation(eventId, userId, TimingStationType.FINISH)
        val fixture = !createTestMatchFixture(eventId, 2)
        val (first, second) = fixture.teamIds

        // Start vergessen: beide Boote sind im Ziel, aber niemand hat den Start gemessen.
        !addAssignedMark(eventId, userId, finishStation, first, startMillis + 245_300L)
        !addAssignedMark(eventId, userId, finishStation, second, startMillis + 251_800L)
        assertNull(!timecodeMillis(first))
        assertNull((!TimingOfficialTimeRepo.getByTeam(first).orDie())?.computedMillis)

        !TimingService.recordManualStart(
            fixture.setupMatchId,
            ManualStartRequest(timestampMillis = startMillis, reason = "Sequenz nicht ausgelöst"),
            eventId,
            userId,
        )

        // Die Zielzeiten rechnen sofort, die Zeiten stehen am Lauf, der Platz kommt mit.
        assertEquals(245_300L, (!TimingOfficialTimeRepo.getByTeam(first).orDie())!!.computedMillis)
        assertEquals(251_800L, (!TimingOfficialTimeRepo.getByTeam(second).orDie())!!.computedMillis)
        assertEquals(245_300L, !timecodeMillis(first))
        assertEquals(1, (!CompetitionMatchTeamRepo.getById(first).orDie())!!.place)
        assertEquals(2, (!CompetitionMatchTeamRepo.getById(second).orDie())!!.place)

        // Der Lauf trägt den Ist-Start, die Marken ihre Herkunft, das Protokoll die Handlung.
        assertNotNull(!matchStartedAt(fixture.setupMatchId))
        val manual = (!TimingTimeMarkRepo.getByEvent(eventId).orDie()).filter { it.source == TimingService.MANUAL_SOURCE }
        assertEquals(2, manual.size)
        assertEquals(setOf(startMillis), manual.map { it.timestampMillis }.toSet())
        val log = (!TimingManualStartRepo.getByMatch(fixture.setupMatchId).orDie()).single()
        assertEquals(userId, log.createdBy)
        assertEquals(startMillis, log.timestampMillis)
        assertEquals(2, log.teamCount)
        assertEquals("Sequenz nicht ausgelöst", log.reason)
    }

    @Test
    fun aMeasuredStartIsNeverOverwritten() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        !internEvent(eventId)
        val startStation = !addTestStation(eventId, userId, TimingStationType.START)
        val finishStation = !addTestStation(eventId, userId, TimingStationType.FINISH)
        val fixture = !createTestMatchFixture(eventId, 2)
        val (measured, forgotten) = fixture.teamIds

        // Ein Boot hat seinen gemessenen Start, das andere nicht.
        !addAssignedMark(eventId, userId, startStation, measured, startMillis)
        !addAssignedMark(eventId, userId, finishStation, measured, startMillis + 200_000L)
        !addAssignedMark(eventId, userId, finishStation, forgotten, startMillis + 230_000L)

        !TimingService.recordManualStart(
            fixture.setupMatchId,
            ManualStartRequest(timestampMillis = startMillis + 10_000L),
            eventId,
            userId,
        )

        // Nur das Boot ohne Start bekommt die nachgetragene Zeit.
        assertEquals(200_000L, (!TimingOfficialTimeRepo.getByTeam(measured).orDie())!!.computedMillis)
        assertEquals(220_000L, (!TimingOfficialTimeRepo.getByTeam(forgotten).orDie())!!.computedMillis)
        assertEquals(1, (!TimingManualStartRepo.getByMatch(fixture.setupMatchId).orDie()).single().teamCount)

        // Jetzt fehlt nichts mehr: ein zweiter Nachtrag wird abgewiesen statt still zu verpuffen.
        assertKIOFails(TimingError.ManualStartNotNeeded) {
            TimingService.recordManualStart(
                fixture.setupMatchId,
                ManualStartRequest(timestampMillis = startMillis),
                eventId,
                userId,
            )
        }
    }

    @Test
    fun rejectsFutureStartMissingStationAndForeignMatch() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        !internEvent(eventId)
        val fixture = !createTestMatchFixture(eventId, 1)

        // Ohne START-Posten gibt es keinen Ort für die Marke.
        assertKIOFails(TimingError.ManualStartNoStation) {
            TimingService.recordManualStart(
                fixture.setupMatchId, ManualStartRequest(timestampMillis = startMillis), eventId, userId,
            )
        }

        !addTestStation(eventId, userId, TimingStationType.START)
        assertKIOFails(TimingError.ManualStartInFuture) {
            TimingService.recordManualStart(
                fixture.setupMatchId,
                ManualStartRequest(timestampMillis = System.currentTimeMillis() + 60_000L),
                eventId,
                userId,
            )
        }

        // Ein Lauf einer anderen Veranstaltung ist an dieser nicht zu finden.
        val (otherEvent, _) = !createTestEventWithAdmin()
        !internEvent(otherEvent)
        assertKIOFails(TimingError.MatchNotFound) {
            TimingService.recordManualStart(
                fixture.setupMatchId, ManualStartRequest(timestampMillis = startMillis), otherEvent, userId,
            )
        }
    }
}
