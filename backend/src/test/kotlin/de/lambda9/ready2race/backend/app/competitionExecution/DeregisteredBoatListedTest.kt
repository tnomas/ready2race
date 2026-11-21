package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.deregisterBeforeRounds
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchRequest
import de.lambda9.ready2race.backend.app.competitionExecution.entity.UpdateCompetitionMatchTeamRequest
import de.lambda9.ready2race.backend.app.timing.control.TimingMatchRepo
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.testing.testComprehension
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Entscheidung vom 21.11.2026: Ein abgemeldetes Boot „bekommt keine Platzzahl, aber taucht mit
 * auf“. Es steht in jeder Liste der Boote eines Laufs bzw. Wettkampfs als abgemeldet, ohne Platz,
 * am Ende – und ist kein Starter.
 */
class DeregisteredBoatListedTest {

    @Test
    fun deregisteredBoatIsListedButNoStarterAndWithoutPlace() = testComprehension {
        val seeded = seedRaceDay()
        val withdrawn = seeded.boats.first()
        deregisterBeforeRounds(withdrawn.registrationId)
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)

        // Durchführung: das Boot steht mit, als abgemeldet.
        val progressTeams = (!CompetitionExecutionService.getProgress(seeded.eventId, seeded.competitionId)).dto
            .rounds.flatMap { it.matches }.flatMap { it.teams }
        assertEquals(4, progressTeams.size, "Durchführung listet alle vier Boote")
        assertTrue(progressTeams.single { it.registrationId == withdrawn.registrationId }.deregistered)

        // Öffentliche Start- und Ergebnislisten: mit, als abgemeldet.
        for (rows in listOf(
            !CompetitionMatchTeamRepo.getTeamsForUpcomingMatch(seeded.setupMatchId),
            !CompetitionMatchTeamRepo.getTeamForRunningMatch(seeded.setupMatchId),
            !CompetitionMatchTeamRepo.getTeamsForMatchResult(seeded.setupMatchId),
        )) {
            val row = rows.single { it[COMPETITION_MATCH_TEAM.COMPETITION_REGISTRATION] == withdrawn.registrationId }
            assertTrue(row.get("deregistered", Boolean::class.java))
        }

        // Kein Starter: nicht auf den Posten.
        val timingTeams = (!TimingMatchRepo.getMatchTeamsByEvent(seeded.eventId))
            .filter { it.setupMatchId == seeded.setupMatchId }
        assertEquals(3, timingTeams.size)

        // Start mit drei Booten, Ergebnis, dann die Wettkampf-Platzierung.
        seeded.boats.drop(1).forEachIndexed { index, boat ->
            !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, boat.registrationId) {
                place = index + 1
            }
        }
        val places = (!CompetitionExecutionService.getCompetitionPlaces(
            seeded.eventId, seeded.competitionId, Privilege.Scope.GLOBAL
        )).data
        assertEquals(4, places.size)
        val last = places.last()
        assertEquals(withdrawn.registrationId, last.competitionRegistrationId, "abgemeldet ans Ende")
        assertTrue(last.deregistered)
        assertNull(last.place, "keine Platzzahl")
        assertNull(last.categoryPlace)
        assertTrue(places.dropLast(1).none { it.place == null })
    }

    @Test
    fun editingStartNumbersToleratesTheListedDeregisteredRow() = testComprehension {
        val seeded = seedRaceDay()
        val withdrawn = seeded.boats.first()
        deregisterBeforeRounds(withdrawn.registrationId)
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)

        // Die Oberfläche schickt alle Zeilen, die die Durchführung zeigt - auch die abgemeldete.
        val request = UpdateCompetitionMatchRequest(
            startTime = null,
            teams = seeded.boats.mapIndexed { index, boat ->
                UpdateCompetitionMatchTeamRequest(boat.registrationId, index + 1)
            },
        )
        !CompetitionExecutionService.updateMatchData(seeded.eventId, seeded.setupMatchId, SYSTEM_USER, request)

        val rows = !CompetitionMatchTeamRepo.getByMatch(seeded.setupMatchId)
        assertFalse(rows.single { it.competitionRegistration == withdrawn.registrationId }.out == false)
        assertEquals(4, rows.map { it.startNumber }.toSet().size)
    }
}
