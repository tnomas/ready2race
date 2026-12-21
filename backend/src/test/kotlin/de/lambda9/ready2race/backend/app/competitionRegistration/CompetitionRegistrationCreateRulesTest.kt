package de.lambda9.ready2race.backend.app.competitionRegistration

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.CompetitionRegistrationLogic
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.CompetitionRegistrationService
import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationError
import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationRequestProperties
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.eventRegistration.entity.CompetitionRegistrationNamedParticipantUpsertDto
import de.lambda9.ready2race.backend.app.eventRegistration.entity.CompetitionRegistrationTeamUpsertDto
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationError
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationUpsertDto
import de.lambda9.ready2race.backend.app.invoice.entity.RegistrationInvoiceType
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.ClubRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionMatchRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionMatchTeamRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupMatchRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupRoundRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_ROUND
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_REGISTRATION
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Anlegen und Löschen einer Meldung hängen an derselben Bedingung (gemeldet am 19.12.2026: Eine
 * leere Meldung ließ sich im Regattabüro anlegen, nach Rundenanlage aber nicht mehr löschen):
 * keine Meldung ohne vollständige Besetzung, keine neue Meldung in einem Wettkampf mit Runden, und
 * die Vereinsmeldung entsteht für das Regattabüro mit dem ersten Boot.
 */
class CompetitionRegistrationCreateRulesTest {

    private fun body(clubId: UUID, crew: List<CompetitionRegistrationNamedParticipantUpsertDto>) =
        CompetitionRegistrationTeamUpsertDto(
            id = null,
            clubId = clubId,
            optionalFees = emptyList(),
            namedParticipants = crew,
            ratingCategory = null,
            callbackUrl = "https://example.com/challenge/",
        )

    private fun crewOf(s: SeededRegistrations, participantId: UUID) =
        listOf(CompetitionRegistrationNamedParticipantUpsertDto(s.namedParticipantId, listOf(participantId)))

    private fun withClub(user: AppUserWithPrivilegesRecord, clubId: UUID?) = AppUserWithPrivilegesRecord(
        id = user.id,
        email = user.email,
        firstname = user.firstname,
        lastname = user.lastname,
        language = user.language,
        club = clubId,
        privileges = emptyArray(),
    )

    private val office = CompetitionRegistrationRequestProperties.Permitted(RegistrationInvoiceType.REGULAR)

    /** Legt dem Wettkampf eine Runde mit einem Lauf an; `team` steht darin, wenn angegeben. */
    private fun TestComprehensionScope<JEnv>.seedRound(competitionId: UUID, team: UUID? = null) {
        val now = LocalDateTime.now()
        val propertiesId = !Jooq.query {
            select(COMPETITION_PROPERTIES.ID).from(COMPETITION_PROPERTIES)
                .where(COMPETITION_PROPERTIES.COMPETITION.eq(competitionId)).fetchOne { it.value1()!! }!!
        }
        val roundId = UUID.randomUUID()
        val matchId = UUID.randomUUID()
        !COMPETITION_SETUP.insert(CompetitionSetupRecord(competitionProperties = propertiesId, createdAt = now, updatedAt = now))
        !COMPETITION_SETUP_ROUND.insert(
            CompetitionSetupRoundRecord(
                id = roundId,
                competitionSetup = propertiesId,
                name = "Finale",
                required = true,
                useDefaultSeeding = true,
                placesOption = "EQUAL",
            )
        )
        !COMPETITION_SETUP_MATCH.insert(
            CompetitionSetupMatchRecord(id = matchId, competitionSetupRound = roundId, weighting = 1, executionOrder = 1)
        )
        !COMPETITION_MATCH.insert(CompetitionMatchRecord(competitionSetupMatch = matchId, createdAt = now, updatedAt = now))
        if (team != null) {
            !COMPETITION_MATCH_TEAM.insert(
                CompetitionMatchTeamRecord(
                    id = UUID.randomUUID(),
                    competitionMatch = matchId,
                    competitionRegistration = team,
                    startNumber = 1,
                    createdAt = now,
                    updatedAt = now,
                )
            )
        }
    }

    private fun countRegistrations(competitionId: UUID) = Jooq.query {
        fetchCount(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.eq(competitionId))
    }

    @Test
    fun everyRoleMustBeNamedExactlyOnce() {
        val a = UUID.randomUUID()
        val b = UUID.randomUUID()
        assertTrue(CompetitionRegistrationLogic.namesEveryRoleOnce(setOf(a, b), listOf(b, a)))
        assertFalse(CompetitionRegistrationLogic.namesEveryRoleOnce(setOf(a, b), emptyList()), "leere Meldung")
        assertFalse(CompetitionRegistrationLogic.namesEveryRoleOnce(setOf(a, b), listOf(a)), "Rolle fehlt")
        assertFalse(CompetitionRegistrationLogic.namesEveryRoleOnce(setOf(a), listOf(a, a)), "Rolle doppelt")
        assertFalse(CompetitionRegistrationLogic.namesEveryRoleOnce(setOf(a), listOf(a, b)), "fremde Rolle")
        assertTrue(CompetitionRegistrationLogic.namesEveryRoleOnce(emptySet(), emptyList()))
    }

    @Test
    fun anEmptyRegistrationIsNotCreated() = testComprehension {
        val s = seedRegistrations()

        assertKIOFails(CompetitionRegistrationError.RegistrationInvalid) {
            CompetitionRegistrationService.create(
                body(s.a.clubId, emptyList()), s.eventId, s.competitionId, Privilege.Scope.GLOBAL, s.a.user, office,
            )
        }
        assertEquals(1, !countRegistrations(s.competitionId), "nur Bs Meldung")
    }

    @Test
    fun anExistingRegistrationCannotBeEmptied() = testComprehension {
        val s = seedRegistrations()

        assertKIOFails(CompetitionRegistrationError.RegistrationInvalid) {
            CompetitionRegistrationService.update(
                body(s.b.clubId, emptyList()), s.eventId, s.competitionId, s.registrationOfB,
                Privilege.Scope.GLOBAL, s.b.user, office,
            )
        }
    }

    @Test
    fun noNewRegistrationOnceTheCompetitionHasRounds() = testComprehension {
        val s = seedRegistrations()
        seedRound(s.competitionId, team = s.registrationOfB)

        // Dieselbe Bedingung, aus der das Löschen abgelehnt wird - beides oder keines.
        assertKIOFails(CompetitionRegistrationError.RoundAlreadyExisting) {
            CompetitionRegistrationService.create(
                body(s.a.clubId, crewOf(s, s.a.participantId)), s.eventId, s.competitionId,
                Privilege.Scope.GLOBAL, s.a.user, office,
            )
        }
        assertKIOFails(CompetitionRegistrationError.RoundAlreadyExisting) {
            CompetitionRegistrationService.delete(
                s.eventId, s.competitionId, s.registrationOfB, Privilege.Scope.GLOBAL, s.a.user,
            )
        }
    }

    @Test
    fun theOfficeRegistersTheFirstBoatOfAClubWithoutEventRegistration() = testComprehension {
        val s = seedRegistrations()
        val now = LocalDateTime.now()
        val clubId = UUID.randomUUID()
        !CLUB.insert(ClubRecord(id = clubId, name = "Neuer Verein $clubId", createdAt = now, updatedAt = now))
        val participantId = seedParticipant(clubId, "Neu")
        val crew = listOf(CompetitionRegistrationNamedParticipantUpsertDto(s.namedParticipantId, listOf(participantId)))

        // Ein Verein selbst legt seine Vereinsmeldung weiter über den Meldeassistenten an.
        assertKIOFails(CompetitionRegistrationError.EventRegistrationNotFound) {
            CompetitionRegistrationService.create(
                body(clubId, crew), s.eventId, s.competitionId, Privilege.Scope.OWN,
                withClub(s.a.user, clubId), CompetitionRegistrationRequestProperties.None,
            )
        }

        !CompetitionRegistrationService.create(
            body(clubId, crew), s.eventId, s.competitionId, Privilege.Scope.GLOBAL, s.a.user, office,
        )

        val eventRegistration = !Jooq.query {
            selectFrom(EVENT_REGISTRATION)
                .where(EVENT_REGISTRATION.EVENT.eq(s.eventId).and(EVENT_REGISTRATION.CLUB.eq(clubId)))
                .fetchOne()
        }
        assertNotNull(eventRegistration, "Vereinsmeldung entsteht mit dem ersten Boot")
        assertNull(eventRegistration.eventDocumentsOfficiallyAcceptedAt, "Dokumente bestätigt nur der Verein")
    }

    @Test
    fun aClubRegistrationWithABoatInARoundIsNotDeleted() = testComprehension {
        val s = seedRegistrations()

        seedRound(s.competitionId, team = s.registrationOfB)
        assertKIOFails(EventRegistrationError.RoundAlreadyExisting) {
            EventRegistrationService.deleteRegistration(s.b.eventRegistrationId)
        }

        // Ohne Boot in einem Lauf bleibt das Löschen der Vereinsmeldung möglich.
        !EventRegistrationService.deleteRegistration(s.a.eventRegistrationId)
    }

    @Test
    fun theOfficeRegistersOnBehalfOfAClub() = testComprehension {
        val s = seedRegistrations()
        val now = LocalDateTime.now()
        val clubId = UUID.randomUUID()
        !CLUB.insert(ClubRecord(id = clubId, name = "Fremder Verein $clubId", createdAt = now, updatedAt = now))
        val office = withClub(s.a.user, null)
        val request = EventRegistrationUpsertDto(
            participants = emptyList(),
            competitionRegistrations = emptyList(),
            message = "vom Regattabüro erfasst",
            callbackUrl = "https://example.com/challenge/",
        )

        // Ohne Verein kein Melden (wie bisher) ...
        assertKIOFails(EventRegistrationError.RegistrationClosed) {
            EventRegistrationService.upsertRegistrationForEvent(s.eventId, request, office)
        }
        // ... ein unbekannter Verein ist kein Ziel ...
        assertKIOFails(EventRegistrationError.NotFound) {
            EventRegistrationService.upsertRegistrationForEvent(s.eventId, request, office, UUID.randomUUID())
        }
        // ... für einen bestehenden Verein entsteht die Vereinsmeldung, ohne bestätigte Dokumente.
        !EventRegistrationService.upsertRegistrationForEvent(s.eventId, request, office, clubId)

        val created = !Jooq.query {
            selectFrom(EVENT_REGISTRATION)
                .where(EVENT_REGISTRATION.EVENT.eq(s.eventId).and(EVENT_REGISTRATION.CLUB.eq(clubId)))
                .fetchOne()
        }
        assertNotNull(created)
        assertEquals("vom Regattabüro erfasst", created.message)
        assertNull(created.eventDocumentsOfficiallyAcceptedAt)
    }
}
