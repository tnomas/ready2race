package de.lambda9.ready2race.backend.app.eventRegistration

import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationTemplateDto
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationUpsertDto
import de.lambda9.ready2race.backend.app.material.SeededTeamEvent
import de.lambda9.ready2race.backend.app.material.seedOpenTeamEvent
import de.lambda9.ready2race.backend.app.material.seedTime
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.ClubRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION_NAMED_PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * R-16: Ein Verein mit vereinsgemischtem Boot (Person eines anderen Vereins, Schalter „Personen
 * anderer Vereine melden") muss seine Meldung im Meldeassistenten weiter ändern können. Vorher
 * fehlte die fremde Person in der Personenliste des Templates; der Assistent zeigte sie nicht und
 * das Speichern scheiterte mit `EVENT_REGISTRATION_TEAM_PARTICIPANT_NOT_FOUND`.
 */
class EventRegistrationMixedClubResaveTest {

    private data class Mixed(val seeded: SeededTeamEvent, val foreignClubName: String, val foreign: UUID, val team: UUID)

    private fun TestComprehensionScope<JEnv>.seedMixedBoat(): Mixed {
        val seeded = seedOpenTeamEvent()
        !Jooq.query {
            update(EVENT).set(EVENT.CROSS_CLUB_REGISTRATION, true).where(EVENT.ID.eq(seeded.eventId)).execute()
        }
        val otherClub = UUID.randomUUID()
        val otherClubName = "Glücksburger Ruder-Gesellschaft $otherClub"
        !CLUB.insert(ClubRecord(id = otherClub, name = otherClubName, createdAt = seedTime, updatedAt = seedTime))
        val foreign = UUID.randomUUID()
        !PARTICIPANT.insert(
            ParticipantRecord(
                id = foreign, club = otherClub, firstname = "Keno", lastname = "Paulsen", year = 1990,
                gender = Gender.M, external = false, createdAt = seedTime, updatedAt = seedTime,
            )
        )
        val team = UUID.randomUUID()
        // Erstmeldung mit der fremden Person (Schalter an) - wie über die Wettkampfseite.
        !EventRegistrationService.upsertRegistrationForEvent(
            seeded.eventId, payload(seeded, team, listOf(seeded.participant1, foreign), listOf(seeded.participant1, foreign)), seeded.user,
        )
        return Mixed(seeded, otherClubName, foreign, team)
    }

    /** Körper von `POST /event/{eventId}/register` wie `formDataToRequest` ihn baut. */
    private fun payload(seeded: SeededTeamEvent, team: UUID, persons: List<UUID>, crew: List<UUID>): EventRegistrationUpsertDto {
        fun participant(id: UUID) = """{"id":"$id","isNew":false,"hasChanged":false,"firstname":"Ruder","lastname":"Person","year":1995,"gender":"M","email":null,"external":false,"externalClubName":null,"competitionsSingle":[]}"""
        val json = """{"participants":[${persons.joinToString(",") { participant(it) }}],""" +
            """"competitionRegistrations":[{"competitionId":"${seeded.competitionId}","teams":[{"id":"$team","optionalFees":[],""" +
            """"namedParticipants":[{"namedParticipantId":"${seeded.namedParticipantId}","participantIds":[${crew.joinToString(",") { "\"$it\"" }}]}]}]}],""" +
            """"callbackUrl":"http://localhost:5123/challenge/"}"""
        return parse(json)
    }

    private fun parse(json: String): EventRegistrationUpsertDto {
        val dto = jsonMapper.readValue<EventRegistrationUpsertDto>(json)
        assertTrue(dto.validate() !is ValidationResult.Invalid, "der Payload muss die Validierung bestehen")
        return dto
    }

    private fun TestComprehensionScope<JEnv>.template(seeded: SeededTeamEvent): EventRegistrationUpsertDto =
        ((!EventRegistrationService.getEventRegistrationTemplate(seeded.eventId, seeded.clubId) as ApiResponse.Dto<*>).dto
            as EventRegistrationTemplateDto).upsertableRegistration

    private fun TestComprehensionScope<JEnv>.crewOf(team: UUID): Set<UUID> = (!Jooq.query {
        select(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)
            .from(COMPETITION_REGISTRATION_NAMED_PARTICIPANT)
            .where(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION.eq(team))
            .fetch { it.value1()!! }
    }).toSet()

    @Test
    fun templateShowsTheForeignPersonWithHerClub() = testComprehension {
        val m = seedMixedBoat()
        val persons = template(m.seeded).participants.associateBy { it.id }
        assertEquals(m.foreignClubName, persons[m.foreign]?.foreignClubName, "die fremde Person steht mit ihrem Verein im Template")
        assertNull(persons.getValue(m.seeded.participant1).foreignClubName, "eigene Personen tragen keinen fremden Verein")
        // Personen des fremden Vereins, die der Verein nicht gemeldet hat, bleiben draußen.
        assertEquals(setOf(m.seeded.participant1, m.seeded.participant2, m.foreign), persons.keys)
    }

    @Test
    fun templateSentBackUnchangedKeepsTheMixedCrew() = testComprehension {
        val m = seedMixedBoat()
        val before = (!CompetitionRegistrationRepo.getByClub(m.seeded.clubId)).associate { it.id to it.createdAt }
        val json = jsonMapper.writeValueAsString(template(m.seeded).copy(callbackUrl = "http://localhost:5123/challenge/"))
        !EventRegistrationService.upsertRegistrationForEvent(m.seeded.eventId, parse(json), m.seeded.user)
        assertEquals(setOf(m.seeded.participant1, m.foreign), crewOf(m.team))
        assertEquals(before, (!CompetitionRegistrationRepo.getByClub(m.seeded.clubId)).associate { it.id to it.createdAt })
    }

    @Test
    fun crewWithForeignPersonMissingFromPersonListIsStillAccepted() = testComprehension {
        val m = seedMixedBoat()
        // Der Körper der alten Oberfläche: fremde Person nur im Boot, nicht in der Personenliste.
        !EventRegistrationService.upsertRegistrationForEvent(
            m.seeded.eventId,
            payload(m.seeded, m.team, listOf(m.seeded.participant1, m.seeded.participant2), listOf(m.seeded.participant1, m.foreign)),
            m.seeded.user,
        )
        assertEquals(setOf(m.seeded.participant1, m.foreign), crewOf(m.team))
    }

    @Test
    fun alreadyRegisteredForeignPersonStaysAfterTheSwitchIsTurnedOff() = testComprehension {
        val m = seedMixedBoat()
        !Jooq.query {
            update(EVENT).set(EVENT.CROSS_CLUB_REGISTRATION, false).where(EVENT.ID.eq(m.seeded.eventId)).execute()
        }
        val json = jsonMapper.writeValueAsString(template(m.seeded).copy(callbackUrl = "http://localhost:5123/challenge/"))
        !EventRegistrationService.upsertRegistrationForEvent(m.seeded.eventId, parse(json), m.seeded.user)
        assertEquals(setOf(m.seeded.participant1, m.foreign), crewOf(m.team))
    }
}
