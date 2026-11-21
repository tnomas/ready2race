package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.club.boundary.ClubShortNameSettings
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.participant
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventInfoService
import de.lambda9.ready2race.backend.app.timing.boundary.TimingService
import de.lambda9.ready2race.backend.app.timing.entity.TimingTeamDto
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.ClubRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.SubstitutionRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.generated.tables.references.SUBSTITUTION
import de.lambda9.ready2race.backend.database.generated.tables.references.SUBSTITUTION_VIEW
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Befund R-24 der Regatta-Probe: Eine Ummeldung (Ersatzperson) wirkte nur im Startlisten-PDF.
 * Durchführung, öffentliche Live-Sicht und öffentliches Ergebnis zeigten die ersetzte Person.
 * Erwartet: jede Sicht zeigt die Aufstellung nach den Ummeldungen der Runde.
 */
class SubstitutionLineupTest {

    @Test
    fun everyViewShowsTheSubstitute() = testComprehension {
        val seeded = seedRaceDay()
        val replaced = seeded.boats.first()
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)

        // Ersatzperson aus einem anderen Verein als dem meldenden: so zeigt sich auch, welcher
        // Verein an ihr hängt (der eigene, nicht der meldende).
        val otherClub = UUID.randomUUID()
        !CLUB.insert(ClubRecord(id = otherClub, name = "Gastverein", createdAt = RaceDayFixture.now, updatedAt = RaceDayFixture.now))
        val substitute = participant(otherClub, "Hauke", "Rathjen")
        !SUBSTITUTION.insert(
            SubstitutionRecord(
                id = UUID.randomUUID(),
                competitionRegistration = replaced.registrationId,
                competitionSetupRound = seeded.roundId,
                participantOut = replaced.participantId,
                participantIn = substitute,
                namedParticipant = seeded.namedParticipantId,
                orderForRound = 1,
                reason = "Krank",
                createdAt = RaceDayFixture.now,
                updatedAt = RaceDayFixture.now,
            )
        )

        // Rest aus Runde 1: der Verein an der Ummeldung ist der der Person.
        val subView = !Jooq.query { selectFrom(SUBSTITUTION_VIEW).where(SUBSTITUTION_VIEW.COMPETITION_REGISTRATION_ID.eq(replaced.registrationId)).fetch() }
        assertEquals("Gastverein", subView.single { it.competitionRegistrationId == replaced.registrationId }.clubName)

        // Durchführung (und alles, was auf den Runden rechnet: Plätze, Urkunden, Siegerehrung).
        val roundTeam = (!CompetitionSetupService.getSetupRoundsWithMatches(seeded.competitionId))
            .flatMap { it.matches }.flatMap { it.teams }
            .single { it.competitionRegistration == replaced.registrationId }
        assertEquals(listOf("Rathjen"), roundTeam.participants.map { it.lastName }, "Durchführung")
        assertEquals("Gastverein", roundTeam.participants.single().clubName)

        // Befund R-22: Die Durchführung zeigt die Vereinskette der Crew, nie den meldenden Verein.
        val progressTeam = (!CompetitionExecutionService.getProgress(seeded.eventId, seeded.competitionId)).dto
            .rounds.flatMap { it.matches }.flatMap { it.teams }
            .single { it.registrationId == replaced.registrationId }
        assertEquals("Gastverein", progressTeam.actualClubName, "Durchführung: Vereinskette")
        val untouched = (!CompetitionExecutionService.getProgress(seeded.eventId, seeded.competitionId)).dto
            .rounds.flatMap { it.matches }.flatMap { it.teams }
            .single { it.registrationId == seeded.boats[1].registrationId }
        assertEquals(seeded.boats[1].clubName, untouched.actualClubName, "Vereinsboot: der eigene Verein")

        // Posten der Zeitnahme (R-27): Crew nach der Ummeldung und Vereinskette statt meldendem Verein.
        @Suppress("UNCHECKED_CAST")
        val timingTeams = ((!TimingService.getTeams(seeded.eventId)) as ApiResponse.ListDto<TimingTeamDto>).data
        val timingTeam = timingTeams.single { it.teamName == "#1" }
        assertEquals(listOf("Hauke Rathjen"), timingTeam.participantNames, "Posten: Crew")
        assertEquals("Gastverein", timingTeam.clubName, "Posten: Vereinskette")

        // Öffentliche Live-Sicht: laufender Lauf.
        !Jooq.query {
            update(COMPETITION_MATCH)
                .set(COMPETITION_MATCH.ACTIVATED_AT, RaceDayFixture.now)
                .set(COMPETITION_MATCH.STARTED_AT, RaceDayFixture.now)
                .where(COMPETITION_MATCH.COMPETITION_SETUP_MATCH.eq(seeded.setupMatchId))
                .execute()
        }
        val running = (!EventInfoService.getRunningMatches(
            seeded.eventId, 10, ClubShortNameSettings.none, matchIds = listOf(seeded.setupMatchId),
        )).data.single()
        val runningTeam = running.teams.single { it.teamId == replaced.registrationId }
        assertEquals(listOf("Rathjen"), runningTeam.participants.map { it.lastName }, "Live-Sicht")
        assertEquals("Gastverein", runningTeam.clubsFull, "Vereinskette folgt der Ersatzperson")

        // Öffentliches Ergebnis: beendeter Lauf.
        !Jooq.query {
            update(COMPETITION_MATCH_TEAM).set(COMPETITION_MATCH_TEAM.PLACE, 1)
                .where(COMPETITION_MATCH_TEAM.COMPETITION_REGISTRATION.eq(replaced.registrationId)).execute()
            update(COMPETITION_MATCH)
                .set(COMPETITION_MATCH.FINISHED_AT, RaceDayFixture.now)
                .where(COMPETITION_MATCH.COMPETITION_SETUP_MATCH.eq(seeded.setupMatchId))
                .execute()
        }
        val result = (!EventInfoService.getLatestMatchResults(
            seeded.eventId, 10, null, ClubShortNameSettings.none, seeded.setupMatchId, confirmedOnly = true,
        )).data.single()
        val resultTeam = result.teams.single { it.teamId == replaced.registrationId }
        assertEquals(listOf("Rathjen"), resultTeam.participants.map { it.lastName }, "Ergebnis")
    }
}
