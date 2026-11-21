package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.ResultReleaseService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchResultRequest
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchTeamResultRequest
import de.lambda9.ready2race.backend.app.event.boundary.EventSettingsService
import de.lambda9.ready2race.backend.app.event.entity.EventResultsSettingsRequest
import de.lambda9.ready2race.backend.app.event.entity.PublicResultsVisibility
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * ADR-0122, Entscheidung vom 21.11.2026: Freigabe-Schritt optional. Ohne Schalter bleibt alles
 * wie bisher; mit Schalter ist ein beendeter Lauf öffentlich erst nach „Ergebnis freigeben“, und
 * eine Korrektur nach der Freigabe nimmt sie zurück.
 */
class ResultReleaseTest {


    @Test
    fun releaseGatesPublicResultsOnlyWithTheSwitch() = testComprehension {
        val seeded = seedRaceDay()
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)
        seeded.boats.forEachIndexed { index, boat ->
            !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, boat.registrationId) {
                place = index + 1
            }
        }
        !CompetitionMatchRepo.update(seeded.setupMatchId) { finishedAt = LocalDateTime.now() }

        fun visible() = CompetitionMatchRepo.getMatchResults(
            seeded.eventId, null, 10, PublicResultsVisibility.FINISHED_ONLY
        )

        // Ohne Schalter: wie bisher sofort öffentlich.
        assertEquals(1, (!visible()).size)

        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )
        // Review vom 21.11.2026: Was beim Einschalten schon beendet war, bleibt öffentlich.
        assertEquals(1, (!visible()).size, "Bestand bleibt beim Einschalten öffentlich")
        !ResultReleaseService.revoke(seeded.eventId, seeded.competitionId, seeded.setupMatchId)
        assertEquals(0, (!visible()).size, "mit Schalter: erst nach Freigabe")

        val before = EventChangeMarker.current(seeded.eventId)
        !ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)
        assertTrue(EventChangeMarker.current(seeded.eventId) > before, "Freigabe bumpt")
        assertEquals(1, (!visible()).size)

        val match = (!CompetitionExecutionService.getProgress(seeded.eventId, seeded.competitionId)).dto
            .rounds.flatMap { it.matches }.single()
        assertNotNull(match.resultReleasedAt, "Arbeitsplatz sieht den Stempel")

        // Zeitkorrektur nach der Freigabe nimmt sie zurück.
        !CompetitionExecutionService.updateMatchResult(
            seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER,
            UpdateCompetitionMatchResultRequest(
                teamResults = seeded.boats.mapIndexed { index, boat ->
                    UpdateCompetitionMatchTeamResultRequest(
                        registrationId = boat.registrationId, place = 4 - index, timeString = null,
                        failed = false, failedReason = null, penaltySeconds = null, penaltyNote = null,
                    )
                }
            )
        )
        assertEquals(0, (!visible()).size, "Korrektur nimmt die Freigabe zurück")

        // Rücknahme von Hand.
        !ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)
        !ResultReleaseService.revoke(seeded.eventId, seeded.competitionId, seeded.setupMatchId)
        assertEquals(0, (!visible()).size)
    }

    @Test
    fun onlyAFinishedMatchCanBeReleased() = testComprehension {
        val seeded = seedRaceDay()
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)

        assertKIOFails(CompetitionExecutionError.MatchNotFinished) {
            ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)
        }
        val match = (!CompetitionExecutionService.getProgress(seeded.eventId, seeded.competitionId)).dto
            .rounds.flatMap { it.matches }.single()
        assertNull(match.resultReleasedAt)
    }
}
