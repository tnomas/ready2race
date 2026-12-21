package de.lambda9.ready2race.backend.app.eventRegistration

import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.seedOpenTeamEvent
import de.lambda9.ready2race.backend.app.material.seedTime
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Befunde aus dem Regatta-Durchlauf „Generalprobe 22.12.“ (B-1, B-2). */
class RegistrationRehearsalFindingsTest {

    /**
     * B-1: Meldet ein zweiter Verein dieselbe Person in derselben Veranstaltung, stand sie im Boot des
     * ersten doppelt (die Sicht `participant_for_event` trägt je meldendem Verein eine Zeile).
     */
    @Test
    fun `Person steht einmal im Boot, auch wenn ein zweiter Verein sie meldet`() = testComprehension {
        val m = seedMixedBoat()
        val foreignClub = !Jooq.query {
            fetchOne("select club from participant where id = ?", m.foreign)!!.get(0, UUID::class.java)
        }
        // Der Verein der fremden Person meldet sie selbst in einem zweiten Boot.
        !Jooq.query {
            val registration = UUID.randomUUID()
            val boat = UUID.randomUUID()
            execute(
                "insert into event_registration (id, event, club, created_at, updated_at) values (?, ?, ?, now(), now())",
                registration, m.seeded.eventId, foreignClub,
            )
            execute(
                "insert into competition_registration (id, event_registration, competition, club, is_late, created_at, updated_at) " +
                    "values (?, ?, ?, ?, false, now(), now())",
                boat, registration, m.seeded.competitionId, foreignClub,
            )
            execute(
                "insert into competition_registration_named_participant (competition_registration, named_participant, participant) values (?, ?, ?)",
                boat, m.seeded.namedParticipantId, m.foreign,
            )
        }

        val boat = (!CompetitionRegistrationRepo.getForResponse(m.team))!!
        val crew = boat.namedParticipants.flatMap { it.participants }.map { it.id }
        assertEquals(2, crew.size, "zwei Personen im Boot: $crew")
        assertEquals(setOf(m.seeded.participant1, m.foreign), crew.toSet())
    }

    /** B-2: In der Nachmeldefrist nimmt ein Wettkampf ohne Nachmeldung keine Meldung an. */
    @Test
    fun `Nachmeldung nur in Wettkaempfen, die sie erlauben`() = testComprehension {
        val seeded = seedOpenTeamEvent()
        val now = LocalDateTime.now()
        !Jooq.query {
            update(EVENT)
                .set(EVENT.REGISTRATION_AVAILABLE_TO, now.minusDays(1))
                .set(EVENT.LATE_REGISTRATION_AVAILABLE_TO, now.plusDays(1))
                .where(EVENT.ID.eq(seeded.eventId)).execute()
            update(COMPETITION_PROPERTIES).set(COMPETITION_PROPERTIES.LATE_REGISTRATION_ALLOWED, false)
                .where(COMPETITION_PROPERTIES.ID.eq(seeded.propertiesId)).execute()
        }
        val body = payload(seeded, UUID.randomUUID(), listOf(seeded.participant1, seeded.participant2), listOf(seeded.participant1, seeded.participant2))

        assertKIOFails<Any?> { EventRegistrationService.upsertRegistrationForEvent(seeded.eventId, body, seeded.user) }
        assertEquals(0, !Jooq.query { fetchCount(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.eq(seeded.competitionId)) })

        !Jooq.query {
            update(COMPETITION_PROPERTIES).set(COMPETITION_PROPERTIES.LATE_REGISTRATION_ALLOWED, true)
                .where(COMPETITION_PROPERTIES.ID.eq(seeded.propertiesId)).execute()
        }
        !EventRegistrationService.upsertRegistrationForEvent(seeded.eventId, body, seeded.user)
        assertTrue(
            !Jooq.query {
                fetchOne(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.eq(seeded.competitionId))!!.isLate == true
            },
            "mit Erlaubnis entsteht die Nachmeldung",
        )
    }
}
