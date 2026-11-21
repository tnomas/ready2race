package de.lambda9.ready2race.backend.app.timing

import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.timing.boundary.TimingOfficialTimeService
import de.lambda9.ready2race.backend.app.timing.entity.PushOfficialTimesRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingStationType
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * ADR-0122: Auch „Zeiten übernehmen“ aus dem Leitstand (manueller Weg ohne Echtzeit-Übernahme)
 * ist eine Ergebniskorrektur und nimmt eine Freigabe zurück.
 */
class TimingPushResultReleaseTest {

    private val startMillis = 1755430000000L
    private val finishMillis = startMillis + 90_000L

    @Test
    fun pushingTimesRevokesTheRelease() = testComprehension {
        val (eventId, userId) = !createTestEventWithAdmin()
        !Jooq.query { update(EVENT).set(EVENT.TIMING_AUTO_APPLY, false).where(EVENT.ID.eq(eventId)).execute() }
        val startStation = !addTestStation(eventId, userId, TimingStationType.START)
        val finishStation = !addTestStation(eventId, userId, TimingStationType.FINISH)
        val teamId = !createTestMatchTeam(eventId)
        val matchId = assertNotNull(!CompetitionMatchTeamRepo.getById(teamId)).competitionMatch!!
        !addAssignedMark(eventId, userId, startStation, teamId, startMillis)
        !addAssignedMark(eventId, userId, finishStation, teamId, finishMillis)

        !CompetitionMatchRepo.update(matchId) {
            finishedAt = LocalDateTime.now()
            resultReleasedAt = LocalDateTime.now()
            resultReleasedBy = userId
        }

        !TimingOfficialTimeService.pushOfficialTimes(eventId, PushOfficialTimesRequest(listOf(teamId)), userId)

        val match = assertNotNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(matchId) })
        assertNull(match.resultReleasedAt, "übernommene Zeiten nehmen die Freigabe zurück")
    }
}
