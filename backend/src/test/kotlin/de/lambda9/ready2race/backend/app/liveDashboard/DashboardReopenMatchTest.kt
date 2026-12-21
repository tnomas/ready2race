package de.lambda9.ready2race.backend.app.liveDashboard

import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionExecution.finishFirstRound
import de.lambda9.ready2race.backend.app.competitionExecution.seedTwoRoundCompetition
import de.lambda9.ready2race.backend.app.event.entity.ChainProgressionMode
import de.lambda9.ready2race.backend.app.liveDashboard.boundary.LiveDashboardService
import de.lambda9.ready2race.backend.app.liveDashboard.entity.LiveDashboardError
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * „Wieder öffnen“ am Steg (ADR-0138, Befund N-14 vom 21.12.2026): Wer am Schiedsrichter-Dashboard
 * beendet, nimmt einen versehentlichen Klick dort auch zurück - solange nichts Unumkehrbares
 * entstanden ist.
 */
class DashboardReopenMatchTest {

    private val at = LocalDateTime.of(2026, 8, 14, 10, 30)

    @Test
    fun aFinishedMatchOpensAgainAndLosesItsRelease() = testComprehension {
        val seed = seedTwoRoundCompetition()
        finishFirstRound(seed, at)
        val matchId = seed.firstRoundMatchIds.first()
        !COMPETITION_MATCH.update(
            f = { resultReleasedAt = at },
            condition = { COMPETITION_SETUP_MATCH.eq(matchId) },
        )

        !LiveDashboardService.reopenMatch(seed.eventId, matchId, seed.userId)

        val match = !COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(matchId) }
        assertNull(match!!.finishedAt)
        // Nicht mehr beendet heißt auch: nicht mehr öffentlich freigegeben (ADR-0122).
        assertNull(match.resultReleasedAt)
        // Der andere Lauf der Runde bleibt, wie er war.
        val other = !COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seed.firstRoundMatchIds.last()) }
        assertNotNull(other!!.finishedAt)
    }

    /** Die Grenze: Ist die nächste Runde schon entstanden, öffnet der Steg nichts mehr. */
    @Test
    fun theNextRoundLocksTheWayBack() = testComprehension {
        val seed = seedTwoRoundCompetition()
        finishFirstRound(seed, at)
        !CompetitionExecutionService.createNewRound(seed.eventId, seed.competitionId, seed.userId)

        assertKIOFails(CompetitionExecutionError.MatchResultsLocked) {
            LiveDashboardService.reopenMatch(seed.eventId, seed.firstRoundMatchIds.first(), seed.userId)
        }
        val match = !COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seed.firstRoundMatchIds.first()) }
        assertNotNull(match!!.finishedAt)
    }

    /** Wo nur das Regattabüro beendet, nimmt auch nur das Regattabüro zurück. */
    @Test
    fun reservedForTheOfficeWhereFinishingIs() = testComprehension {
        val seed = seedTwoRoundCompetition()
        finishFirstRound(seed, at)
        !EVENT.update(
            f = { chainProgressionMode = ChainProgressionMode.REGATTABUERO.name },
            condition = { ID.eq(seed.eventId) },
        )

        assertKIOFails(LiveDashboardError.FinishReservedForOffice) {
            LiveDashboardService.reopenMatch(seed.eventId, seed.firstRoundMatchIds.first(), seed.userId)
        }
    }

    /** Ein Lauf einer anderen Veranstaltung ist unter dieser nicht zu finden. */
    @Test
    fun aForeignMatchIsNotFound() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val other = seedTwoRoundCompetition()
        finishFirstRound(other, at)
        val foreign = other.firstRoundMatchIds.first()

        assertKIOFails(LiveDashboardError.MatchNotFound(foreign)) {
            LiveDashboardService.reopenMatch(seed.eventId, foreign, seed.userId)
        }
    }
}
