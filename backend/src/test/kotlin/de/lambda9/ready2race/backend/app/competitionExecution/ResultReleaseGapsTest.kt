package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.ResultReleaseService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.ResultRelease
import de.lambda9.ready2race.backend.app.event.boundary.EventSettingsService
import de.lambda9.ready2race.backend.app.event.entity.EventResultsSettingsRequest
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventInfoService
import de.lambda9.ready2race.backend.app.results.control.ResultsRepo
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import java.util.UUID
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Lücken der Ergebnis-Freigabe (ADR-0122), geschlossen im Review vom 21.11.2026:
 * - Schalter nachträglich einschalten: schon beendete Läufe bleiben öffentlich (sie waren es).
 * - Öffentliche Platzierungen und das Ergebnis-PDF folgen der Freigabe.
 * - Die öffentliche Ergebnisliste zeigt einen beendeten, nicht freigegebenen Lauf als
 *   „Ergebnis folgt“ – ohne Plätze, Zeiten, Strafen, Ausscheidung; Arbeitsplätze sehen alles.
 */
class ResultReleaseGapsTest {

    private fun TestComprehensionScope<JEnv>.finishWithPlaces(seeded: RaceDayFixture.Seeded) {
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)
        seeded.boats.forEachIndexed { index, boat ->
            !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, boat.registrationId) {
                place = index + 1
            }
        }
        !CompetitionMatchRepo.update(seeded.setupMatchId) { finishedAt = LocalDateTime.now() }
    }

    private fun publish(eventId: UUID) = Jooq.query {
        update(EVENT).set(EVENT.PUBLISHED, true).where(EVENT.ID.eq(eventId)).execute()
    }

    @Test
    fun switchingOnKeepsAlreadyFinishedMatchesPublic() = testComprehension {
        val seeded = seedRaceDay()
        finishWithPlaces(seeded)

        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )

        val match = assertNotNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seeded.setupMatchId) })
        assertNotNull(match.resultReleasedAt, "was schon öffentlich war, bleibt öffentlich")
        assertFalse(!ResultRelease.competitionHasUnreleasedResults(seeded.competitionId))

        // Erneutes Speichern mit eingeschaltetem Schalter stempelt nichts Neues.
        !ResultReleaseService.revoke(seeded.eventId, seeded.competitionId, seeded.setupMatchId)
        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )
        val again = assertNotNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seeded.setupMatchId) })
        assertNull(again.resultReleasedAt, "nur das Einschalten übernimmt den Bestand")
    }

    @Test
    fun publicPlacesAndDocumentFollowTheRelease() = testComprehension {
        val seeded = seedRaceDay()
        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )
        finishWithPlaces(seeded)

        assertTrue(!ResultRelease.competitionHasUnreleasedResults(seeded.competitionId))
        val hidden = (!CompetitionExecutionService.getCompetitionPlaces(
            seeded.eventId, seeded.competitionId, Privilege.Scope.GLOBAL, releasedOnly = true
        )).data
        assertEquals(0, hidden.size, "öffentlich: keine Platzierung vor der Freigabe")
        val workplace = (!CompetitionExecutionService.getCompetitionPlaces(
            seeded.eventId, seeded.competitionId, Privilege.Scope.GLOBAL, releasedOnly = false
        )).data
        assertEquals(seeded.boats.size, workplace.size, "Arbeitsplatz sieht alles")

        !ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)
        assertFalse(!ResultRelease.competitionHasUnreleasedResults(seeded.competitionId))
        val released = (!CompetitionExecutionService.getCompetitionPlaces(
            seeded.eventId, seeded.competitionId, Privilege.Scope.GLOBAL, releasedOnly = true
        )).data
        assertEquals(seeded.boats.size, released.size)
    }

    @Test
    fun publicListShowsAFinishedUnreleasedMatchAsPending() = testComprehension {
        val seeded = seedRaceDay()
        !publish(seeded.eventId)
        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )
        finishWithPlaces(seeded)

        val public = (!EventInfoService.getLatestMatchResults(seeded.eventId, 10, null)).data.single()
        assertTrue(public.resultPending, "beendet – Ergebnis folgt")
        assertTrue(public.teams.isNotEmpty(), "die Boote stehen mit")
        assertTrue(public.teams.all { it.place == null && it.timeString == null && !it.failed })
        assertTrue(public.teams.all { it.categoryPlace == null && it.penaltySeconds == null })

        // Die Wettkampfauswahl führt den Wettkampf, damit „Ergebnis folgt“ erreichbar ist.
        assertEquals(1, (!ResultsRepo.getEventsHavingResultsByEventIds(listOf(seeded.eventId))).size)

        val workplace = (!EventInfoService.getLatestMatchResults(
            seeded.eventId, 10, null, includeUnreleased = true
        )).data.single()
        assertFalse(workplace.resultPending)
        assertTrue(workplace.teams.any { it.place != null }, "Arbeitsplatz (Sprecher) sieht das Ergebnis")
        // … aber gekennzeichnet: noch nicht freigegeben, nicht ansagen wie ein bestätigtes.
        assertTrue(workplace.awaitingRelease, "Arbeitsplatz erfährt, dass die Freigabe fehlt")
        assertFalse(public.awaitingRelease, "die öffentliche Sicht sagt „Ergebnis folgt“, nicht mehr")

        !ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)
        val released = (!EventInfoService.getLatestMatchResults(seeded.eventId, 10, null)).data.single()
        assertFalse(released.resultPending)
        assertTrue(released.teams.any { it.place != null })
        val workplaceAfter = (!EventInfoService.getLatestMatchResults(
            seeded.eventId, 10, null, includeUnreleased = true
        )).data.single()
        assertFalse(workplaceAfter.awaitingRelease)
    }

    /**
     * Die Stream-Grafik „Ergebnis“ (AUTO) zeigt das jüngste Ergebnis ab `updatedAt` für ihre Dauer
     * (StreamSceneResolver.autoResult). Mit Freigabepflicht sieht der Stream das Ergebnis erst nach der
     * Freigabe (RELEASED_ONLY); stand `updatedAt` dann noch auf dem Beenden, war das Fenster längst
     * vorbei und das Ergebnis kam nie automatisch auf Sendung. Die Freigabe ist die Änderung, mit der
     * das Ergebnis öffentlich wird – sie stempelt `updated_at`.
     */
    @Test
    fun releaseStampsTheMatchAsLatestChange() = testComprehension {
        val seeded = seedRaceDay()
        !publish(seeded.eventId)
        !EventSettingsService.updateResults(
            seeded.eventId, SYSTEM_USER, EventResultsSettingsRequest(resultsRequireRelease = true)
        )
        finishWithPlaces(seeded)
        val finishedLongAgo = LocalDateTime.now().minusMinutes(10)
        !CompetitionMatchRepo.update(seeded.setupMatchId) { updatedAt = finishedLongAgo }

        val beforeRelease = LocalDateTime.now().minusSeconds(1)
        !ResultReleaseService.release(seeded.eventId, seeded.competitionId, seeded.setupMatchId, SYSTEM_USER)

        val latest = (!EventInfoService.getLatestMatchResults(seeded.eventId, 10, null)).data.single()
        assertTrue(latest.updatedAt.isAfter(beforeRelease), "Fenster beginnt mit der Freigabe, nicht mit dem Beenden")
    }
}
