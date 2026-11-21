package de.lambda9.ready2race.backend.app.timing

import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.deregisterBeforeRounds
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.timing.boundary.TimingService
import de.lambda9.ready2race.backend.app.timing.control.TimingAssignmentRepo
import de.lambda9.ready2race.backend.app.timing.entity.TimingStateDto
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.TimingAssignmentRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.TimingTimeMarkRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMING_TIME_MARK
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Entscheidung vom 21.11.2026 (Review-Befund zu R-23): Eine Marke, die an der Zeile eines Boots
 * hängt, das nicht (mehr) startet (`out`), erscheint am Posten nicht mehr als „ohne Partie“. Sie
 * bleibt in der Datenbank; nur die Markenliste der Posten führt sie nicht.
 */
class OrphanStartMarkTest {

    @Test
    fun markOfANonStartingRowIsNotListed() = testComprehension {
        val seeded = seedRaceDay()
        val withdrawn = seeded.boats.first()
        val starter = seeded.boats.last()
        deregisterBeforeRounds(withdrawn.registrationId)
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)
        val rows = !CompetitionMatchTeamRepo.getByMatch(seeded.setupMatchId)
        val outRow = rows.single { it.competitionRegistration == withdrawn.registrationId }
        val starterRow = rows.single { it.competitionRegistration == starter.registrationId }

        val station = !addTestStation(seeded.eventId, SYSTEM_USER)
        val now = LocalDateTime.now()
        fun mark(team: UUID): UUID {
            val id = UUID.randomUUID()
            !TIMING_TIME_MARK.insert(
                TimingTimeMarkRecord(
                    id = id, event = seeded.eventId, station = station, timestampMillis = 1755430000000,
                    source = "APP_USER", status = "ACTIVE", createdAt = now, createdBy = SYSTEM_USER,
                )
            )
            !TimingAssignmentRepo.create(
                TimingAssignmentRecord(
                    id = UUID.randomUUID(), timeMark = id, competitionMatchTeam = team,
                    createdAt = now, createdBy = SYSTEM_USER, updatedAt = now, updatedBy = SYSTEM_USER,
                )
            )
            return id
        }
        val orphan = mark(outRow.id!!)
        val kept = mark(starterRow.id!!)

        @Suppress("UNCHECKED_CAST")
        val state = (!TimingService.getState(seeded.eventId) as ApiResponse.Dto<TimingStateDto>).dto
        val ids = state.timeMarks.map { it.id }
        assertEquals(listOf(kept), ids.filter { it == kept || it == orphan })
    }
}
