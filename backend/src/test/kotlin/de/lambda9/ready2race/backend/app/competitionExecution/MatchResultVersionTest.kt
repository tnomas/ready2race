package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchResultRequest
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchTeamResultRequest
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMECODE
import de.lambda9.ready2race.backend.database.select
import de.lambda9.ready2race.testing.ConcurrentTx
import de.lambda9.ready2race.testing.testCommittingComprehension
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.exit.fold
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNotNull
import kotlin.test.fail

/**
 * Zwei Leute am selben Ergebnis (Befund N-18 vom 21.12.2026): Wer auf einem überholten Stand
 * speichert, überschreibt nicht mehr still, sondern bekommt 409 - über den echten Schreibweg und
 * mit der Kennung, die die Ergebnis-Sicht wirklich ausliefert.
 */
class MatchResultVersionTest {

    private fun version(seed: SeededRoundProgression, matchId: UUID): App<Any?, String> =
        CompetitionExecutionService.getProgress(seed.eventId, seed.competitionId).map { response ->
            response.dto.rounds.flatMap { it.matches }.first { it.id == matchId }.resultVersion!!
        }

    private fun request(registrations: List<UUID>, times: List<String>, basedOn: String?) =
        UpdateCompetitionMatchResultRequest(
            teamResults = registrations.mapIndexed { index, registrationId ->
                UpdateCompetitionMatchTeamResultRequest(
                    registrationId = registrationId,
                    place = null,
                    timeString = times[index],
                    failed = false,
                    failedReason = null,
                    penaltySeconds = null,
                    penaltyNote = null,
                )
            },
            basedOnVersion = basedOn,
        )

    private fun storedMillis(teamId: UUID): App<Any?, Long?> = Jooq.query {
        selectFrom(TIMECODE).where(TIMECODE.ID.eq(teamId)).fetchOne()?.time
    }

    @Test
    fun aStaleDialogDoesNotOverwriteTheOtherOnesResult() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val matchId = seed.firstRoundMatchIds.first()
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }
        val registrations = teams.map { it.competitionRegistration!! }

        // Beide Fenster öffnen den Dialog auf demselben Stand.
        val opened = !version(seed, matchId)

        // Das erste Fenster speichert - sein Stand passt.
        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(registrations, listOf("3:30.0", "3:41.0"), opened),
        )
        val afterFirst = !version(seed, matchId)
        assertNotEquals(opened, afterFirst)

        // Das zweite Fenster speichert auf dem alten Stand: abgewiesen, nichts überschrieben.
        assertKIOFails(CompetitionExecutionError.MatchResultChanged) {
            CompetitionExecutionService.updateMatchResult(
                seed.eventId, seed.competitionId, matchId, seed.userId,
                request(registrations, listOf("3:45.0", "3:50.0"), opened),
            )
        }
        assertEquals(210_000L, !storedMillis(teams[0].id!!))
        assertEquals(afterFirst, !version(seed, matchId))

        // Nach dem Neuladen (neuer Stand) geht dieselbe Eingabe durch.
        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(registrations, listOf("3:45.0", "3:50.0"), afterFirst),
        )
        assertEquals(225_000L, !storedMillis(teams[0].id!!))
    }

    /** Ohne Kennung bleibt das Speichern wie bisher - ältere Aufrufer brechen nicht. */
    @Test
    fun withoutAVersionNothingIsChecked() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val matchId = seed.firstRoundMatchIds.first()
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }

        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(teams.map { it.competitionRegistration!! }, listOf("3:30.0", "3:41.0"), null),
        )
        assertNotNull(!storedMillis(teams[0].id!!))
    }

    /** Dasselbe noch einmal zu speichern ändert die Kennung nicht - ein offener Dialog bleibt gültig. */
    @Test
    fun savingTheSameResultKeepsTheVersion() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val matchId = seed.firstRoundMatchIds.first()
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }
        val registrations = teams.map { it.competitionRegistration!! }

        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(registrations, listOf("3:30.0", "3:41.0"), null),
        )
        val first = !version(seed, matchId)
        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(registrations, listOf("3:30.0", "3:41.0"), first),
        )
        assertEquals(first, !version(seed, matchId))
    }

    /**
     * Ein Lauf mit einem `out`-Platzhalter (das ausgeschiedene Boot der Vorrunde auf seinem Setzplatz):
     * Die Sicht listet ihn nicht, die Prüfung zählte ihn mit - die Kennungen stimmten nie überein, und
     * jedes Speichern aus der Oberfläche endete in 409 (zweiter Durchlauf vom 22.12.2026, Befund L-5).
     */
    @Test
    fun aPlaceholderRowDoesNotBreakTheVersion() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val matchId = seed.firstRoundMatchIds.first()
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }
        !Jooq.query {
            update(COMPETITION_MATCH_TEAM).set(COMPETITION_MATCH_TEAM.OUT, true)
                .where(COMPETITION_MATCH_TEAM.ID.eq(teams.last().id)).execute()
        }
        val racing = teams.first()

        val shown = !version(seed, matchId)
        !CompetitionExecutionService.updateMatchResult(
            seed.eventId, seed.competitionId, matchId, seed.userId,
            request(listOf(racing.competitionRegistration!!), listOf("3:30.0"), shown),
        )
        assertEquals(210_000L, !storedMillis(racing.id!!))
        assertNotEquals(shown, !version(seed, matchId))
    }

    /**
     * Dieselben zwei Fenster, aber wirklich gleichzeitig: Das zweite Speichern beginnt, bevor das
     * erste committet hat. Ohne Sperre am Lauf liest es noch den alten Stand, besteht die Prüfung
     * und überschreibt nach dem Commit des ersten - genau das stille Überschreiben, das die
     * Kennung verhindern soll. Mit Sperre wartet es und prüft danach gegen den neuen Stand.
     */
    @Test
    fun twoSavesAtTheSameMomentDoNotOverwriteEachOther() = testCommittingComprehension {
        val seed = seedTwoRoundCompetition()
        val matchId = seed.firstRoundMatchIds.first()
        val teams = (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }
        val registrations = teams.map { it.competitionRegistration!! }
        val opened = !version(seed, matchId)

        val (_, second) = ConcurrentTx.runHoldingFirst(
            env,
            first = CompetitionExecutionService.updateMatchResult(
                seed.eventId, seed.competitionId, matchId, seed.userId,
                request(registrations, listOf("3:30.0", "3:41.0"), opened),
            ),
            second = CompetitionExecutionService.updateMatchResult(
                seed.eventId, seed.competitionId, matchId, seed.userId,
                request(registrations, listOf("3:45.0", "3:50.0"), opened),
            ),
        )

        second.fold(
            onSuccess = { fail("Das zweite gleichzeitige Speichern hat das erste überschrieben") },
            onError = { assertEquals(CompetitionExecutionError.MatchResultChanged, it) },
            onDefect = { fail("Das zweite Speichern starb: $it") },
        )
        assertEquals(210_000L, !storedMillis(teams[0].id!!))
    }
}
