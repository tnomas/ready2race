package de.lambda9.ready2race.backend.app.eventRegistration

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.CompetitionRegistrationService
import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationSort
import de.lambda9.ready2race.backend.app.eventRegistration.control.EventRegistrationRepo
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationResultData
import de.lambda9.ready2race.backend.app.participant.boundary.ParticipantService
import de.lambda9.ready2race.backend.app.participant.entity.ParticipantForEventSort
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.testing.testComprehension
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * R-15: Angezeigt wird der Verein, den die Person trägt, nicht der meldende Verein (Glossar
 * „Meldender Verein“). Belegt am vereinsgemischten Boot: die Person des anderen Vereins stand in
 * Meldungsliste, Bedingungsdialog und Meldeergebnis mit dem Verein der Meldung.
 */
class ClubOfAthleteTest {

    @Test
    fun registrationListShowsTheClubOfTheAthlete() = testComprehension {
        val m = seedMixedBoat()
        val admin = AppUserWithPrivilegesRecord(id = m.seeded.user.id, club = null)
        val page = !CompetitionRegistrationService.registrationPage(
            PaginationParameters<CompetitionRegistrationSort>(null, null, null, null),
            m.seeded.competitionId, Privilege.Scope.GLOBAL, admin,
        )
        val persons = page.data.single().namedParticipants.flatMap { it.participants }.associateBy { it.id }
        assertEquals(m.foreignClubName, persons.getValue(m.foreign).clubName)
        assertEquals(m.seeded.clubId, persons.getValue(m.foreign).clubId, "clubId bleibt der meldende Verein (Sichtbarkeit)")
        assert(persons.getValue(m.seeded.participant1).clubName.startsWith("Ruderclub Test"))
    }

    @Test
    fun participantsOfEventShowTheClubOfTheAthleteAndStayVisibleToTheRegisteringClub() = testComprehension {
        val m = seedMixedBoat()
        val page = !ParticipantService.pageForEvent(
            PaginationParameters<ParticipantForEventSort>(null, null, null, null),
            m.seeded.eventId, m.seeded.clubId, Privilege.Scope.OWN,
        )
        val foreign = page.data.single { it.id == m.foreign }
        assertEquals(m.foreignClubName, foreign.clubName)
    }

    @Test
    fun registrationResultPrintsTheClubsOfTheCrew() = testComprehension {
        val m = seedMixedBoat()
        val result = !EventRegistrationRepo.getRegistrationResult(m.seeded.eventId)
        val team = EventRegistrationResultData.fromPersisted(result!!).competitionRegistrations.single().teams.single()
        assertEquals(setOf(m.foreignClubName, "Ruderclub Test ${m.seeded.clubId}"), team.participants.map { it.clubWorn }.toSet())
        assert(team.actualClubName!!.contains(" / ")) { "Vereinskette statt meldendem Verein: ${team.actualClubName}" }
    }
}
