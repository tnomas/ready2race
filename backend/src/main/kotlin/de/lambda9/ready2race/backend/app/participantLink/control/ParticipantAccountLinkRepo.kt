package de.lambda9.ready2race.backend.app.participantLink.control

import java.time.LocalDate
import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DAY
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantAccountLinkRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION_NAMED_PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_ACCOUNT_LINK
import de.lambda9.ready2race.backend.database.generated.tables.references.SUBSTITUTION
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.Record
import org.jooq.exception.DataAccessException
import java.time.LocalDateTime
import java.util.UUID

/**
 * Die Verbindungen Person–Konto (ADR-0129). „Aktiv“ heißt `released_at is null`; die Kardinalität
 * erzwingen zwei Teil-Unique-Indizes (V202611281400), [create] meldet ihren Wettlauf statt zu werfen.
 */
object ParticipantAccountLinkRepo {

    enum class Insert { OK, PARTICIPANT_TAKEN, ACCOUNT_TAKEN_IN_CLUB }

    private const val PARTICIPANT_INDEX = "participant_account_link_active_participant"
    private const val USER_CLUB_INDEX = "participant_account_link_active_user_club"

    fun create(record: ParticipantAccountLinkRecord): JIO<Insert> = Jooq.query {
        try {
            insertInto(PARTICIPANT_ACCOUNT_LINK).set(record).execute()
            Insert.OK
        } catch (e: DataAccessException) {
            when {
                e.sqlState() != "23505" -> throw e
                e.message?.contains(PARTICIPANT_INDEX) == true -> Insert.PARTICIPANT_TAKEN
                e.message?.contains(USER_CLUB_INDEX) == true -> Insert.ACCOUNT_TAKEN_IN_CLUB
                else -> throw e
            }
        }
    }

    fun active(participant: UUID): JIO<ParticipantAccountLinkRecord?> =
        PARTICIPANT_ACCOUNT_LINK.selectOne { PARTICIPANT.eq(participant).and(RELEASED_AT.isNull) }

    fun isActive(participant: UUID, appUser: UUID): JIO<Boolean> = PARTICIPANT_ACCOUNT_LINK.exists {
        PARTICIPANT.eq(participant).and(APP_USER.eq(appUser)).and(RELEASED_AT.isNull)
    }

    fun activeInClub(appUser: UUID, club: UUID): JIO<Boolean> = PARTICIPANT_ACCOUNT_LINK.exists {
        APP_USER.eq(appUser).and(CLUB.eq(club)).and(RELEASED_AT.isNull)
    }

    /** Die zuletzt gelöste Verbindung der Person (für den Zustand „gelöst“). */
    fun lastReleased(participant: UUID): JIO<ParticipantAccountLinkRecord?> = Jooq.query {
        selectFrom(PARTICIPANT_ACCOUNT_LINK)
            .where(PARTICIPANT_ACCOUNT_LINK.PARTICIPANT.eq(participant))
            .and(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT.isNotNull)
            .orderBy(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT.desc())
            .limit(1)
            .fetchOne()
    }

    /** Löst die aktive Verbindung der Person, auf Wunsch nur die von [appUser]. Liefert die Zahl gelöster Zeilen. */
    fun release(participant: UUID, by: UUID, appUser: UUID? = null): JIO<Int> = Jooq.query {
        update(PARTICIPANT_ACCOUNT_LINK)
            .set(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT, LocalDateTime.now())
            .set(PARTICIPANT_ACCOUNT_LINK.RELEASED_BY, by)
            .where(PARTICIPANT_ACCOUNT_LINK.PARTICIPANT.eq(participant))
            .and(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT.isNull)
            .and(appUser?.let { PARTICIPANT_ACCOUNT_LINK.APP_USER.eq(it) } ?: org.jooq.impl.DSL.trueCondition())
            .execute()
    }

    /** Die aktiven Verbindungen eines Kontos mit Person und Verein. */
    fun ownLinks(appUser: UUID): JIO<List<Record>> = Jooq.query {
        select(
            PARTICIPANT.ID, PARTICIPANT.FIRSTNAME, PARTICIPANT.LASTNAME,
            CLUB.ID, CLUB.NAME, PARTICIPANT_ACCOUNT_LINK.CREATED_AT,
        )
            .from(PARTICIPANT_ACCOUNT_LINK)
            .join(PARTICIPANT).on(PARTICIPANT.ID.eq(PARTICIPANT_ACCOUNT_LINK.PARTICIPANT))
            .join(CLUB).on(CLUB.ID.eq(PARTICIPANT_ACCOUNT_LINK.CLUB))
            .where(PARTICIPANT_ACCOUNT_LINK.APP_USER.eq(appUser))
            .and(PARTICIPANT_ACCOUNT_LINK.RELEASED_AT.isNull)
            .orderBy(PARTICIPANT.LASTNAME, PARTICIPANT.FIRSTNAME, CLUB.NAME)
            .fetch()
    }

    /**
     * Veröffentlichte Veranstaltungen, in denen „Mein Event“ der Personen etwas zeigt: (Person,
     * Veranstaltung, Name). Dieselbe Auswahl wie `MyEventRepo` – benannt gemeldet ODER per Ummeldung
     * eingewechselt (`substitution.participant_in`); ob die Person am Ende der Ummeldungskette noch im
     * Boot sitzt, entscheidet erst „Mein Event“.
     */
    data class LinkedEvent(
        val participant: UUID,
        val eventId: UUID,
        val name: String,
        /** Erster und letzter Veranstaltungstag; `null`, solange die Veranstaltung keine Tage hat. */
        val firstDay: LocalDate?,
        val lastDay: LocalDate?,
    )

    fun publishedEventsOf(participants: List<UUID>): JIO<List<LinkedEvent>> = Jooq.query {
        if (participants.isEmpty()) return@query emptyList()
        val registered = select(
            COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT.`as`("participant"),
            COMPETITION_REGISTRATION.COMPETITION.`as`("competition"),
        )
            .from(COMPETITION_REGISTRATION_NAMED_PARTICIPANT)
            .join(COMPETITION_REGISTRATION)
            .on(COMPETITION_REGISTRATION.ID.eq(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION))
            .where(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT.`in`(participants))
        val substitutedIn = select(SUBSTITUTION.PARTICIPANT_IN, COMPETITION_REGISTRATION.COMPETITION)
            .from(SUBSTITUTION)
            .join(COMPETITION_REGISTRATION).on(COMPETITION_REGISTRATION.ID.eq(SUBSTITUTION.COMPETITION_REGISTRATION))
            .where(SUBSTITUTION.PARTICIPANT_IN.`in`(participants))
        val starts = registered.union(substitutedIn).asTable("starts")
        val participant = starts.field("participant", UUID::class.java)!!
        val competition = starts.field("competition", UUID::class.java)!!
        val firstDay = DSL.field(
            DSL.select(DSL.min(EVENT_DAY.DATE)).from(EVENT_DAY).where(EVENT_DAY.EVENT.eq(EVENT.ID))
        ).`as`("first_day")
        val lastDay = DSL.field(
            DSL.select(DSL.max(EVENT_DAY.DATE)).from(EVENT_DAY).where(EVENT_DAY.EVENT.eq(EVENT.ID))
        ).`as`("last_day")
        selectDistinct(participant, EVENT.ID, EVENT.NAME, firstDay, lastDay)
            .from(starts)
            .join(COMPETITION).on(COMPETITION.ID.eq(competition))
            .join(EVENT).on(EVENT.ID.eq(COMPETITION.EVENT))
            .where(EVENT.PUBLISHED.isTrue)
            .orderBy(EVENT.NAME)
            .fetch()
            .map { LinkedEvent(it.value1()!!, it.value2()!!, it.value3()!!, it.value4(), it.value5()) }
    }
}
