package de.lambda9.ready2race.backend.app.raceclocker

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.club.SeededClubChain
import de.lambda9.ready2race.backend.app.club.seedClubChain
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerFeedRow
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerMatchTarget
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerRaceRef
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import java.time.LocalDateTime
import java.time.LocalTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * ADR-0122: Eine Korrektur nach der Freigabe nimmt sie zurück – auch wenn sie aus dem
 * RaceClocker-Abruf kommt. Der Abruf läuft aber im Takt durch denselben Lauf; ein unveränderter
 * Feed ist keine Korrektur und darf eine Freigabe nicht wieder kassieren.
 */
class RaceClockerResultReleaseTest {

    private val target = RaceClockerMatchTarget(
        waveName = "08:50 Vorlauf 2 DM",
        race = RaceClockerRaceRef(UUID.randomUUID(), "Kurzstrecke", "https://www.raceclocker.com/7aa7e86d"),
    )

    @Test
    fun anUnchangedFeedKeepsTheReleaseAChangedOneRevokesIt() = testComprehension {
        val seeded = seedClubChain()
        val teamId = (!CompetitionMatchTeamRepo.getByMatch(seeded.matchId)).single().id!!

        assertKIOSucceeds<ApiResponse.NoData> { applyRows(seeded, listOf(row(teamId, "3:21.4"))) }
        release(seeded)

        assertKIOSucceeds<ApiResponse.NoData> { applyRows(seeded, listOf(row(teamId, "3:21.4"))) }
        assertNotNull(releasedAt(seeded), "derselbe Feed ist keine Korrektur")

        assertKIOSucceeds<ApiResponse.NoData> { applyRows(seeded, listOf(row(teamId, "3:22.0"))) }
        assertNull(releasedAt(seeded), "eine neue Zeit aus RaceClocker nimmt die Freigabe zurück")

        release(seeded)
        assertKIOSucceeds<ApiResponse.NoData> { applyRows(seeded, listOf(row(teamId, "In race..."))) }
        assertNull(releasedAt(seeded), "eine in RaceClocker entfernte Zeit nimmt die Freigabe zurück")
    }

    private fun TestComprehensionScope<JEnv>.release(seeded: SeededClubChain) {
        !CompetitionMatchRepo.update(seeded.matchId) {
            resultReleasedAt = LocalDateTime.now()
            resultReleasedBy = SYSTEM_USER
        }
    }

    private fun TestComprehensionScope<JEnv>.releasedAt(seeded: SeededClubChain): LocalDateTime? =
        assertNotNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seeded.matchId) }).resultReleasedAt

    private fun row(teamId: UUID, result: String) = RaceClockerFeedRow(
        name = "Test Mix Nord",
        rank = 1,
        bib = 1,
        wave = target.waveName,
        ids = listOf(teamId),
        result = result,
        start = LocalTime.of(8, 50, 3),
        penaltySeconds = null,
        penaltyNote = null,
    )

    private fun applyRows(
        seeded: SeededClubChain,
        rows: List<RaceClockerFeedRow>,
    ): KIO<JEnv, ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(seeded.competitionId)
        val match = !CompetitionExecutionService.checkUpdateMatchResult(setupRounds, seeded.matchId)
        CompetitionExecutionService.applyRaceClockerRows(match, seeded.matchId, target, rows, SYSTEM_USER)
    }
}
