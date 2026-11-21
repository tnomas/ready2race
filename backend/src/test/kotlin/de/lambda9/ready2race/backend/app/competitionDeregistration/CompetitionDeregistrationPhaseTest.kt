package de.lambda9.ready2race.backend.app.competitionDeregistration

import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionDeregistration.boundary.CompetitionDeregistrationService
import de.lambda9.ready2race.backend.app.competitionDeregistration.entity.CompetitionDeregistrationError
import de.lambda9.ready2race.backend.app.competitionDeregistration.entity.CompetitionDeregistrationRequest
import de.lambda9.ready2race.backend.app.competitionRegistration.seedClubWithUser
import de.lambda9.ready2race.backend.app.competitionRegistration.seedCompetitionRegistration
import de.lambda9.ready2race.backend.app.competitionRegistration.seedEvent
import de.lambda9.ready2race.backend.app.competitionRegistration.seedNamedParticipant
import de.lambda9.ready2race.backend.app.competitionRegistration.seedSingleCompetition
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_DEREGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Entscheidung vom 21.11.2026: Abmelden geht auch in der Nachmeldephase – für das Vereinskonto bei
 * eigenen Meldungen und für die Meldestelle. Abgemeldet wird eine Meldung, deren Meldefrist vorbei
 * ist; solange sie noch änderbar ist (reguläre Meldephase, Nachmeldung in der Nachmeldephase), wird
 * sie gelöscht statt abgemeldet.
 */
class CompetitionDeregistrationPhaseTest {

    private val reason = CompetitionDeregistrationRequest(reason = "krank")

    @Test
    fun clubDeregistersItsRegularRegistrationDuringLateRegistration() = testComprehension {
        val now = LocalDateTime.now()
        val eventId = seedEvent(now = now.minusDays(1), regularTo = now.minusHours(2), lateRegistrationTo = now.plusDays(1))
        val np = seedNamedParticipant()
        val competitionId = seedSingleCompetition(eventId, np, identifier = "1")
        val club = seedClubWithUser(eventId, "A")
        val registration = seedCompetitionRegistration(competitionId, club, np)

        !CompetitionDeregistrationService.createCompetitionDeregistration(
            club.user, Privilege.Scope.OWN, competitionId, registration, reason
        )
        assertEquals(1, !Jooq.query { fetchCount(COMPETITION_DEREGISTRATION) })
    }

    @Test
    fun lateRegistrationIsStillChangeableDuringLateRegistration() = testComprehension {
        val now = LocalDateTime.now()
        val eventId = seedEvent(now = now.minusDays(1), regularTo = now.minusHours(2), lateRegistrationTo = now.plusDays(1))
        val np = seedNamedParticipant()
        val competitionId = seedSingleCompetition(eventId, np, identifier = "1")
        val club = seedClubWithUser(eventId, "A")
        val registration = seedCompetitionRegistration(competitionId, club, np)
        !Jooq.query {
            update(COMPETITION_REGISTRATION).set(COMPETITION_REGISTRATION.IS_LATE, true)
                .where(COMPETITION_REGISTRATION.ID.eq(registration)).execute()
        }

        assertKIOFails(CompetitionDeregistrationError.RegistrationStillOpen) {
            CompetitionDeregistrationService.createCompetitionDeregistration(
                club.user, Privilege.Scope.GLOBAL, competitionId, registration, reason
            )
        }
    }

    @Test
    fun regularPhaseStillDeletesInsteadOfDeregistering() = testComprehension {
        val now = LocalDateTime.now()
        val eventId = seedEvent(now = now.minusDays(1))
        val np = seedNamedParticipant()
        val competitionId = seedSingleCompetition(eventId, np, identifier = "1")
        val club = seedClubWithUser(eventId, "A")
        val registration = seedCompetitionRegistration(competitionId, club, np)

        assertKIOFails(CompetitionDeregistrationError.RegistrationStillOpen) {
            CompetitionDeregistrationService.createCompetitionDeregistration(
                club.user, Privilege.Scope.GLOBAL, competitionId, registration, reason
            )
        }
    }

    @Test
    fun clubMayNotDeregisterAForeignRegistration() = testComprehension {
        val now = LocalDateTime.now()
        val eventId = seedEvent(now = now.minusDays(1), regularTo = now.minusHours(2))
        val np = seedNamedParticipant()
        val competitionId = seedSingleCompetition(eventId, np, identifier = "1")
        val owner = seedClubWithUser(eventId, "A")
        val stranger = seedClubWithUser(eventId, "B")
        val registration = seedCompetitionRegistration(competitionId, owner, np)

        assertKIOFails(AuthError.PrivilegeMissing) {
            CompetitionDeregistrationService.createCompetitionDeregistration(
                stranger.user, Privilege.Scope.OWN, competitionId, registration, reason
            )
        }
        assertKIOFails(AuthError.PrivilegeMissing) {
            CompetitionDeregistrationService.removeCompetitionDeregistration(
                stranger.user, Privilege.Scope.OWN, competitionId, registration
            )
        }
    }
}
