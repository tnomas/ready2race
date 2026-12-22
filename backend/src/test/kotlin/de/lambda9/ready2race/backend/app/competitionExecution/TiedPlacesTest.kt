package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.AutoRoundProgressionService
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.RoundPlacesLogic
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionCanNotCreateRoundReason
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchTeamWithRegistration
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchWithTeams
import de.lambda9.ready2race.backend.app.competitionExecution.entity.TiedPlacesDto
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchResultRequest
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchTeamResultRequest
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.select
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import io.ktor.http.HttpStatusCode
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Gleichstand an der Rundengrenze (ADR-0140, Befunde N-33 und L-4 vom 22.12.2026): 1, 2, 2 ist eine
 * gültige Platzfolge und hält die nächste Runde nur auf, wo einer der gleich platzierten Plätze
 * ein Setzplatz der Folgerunde ist. Dann antwortet die Rundenanlage mit einem eigenen Grund, und
 * das Regattabüro setzt die Plätze von Hand.
 */
class TiedPlacesTest {

    private val now: LocalDateTime = LocalDateTime.of(2026, 12, 22, 10, 0)

    // --- die Regel, ohne Datenbank ---

    private fun team(place: Int?, startNumber: Int, failed: Boolean = false, out: Boolean = false) =
        CompetitionMatchTeamWithRegistration(
            id = UUID.randomUUID(),
            competitionMatch = UUID.randomUUID(),
            startNumber = startNumber,
            place = place,
            timeString = null,
            placesCalculated = false,
            competitionRegistration = UUID.randomUUID(),
            clubId = UUID.randomUUID(),
            clubName = "Testverein",
            registrationName = null,
            teamNumber = startNumber,
            participants = emptyList(),
            deregistered = false,
            deregistrationReason = null,
            out = out,
            failed = failed,
            failedReason = null,
            penaltySeconds = null,
            penaltyNote = null,
            ratingCategory = null,
            mixedTeamTerm = null,
        )

    private fun match(vararg teams: CompetitionMatchTeamWithRegistration) = CompetitionMatchWithTeams(
        competitionSetupMatch = UUID.randomUUID(),
        startTime = now,
        activatedAt = null,
        startedAt = null,
        finishedAt = now,
        skipped = false,
        raceClockerPolledAt = null,
        raceClockerPollError = null,
        raceClockerAutoPausedAt = null,
        pairingsRecalculatedAt = null,
        clarificationSince = null,
        clarificationReason = null,
        teams = teams.toList(),
    )

    @Test
    fun aTieIsAValidSequenceOfPlaces() {
        assertTrue(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(2, 2), team(2, 3))))
        assertTrue(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(1, 2), team(3, 3))))
        assertTrue(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(2, 2), team(null, 3, failed = true))))
    }

    @Test
    fun aGapOrAMissingPlaceIsNot() {
        // Nach 1, 1 folgt 3, nicht 2.
        assertFalse(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(1, 2), team(2, 3))))
        assertFalse(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(3, 2))))
        assertFalse(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(2, 2), team(null, 3))))
    }

    /** Bestandsdaten: Ein ausgeschiedenes Boot trägt noch einen Platz - das galt und gilt. */
    @Test
    fun anOldFailedBoatWithAPlaceStillCounts() {
        assertTrue(RoundPlacesLogic.placesAreSet(match(team(1, 1), team(2, 2, failed = true), team(3, 3))))
    }

    @Test
    fun aTieTouchesTheNextRoundOnlyWhereATiedBoatWouldTakeASeat() {
        val first = team(1, 1)
        val second = team(2, 2)
        val alsoSecond = team(2, 3)
        val tied = match(first, second, alsoSecond)
        val outcomes = mapOf<UUID, Int?>(first.id to 1, second.id to 4, alsoSecond.id to 5)

        // Nur der Erste kommt weiter: Der Gleichstand um Platz 2 entscheidet nichts.
        assertEquals(emptyList(), RoundPlacesLogic.tiesTouchingNextRound(listOf(tied), outcomes, setOf(1, 2)))
        // Zwei kommen weiter: Einer der beiden Zweiten bekäme den Setzplatz 4.
        assertEquals(
            listOf(TiedPlacesDto(tied.competitionSetupMatch, listOf(2))),
            RoundPlacesLogic.tiesTouchingNextRound(listOf(tied), outcomes, setOf(1, 2, 3, 4)),
        )
        // Alle kommen weiter: Wer gegen wen fährt, hinge an der Startnummer.
        assertEquals(
            listOf(TiedPlacesDto(tied.competitionSetupMatch, listOf(2))),
            RoundPlacesLogic.tiesTouchingNextRound(listOf(tied), outcomes, setOf(1, 2, 3, 4, 5, 6)),
        )
    }

    // --- gegen die Datenbank ---

    private fun TestComprehensionScope<JEnv>.setPlaces(matchId: UUID, placesByStartNumber: Map<Int, Int>) {
        placesByStartNumber.forEach { (startNumber, newPlace) ->
            !COMPETITION_MATCH_TEAM.update(
                f = { place = newPlace },
                condition = { COMPETITION_MATCH.eq(matchId).and(START_NUMBER.eq(startNumber)) },
            )
        }
    }

    private fun TestComprehensionScope<JEnv>.reasons(seed: SeededRoundProgression) =
        (!CompetitionExecutionService.getProgress(seed.eventId, seed.competitionId)).dto

    /**
     * Zwei Boote teilen sich Platz 1 des Vorlaufs, einer von beiden zöge ins Finale: Die Runde
     * entsteht nicht, der Grund ist der Gleichstand - nicht „Plätze fehlen“.
     */
    @Test
    fun aTieForASeatHoldsTheNextRoundBackWithItsOwnReason() = testComprehension {
        val seed = seedTwoRoundCompetition(eventAutoCreate = true)
        finishFirstRound(seed, at = now)
        val tiedMatch = seed.firstRoundMatchIds.first()
        setPlaces(tiedMatch, mapOf(1 to 1, 2 to 1))

        val expected = listOf(TiedPlacesDto(tiedMatch, listOf(1)))
        assertKIOFails(CompetitionExecutionError.TiedPlaces(expected)) {
            CompetitionExecutionService.createNewRound(seed.eventId, seed.competitionId, seed.userId)
        }

        val progress = reasons(seed)
        assertEquals(listOf(CompetitionExecutionCanNotCreateRoundReason.TIED_PLACES), progress.canNotCreateRoundReasons)
        assertEquals(expected, progress.tiedPlaces)

        // Die Automatik legt nichts an und reißt den Aufrufer nicht mit.
        !AutoRoundProgressionService.progressIfRoundComplete(seed.eventId, seed.competitionId, seed.userId)
        assertNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seed.secondRoundSetupMatchId) })
    }

    /** Der Fehler trägt Code und Läufe, damit die Oberfläche sagen kann, was zu tun ist. */
    @Test
    fun theErrorNamesMatchAndPlace() {
        val matchId = UUID.randomUUID()
        val error = CompetitionExecutionError.TiedPlaces(listOf(TiedPlacesDto(matchId, listOf(2)))).respond()

        assertEquals(HttpStatusCode.Conflict, error.status)
        assertEquals(ErrorCode.EXECUTION_TIED_PLACES, error.errorCode)
        assertEquals(mapOf("ties" to listOf(mapOf("matchId" to matchId.toString(), "places" to listOf(2)))), error.details)
    }

    /**
     * Der Ausweg: Das Regattabüro setzt die Plätze von Hand, auch gegen gleiche Zeiten. Der
     * gespeicherte Platz bleibt (nicht aus der Zeit zurückgerechnet), und die Runde entsteht.
     */
    @Test
    fun settingThePlacesByHandResolvesTheTie() = testComprehension {
        val seed = seedTwoRoundCompetition(eventAutoCreate = true)
        finishFirstRound(seed, at = now)
        val tiedMatch = seed.firstRoundMatchIds.first()
        setPlaces(tiedMatch, mapOf(1 to 1, 2 to 1))
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(tiedMatch) }).sortedBy { it.startNumber }

        // Gleiche Zeit, verschiedene Plätze: die Entscheidung des Menschen, Boot 2 vor Boot 1.
        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, tiedMatch, seed.userId,
            UpdateCompetitionMatchResultRequest(
                teamResults = listOf(
                    UpdateCompetitionMatchTeamResultRequest(
                        registrationId = teams[0].competitionRegistration!!,
                        place = 2, timeString = "4:00.1", failed = false, failedReason = null,
                        penaltySeconds = null, penaltyNote = null,
                    ),
                    UpdateCompetitionMatchTeamResultRequest(
                        registrationId = teams[1].competitionRegistration!!,
                        place = 1, timeString = "4:00.1", failed = false, failedReason = null,
                        penaltySeconds = null, penaltyNote = null,
                    ),
                ),
            ),
        )

        val stored = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(tiedMatch) }).sortedBy { it.startNumber }
        assertEquals(listOf(2, 1), stored.map { it.place })
        assertEquals(listOf(false, false), stored.map { it.placesCalculated })

        // Das Speichern stößt die Automatik an: Das Finale steht, mit dem von Hand Ersten.
        val finalTeams = !COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(seed.secondRoundSetupMatchId) }
        assertNotNull(!COMPETITION_MATCH.selectOne { COMPETITION_SETUP_MATCH.eq(seed.secondRoundSetupMatchId) })
        assertTrue(finalTeams.any { it.competitionRegistration == teams[1].competitionRegistration })
        assertFalse(finalTeams.any { it.competitionRegistration == teams[0].competitionRegistration })
        assertEquals(emptyList(), reasons(seed).tiedPlaces)
    }

    /**
     * 1, 2, 2 in einem Vorlauf, aus dem nur der Erste weiterkommt: Der Gleichstand bleibt stehen,
     * die Runde entsteht - vor dem 22.12.2026 hieß das „nicht alle Plätze gesetzt“.
     */
    @Test
    fun aTieBehindTheLastSeatLetsTheRoundThrough() = testComprehension {
        val seed = seedTwoRoundCompetition()
        addThirdBoatToFirstHeat(seed)
        finishFirstRound(seed, at = now)
        setPlaces(seed.firstRoundMatchIds.first(), mapOf(1 to 1, 2 to 2, 3 to 2))

        val progress = reasons(seed)
        assertEquals(emptyList(), progress.canNotCreateRoundReasons)
        assertEquals(emptyList(), progress.tiedPlaces)

        !CompetitionExecutionService.createNewRound(seed.eventId, seed.competitionId, seed.userId)

        val finalTeams = !COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(seed.secondRoundSetupMatchId) }
        assertEquals(2, finalTeams.size)
    }
}
