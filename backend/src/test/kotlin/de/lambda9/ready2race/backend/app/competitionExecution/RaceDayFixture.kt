package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.competitionSetup.entity.CompetitionSetupPlacesOption
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.app.timingConfig.entity.TimingSystem
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.database.generated.tables.records.*
import de.lambda9.ready2race.backend.database.generated.tables.references.*
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import java.time.LocalDateTime
import java.util.UUID

/**
 * Ein Einer-Wettkampf mit einer Runde „Finale“ (ein Setup-Lauf mit vier Plätzen) und vier Booten
 * aus vier Vereinen, je eine Person. Die Grundlage für die Renntag-Befunde der Regatta-Probe
 * (R-23 Abmeldung vor der Rundenanlage, R-24 Ersatzperson): eine Meldung, eine Person, ein Verein
 * je Boot – so ist jede Abweichung in einer Sicht eindeutig einer Person zuzuordnen.
 */
internal object RaceDayFixture {

    val now: LocalDateTime = LocalDateTime.of(2026, 11, 21, 3, 0)

    data class Boat(
        val registrationId: UUID,
        val clubId: UUID,
        val clubName: String,
        val participantId: UUID,
        val lastName: String,
    )

    data class Seeded(
        val eventId: UUID,
        val competitionId: UUID,
        val roundId: UUID,
        val setupMatchId: UUID,
        val namedParticipantId: UUID,
        /** In Meldungsnummer-Reihenfolge 1..4. */
        val boats: List<Boat>,
    )

    fun TestComprehensionScope<JEnv>.seedRaceDay(): Seeded {
        val eventId = UUID.randomUUID()
        val competitionId = UUID.randomUUID()
        val propertiesId = UUID.randomUUID()
        val roundId = UUID.randomUUID()
        val setupMatchId = UUID.randomUUID()
        val namedParticipantId = UUID.randomUUID()

        !EVENT.insert(
            EventRecord(
                organizer = FIRST_ORGANIZER,
                id = eventId,
                name = "Regatta-Probe",
                timingSystem = TimingSystem.INTERN.name,
                createdAt = now,
                updatedAt = now,
            )
        )
        !COMPETITION.insert(CompetitionRecord(id = competitionId, event = eventId, createdAt = now, updatedAt = now))
        !COMPETITION_PROPERTIES.insert(
            CompetitionPropertiesRecord(
                id = propertiesId,
                competition = competitionId,
                identifier = "2",
                name = "Männer-Einer",
                shortName = "M1x",
            )
        )
        !COMPETITION_SETUP.insert(
            CompetitionSetupRecord(competitionProperties = propertiesId, createdAt = now, updatedAt = now)
        )
        !COMPETITION_SETUP_ROUND.insert(
            CompetitionSetupRoundRecord(
                id = roundId,
                competitionSetup = propertiesId,
                name = "Finale",
                required = true,
                useDefaultSeeding = true,
                placesOption = CompetitionSetupPlacesOption.EQUAL.name,
            )
        )
        !COMPETITION_SETUP_MATCH.insert(
            CompetitionSetupMatchRecord(
                id = setupMatchId,
                competitionSetupRound = roundId,
                weighting = 1,
                teams = 4,
                name = "Finale",
                executionOrder = 1,
            )
        )
        !NAMED_PARTICIPANT.insert(
            NamedParticipantRecord(organizer = FIRST_ORGANIZER, id = namedParticipantId, name = "Ruderer", createdAt = now, updatedAt = now)
        )

        val boats = listOf("Ingwersen", "Sörensen", "Petersen", "Boysen").mapIndexed { index, lastName ->
            val clubId = UUID.randomUUID()
            val clubName = "Ruderverein ${index + 1}"
            val eventRegistrationId = UUID.randomUUID()
            val registrationId = UUID.randomUUID()
            !CLUB.insert(ClubRecord(id = clubId, name = clubName, createdAt = now, updatedAt = now))
            !EVENT_REGISTRATION.insert(
                EventRegistrationRecord(
                    id = eventRegistrationId,
                    event = eventId,
                    club = clubId,
                    createdAt = now,
                    updatedAt = now,
                )
            )
            !COMPETITION_REGISTRATION.insert(
                CompetitionRegistrationRecord(
                    id = registrationId,
                    eventRegistration = eventRegistrationId,
                    competition = competitionId,
                    club = clubId,
                    teamNumber = index + 1,
                    name = "#${index + 1}",
                    createdAt = now,
                    updatedAt = now,
                )
            )
            val participantId = participant(clubId, "Vorname${index + 1}", lastName)
            !COMPETITION_REGISTRATION_NAMED_PARTICIPANT.insert(
                CompetitionRegistrationNamedParticipantRecord(
                    competitionRegistration = registrationId,
                    namedParticipant = namedParticipantId,
                    participant = participantId,
                )
            )
            Boat(registrationId, clubId, clubName, participantId, lastName)
        }

        return Seeded(eventId, competitionId, roundId, setupMatchId, namedParticipantId, boats)
    }

    fun TestComprehensionScope<JEnv>.participant(clubId: UUID, firstname: String, lastname: String): UUID {
        val id = UUID.randomUUID()
        !PARTICIPANT.insert(
            ParticipantRecord(
                id = id,
                club = clubId,
                firstname = firstname,
                lastname = lastname,
                year = 1990,
                gender = Gender.M,
                createdAt = now,
                updatedAt = now,
            )
        )
        return id
    }

    /** Abmeldung wie `CompetitionDeregistrationService` sie vor der Rundenanlage schreibt: ohne Runde. */
    fun TestComprehensionScope<JEnv>.deregisterBeforeRounds(registrationId: UUID) {
        !COMPETITION_DEREGISTRATION.insert(
            CompetitionDeregistrationRecord(
                competitionRegistration = registrationId,
                competitionSetupRound = null,
                reason = "Krankheit",
                createdAt = now,
                updatedAt = now,
            )
        )
    }
}
