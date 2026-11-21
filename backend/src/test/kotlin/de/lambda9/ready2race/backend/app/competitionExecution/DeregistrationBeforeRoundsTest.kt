package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.deregisterBeforeRounds
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.timing.control.TimingMatchRepo
import de.lambda9.ready2race.backend.app.timing.control.TimingTeamRepo
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.testing.testComprehension
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Befund R-23 der Regatta-Probe: Ein Boot, das vor der Rundenanlage abgemeldet wurde (Abmeldung
 * ohne Runde), stand nach dem Anlegen des Finales öffentlich, an den Posten und im „x/n im Ziel“
 * als Starter da. Erwartet: Die Abmeldung ohne Runde gilt für den ganzen Wettkampf.
 */
class DeregistrationBeforeRoundsTest {

    @Test
    fun deregistrationWithoutRoundHoldsForTheRoundCreatedAfterwards() = testComprehension {
        val seeded = seedRaceDay()
        val withdrawn = seeded.boats.first()
        deregisterBeforeRounds(withdrawn.registrationId)

        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)

        // Die Rundenanlage setzt das Boot als nicht fahrende Zeile (Setzplatz für das Freilos).
        val rows = (!CompetitionMatchTeamRepo.getByMatch(seeded.setupMatchId))
        val withdrawnRow = rows.single { it.competitionRegistration == withdrawn.registrationId }
        assertTrue(withdrawnRow.out!!, "abgemeldetes Boot startet nicht")
        assertEquals(3, rows.count { it.out == false })

        // Die Sicht der Runden (Durchführung, Folgerunde, Ergebnisrechnung, PDF) weist es als abgemeldet aus.
        val viewTeam = (!CompetitionSetupService.getSetupRoundsWithMatches(seeded.competitionId))
            .flatMap { it.matches }.flatMap { it.teams }
            .single { it.competitionRegistration == withdrawn.registrationId }
        assertTrue(viewTeam.deregistered, "Sicht der Runde: abgemeldet")

        // Öffentliche Live-Sicht (anstehend und laufend): mit, aber als abgemeldet ausgewiesen
        // (Entscheidung vom 21.11.2026, DeregisteredBoatListedTest) – kein Starter.
        val upcoming = !CompetitionMatchTeamRepo.getTeamsForUpcomingMatch(seeded.setupMatchId)
        assertTrue(
            upcoming.filter { it[COMPETITION_MATCH_TEAM.COMPETITION_REGISTRATION] == withdrawn.registrationId }
                .all { it.get("deregistered", Boolean::class.java) },
            "anstehender Lauf: abgemeldetes Boot nur als abgemeldet",
        )
        val running = !CompetitionMatchTeamRepo.getTeamForRunningMatch(seeded.setupMatchId)
        assertTrue(
            running.filter { it[COMPETITION_MATCH_TEAM.COMPETITION_REGISTRATION] == withdrawn.registrationId }
                .all { it.get("deregistered", Boolean::class.java) },
            "laufender Lauf: abgemeldetes Boot nur als abgemeldet",
        )

        // Posten: Startliste und Erfassungsziele ohne das Boot - dann zählt auch „x/n im Ziel“ richtig.
        val timingTeams = (!TimingMatchRepo.getMatchTeamsByEvent(seeded.eventId))
            .filter { it.setupMatchId == seeded.setupMatchId }
        assertEquals(3, timingTeams.size, "Posten-Startliste: drei Boote")
        assertFalse(timingTeams.any { it.teamId == withdrawnRow.id })
        val captureTargets = (!TimingTeamRepo.getByEvent(seeded.eventId))
            .map { it[COMPETITION_MATCH_TEAM.ID] }
        assertFalse(captureTargets.contains(withdrawnRow.id), "kein Erfassungsziel am Posten")
    }
}
