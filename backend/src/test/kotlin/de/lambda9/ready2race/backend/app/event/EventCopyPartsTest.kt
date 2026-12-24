package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.club.seedClubChain
import de.lambda9.ready2race.backend.app.event.boundary.EventCopyLogic
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.entity.DuplicateEventRequest
import de.lambda9.ready2race.backend.app.event.entity.EventCopyDates
import de.lambda9.ready2race.backend.app.event.entity.EventCopyPart
import de.lambda9.ready2race.backend.app.event.entity.EventCopyPart.*
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.ready2race.backend.database.COMPETITION_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.JUDGE_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Auswahl beim Duplizieren (ADR-0141): Stammdaten und Einstellungen reisen immer mit, jeder weitere
 * Teil nur, wenn er gewählt ist. Abhängigkeiten prüft der Server; ein Verweis auf etwas, das nicht
 * mitkommt, ist in der Kopie leer und zeigt nie zurück in die Quelle.
 */
class EventCopyPartsTest {

    private data class Source(val eventId: UUID, val competitionId: UUID, val documentId: UUID)

    /** Die Zeilen einer Veranstaltung je Teil: Was hier zählt, gehört dem Teil. */
    private val rowsOf: Map<EventCopyPart, String> = mapOf(
        DAYS to "select count(*) from event_day where event = ?",
        COMPETITIONS to "select count(*) from competition where event = ?",
        SCHEDULE to "select count(*) from event_schedule_slot where event = ?",
        TIMING to """select (select count(*) from timing_station where event = e.id)
            + (select count(*) from timing_mode where event = e.id)
            + (select count(*) from timing_tone_set where event = e.id)
            + (select count(*) from timing_profile_assignment where event = e.id) from event e where e.id = ?""",
        BOARDS to "select count(*) from board where event_id = ?",
        STREAM to "select count(*) from stream_scene where event = ?",
        TASKS to "select count(*) from task where event = ?",
        SHIFTS to "select count(*) from work_shift where event = ?",
        MATERIAL to """select (select count(*) from event_has_material_provider where event = e.id)
            + (select count(*) from material_offer where event = e.id) from event e where e.id = ?""",
        DOCUMENTS to """select count(*) from event_document d join event_document_data x on x.event_document = d.id
            where d.event = ?""",
        TEAM to "select count(*) from app_user_has_role where event = ?",
    )

    private fun TestComprehensionScope<JEnv>.rows(part: EventCopyPart, eventId: UUID): Long =
        !Jooq.query { fetchOne(rowsOf.getValue(part), eventId)!!.get(0, Long::class.java) }

    private fun TestComprehensionScope<JEnv>.scalar(sql: String, vararg args: Any?): Any? =
        !Jooq.query { fetchOne(sql, *args)?.get(0) }

    /** Eine Quelle, die in jedem Teil etwas trägt, samt der Verweise zwischen den Teilen. */
    private fun TestComprehensionScope<JEnv>.seedSource(): Source {
        val chain = seedClubChain()
        val event = chain.eventId
        val day = UUID.randomUUID()
        val station = UUID.randomUUID()
        val toneSet = UUID.randomUUID()
        val mode = UUID.randomUUID()
        val scene = UUID.randomUUID()
        val document = UUID.randomUUID()
        val workType = UUID.randomUUID()
        val provider = UUID.randomUUID()
        val materialType = UUID.randomUUID()
        val helper = UUID.randomUUID()
        !Jooq.query {
            execute(
                """update event set registration_available_from = '2026-06-01 08:00', registration_available_to = '2026-08-01 20:00',
                    late_registration_available_to = '2026-08-10 20:00', payment_due_by = '2026-08-05', late_payment_due_by = '2026-08-12'
                    where id = ?""",
                event,
            )
            execute(
                "insert into event_day (id, event, date, created_at, updated_at) values (?, ?, '2026-08-14', now(), now())",
                day, event,
            )
            execute("insert into event_day_has_competition (event_day, competition, created_at) values (?, ?, now())", day, chain.competitionId)

            execute(
                "insert into event_schedule_slot (id, event, start_time, competition_setup_match, created_at, updated_at) values (gen_random_uuid(), ?, '2026-08-14 10:00', ?, now(), now())",
                event, chain.matchId,
            )
            execute(
                "insert into event_schedule_slot (id, event, start_time, name, created_at, updated_at) values (gen_random_uuid(), ?, '2026-08-14 12:00', 'Mittagspause', now(), now())",
                event,
            )

            execute("insert into timing_tone_set (id, event, name, created_at, updated_at) values (?, ?, 'Standard', now(), now())", toneSet, event)
            execute(
                "insert into timing_mode (id, event, name, start_grouping, tone_set, created_at, updated_at) values (?, ?, 'Einzelstart', 'EINZEL', ?, now(), now())",
                mode, event, toneSet,
            )
            execute(
                "insert into timing_station (id, event, name, type, sorting, capture_mode, armed, created_at, updated_at) values (?, ?, 'Start', 'START', 1, 'ONETOUCH', false, now(), now())",
                station, event,
            )
            execute(
                "insert into competition_timing_station (id, competition, timing_station, distance_meters, created_at, updated_at) values (gen_random_uuid(), ?, ?, 1000, now(), now())",
                chain.competitionId, station,
            )
            // Ein Profil der Veranstaltung und eines je Wettkampf.
            execute(
                "insert into timing_profile_assignment (id, event, timing_mode, created_at, updated_at) values (gen_random_uuid(), ?, ?, now(), now())",
                event, mode,
            )
            execute(
                "insert into timing_profile_assignment (id, event, competition, timing_mode, created_at, updated_at) values (gen_random_uuid(), ?, ?, ?, now(), now())",
                event, chain.competitionId, mode,
            )

            execute(
                "insert into board (id, event_id, name, config, created_at, updated_at) values (gen_random_uuid(), ?, 'Ehrung', ?::jsonb, now(), now())",
                event,
                """{"tiles":[{"element":{"type":"AWARD_CEREMONY","competitionId":"${chain.competitionId}","text":"Sieger"}}]}""",
            )

            execute("insert into event_document (id, event, name, created_at, updated_at) values (?, ?, 'strecke.png', now(), now())", document, event)
            execute("insert into event_document_data (event_document, data) values (?, ?)", document, byteArrayOf(1, 2, 3))
            execute("insert into stream_scene (id, event, name, created_at, updated_at) values (?, ?, 'Bühne', now(), now())", scene, event)
            execute(
                "insert into stream_scene_graphic (scene, type, placement, settings) values (?, 'COURSE_IMAGE', 'FULL_CENTER', ?::jsonb)",
                scene, """{"imageDocument":"$document","displaySeconds":12}""",
            )

            execute(
                "insert into task (id, event, name, due_date, created_at, updated_at) values (gen_random_uuid(), ?, 'Bojen legen', '2026-08-13 18:00', now(), now())",
                event,
            )
            execute(
                "insert into work_type (id, name, min_user, organizer, created_at, updated_at) values (?, 'Steg', 1, ?, now(), now())",
                workType, FIRST_ORGANIZER,
            )
            execute(
                "insert into work_shift (id, work_type, event, time_from, time_to, min_user, created_at, updated_at) values (gen_random_uuid(), ?, ?, '2026-08-14 08:00', '2026-08-14 12:00', 2, now(), now())",
                workType, event,
            )

            execute("insert into material_provider (id, name, created_at, updated_at) values (?, 'Bootsverleih', now(), now())", provider)
            execute("insert into material_type (id, name, category, created_at, updated_at) values (?, 'C1x', 'BOAT', now(), now())", materialType)
            execute(
                "insert into event_has_material_provider (event, material_provider, requests_closed, created_at, updated_at) values (?, ?, true, now(), now())",
                event, provider,
            )
            execute(
                "insert into material_offer (id, event, material_provider, material_type, created_at, updated_at) values (gen_random_uuid(), ?, ?, ?, now(), now())",
                event, provider, materialType,
            )

            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, 'helfer@example.org', 'x', 'H', 'K', 'de', now(), now())",
                helper,
            )
            execute("insert into app_user_has_role (app_user, role, event) values (?, ?, ?)", helper, JUDGE_ROLE, event)
        }
        return Source(event, chain.competitionId, document)
    }

    private fun TestComprehensionScope<JEnv>.duplicate(source: UUID, request: DuplicateEventRequest): UUID =
        (!EventService.duplicateEvent(source, request, SYSTEM_USER)).id

    private fun closure(part: EventCopyPart): Set<EventCopyPart> = setOf(part) + part.requires

    @Test
    fun theDependenciesOfTheParts() {
        fun check(vararg parts: EventCopyPart, dates: EventCopyDates = EventCopyDates.SHIFT, registrations: Boolean = false) =
            EventCopyLogic.check(parts.toSet(), dates, registrations)

        assertNull(check(), "nur Stammdaten und Einstellungen")
        assertNull(EventCopyLogic.check(EventCopyPart.entries.toSet(), EventCopyDates.SHIFT, true))
        assertNull(check(DAYS, COMPETITIONS, SCHEDULE))
        assertEquals(EventError.CopyPartDependency, check(SCHEDULE, DAYS), "der Zeitplan braucht die Wettkämpfe")
        assertEquals(EventError.CopyPartDependency, check(SCHEDULE, COMPETITIONS), "der Zeitplan braucht die Tage")
        assertEquals(EventError.CopyPartDependency, check(DAYS, registrations = true), "Meldungen brauchen die Wettkämpfe")
        assertNull(check(COMPETITIONS, registrations = true))

        assertNull(check(COMPETITIONS, TIMING, BOARDS, STREAM, TASKS, MATERIAL, DOCUMENTS, TEAM, dates = EventCopyDates.NONE))
        listOf(DAYS, SHIFTS).forEach {
            assertEquals(EventError.CopyPartNeedsDates, check(it, dates = EventCopyDates.NONE), "$it besteht aus Terminen")
        }
        assertEquals(
            EventError.CopyPartNeedsDates, check(DAYS, COMPETITIONS, SCHEDULE, dates = EventCopyDates.NONE),
        )
        assertEquals(setOf(DAYS, SCHEDULE, SHIFTS), EventCopyPart.entries.filter { it.needsDates }.toSet())
        assertEquals(
            EventCopyPart.entries.toSet() - setOf(DOCUMENTS, TEAM), EventCopyPart.DEFAULT,
            "ohne Angabe kopiert die Anfrage, was sie vor der Auswahl kopierte",
        )
    }

    @Test
    fun theServerRefusesImpossibleCombinations() = testComprehension {
        val source = seedSource()
        val before = !Jooq.query { fetchCount(EVENT) }

        assertKIOFails(EventError.CopyPartDependency) {
            EventService.duplicateEvent(source.eventId, DuplicateEventRequest(name = "K", parts = listOf(SCHEDULE)), SYSTEM_USER)
        }
        assertKIOFails(EventError.CopyPartDependency) {
            EventService.duplicateEvent(
                source.eventId,
                DuplicateEventRequest(name = "K", test = true, withRegistrations = true, parts = listOf(DAYS)),
                SYSTEM_USER,
            )
        }
        assertKIOFails(EventError.CopyPartNeedsDates) {
            EventService.duplicateEvent(
                source.eventId, DuplicateEventRequest(name = "K", parts = listOf(DAYS), dates = EventCopyDates.NONE), SYSTEM_USER,
            )
        }
        // Das Team reist nur mit, wenn jemand da ist, der es vergeben darf.
        assertKIOFails(AuthError.PrivilegeMissing) {
            EventService.duplicateEvent(source.eventId, DuplicateEventRequest(name = "K", parts = listOf(TEAM)), SYSTEM_USER)
        }
        assertEquals(before, !Jooq.query { fetchCount(EVENT) }, "nichts angelegt")
        assertEquals(HttpStatusCode.UnprocessableEntity, EventError.CopyPartDependency.respond().status)
        assertEquals(HttpStatusCode.UnprocessableEntity, EventError.CopyPartNeedsDates.respond().status)
    }

    @Test
    fun everyPartTravelsOnlyWhenChosen() = testComprehension {
        val source = seedSource()
        EventCopyPart.entries.forEach { assertTrue(rows(it, source.eventId) > 0, "die Quelle trägt $it") }

        // Nur Stammdaten und Einstellungen.
        val bare = duplicate(source.eventId, DuplicateEventRequest(name = "Leer", parts = emptyList()))
        EventCopyPart.entries.forEach { assertEquals(0, rows(it, bare), "$it ist abgewählt") }
        assertEquals("Renngemeinschaft", scalar("select mixed_team_term from event where id = ?", bare), "Einstellungen reisen immer mit")

        // Das Team braucht einen Vergebenden und hat seinen eigenen Test über die Route.
        (EventCopyPart.entries - TEAM).forEach { part ->
            val chosen = closure(part)
            val copy = duplicate(source.eventId, DuplicateEventRequest(name = "Nur $part", parts = chosen.toList()))
            EventCopyPart.entries.forEach {
                if (it in chosen) assertEquals(expected(it, chosen, source), rows(it, copy), "$it ist gewählt ($part)")
                else assertEquals(0, rows(it, copy), "$it ist abgewählt ($part)")
            }
        }

        // Alles außer einem Teil (und denen, die ihn brauchen).
        (EventCopyPart.entries - TEAM).forEach { part ->
            val dependents = EventCopyPart.entries.filter { part in it.requires }.toSet()
            val chosen = EventCopyPart.entries.toSet() - part - dependents - TEAM
            val copy = duplicate(source.eventId, DuplicateEventRequest(name = "Ohne $part", parts = chosen.toList()))
            assertEquals(0, rows(part, copy), "$part ist abgewählt")
            chosen.forEach { assertEquals(expected(it, chosen, source), rows(it, copy), "$it ist gewählt (ohne $part)") }
        }

        // Die Quelle bleibt, wie sie war.
        EventCopyPart.entries.forEach { assertTrue(rows(it, source.eventId) > 0, "die Quelle behält $it") }
    }

    /** So viele Zeilen wie die Quelle; die Zeitnahme trägt ohne Wettkämpfe nur das Profil der Veranstaltung. */
    private fun TestComprehensionScope<JEnv>.expected(part: EventCopyPart, chosen: Set<EventCopyPart>, source: Source): Long =
        rows(part, source.eventId) - if (part == TIMING && COMPETITIONS !in chosen) 1 else 0

    @Test
    fun whatLinksTwoPartsOnlyTravelsWithBoth() = testComprehension {
        val source = seedSource()

        val timingOnly = duplicate(source.eventId, DuplicateEventRequest(name = "Z", parts = listOf(TIMING)))
        assertEquals(
            0L, scalar("select count(*) from timing_profile_assignment where event = ? and competition is not null", timingOnly),
            "ohne Wettkämpfe bleibt nur das Profil der Veranstaltung",
        )
        assertEquals(1L, scalar("select count(*) from timing_profile_assignment where event = ?", timingOnly))
        assertEquals(
            0L,
            scalar("select count(*) from competition_timing_station c join timing_station s on s.id = c.timing_station where s.event = ?", timingOnly),
        )

        val daysOnly = duplicate(source.eventId, DuplicateEventRequest(name = "T", parts = listOf(DAYS)))
        assertEquals(
            0L, scalar("select count(*) from event_day_has_competition x join event_day d on d.id = x.event_day where d.event = ?", daysOnly),
        )

        val both = duplicate(source.eventId, DuplicateEventRequest(name = "B", parts = listOf(DAYS, COMPETITIONS, TIMING)))
        assertEquals(
            1L, scalar("select count(*) from event_day_has_competition x join event_day d on d.id = x.event_day where d.event = ?", both),
        )
        assertEquals(
            1L,
            scalar(
                """select count(*) from competition_timing_station c join timing_station s on s.id = c.timing_station
                    join competition k on k.id = c.competition where s.event = ? and k.event = ?""",
                both, both,
            ),
        )
        assertEquals(2L, scalar("select count(*) from timing_profile_assignment where event = ?", both))
    }

    /** Kein Verweis der Kopie zeigt in die Quelle: weder ein Wettkampf im Board noch das Streckenbild der Szene. */
    @Test
    fun aReferenceToSomethingLeftBehindIsCleared() = testComprehension {
        val source = seedSource()

        val without = duplicate(source.eventId, DuplicateEventRequest(name = "Ohne", parts = listOf(BOARDS, STREAM)))
        val board = scalar("select config::text from board where event_id = ?", without) as String
        assertFalse(board.contains(source.competitionId.toString()), board)
        assertTrue(board.contains("\"competitionId\": null"), board)
        assertTrue(board.contains("Sieger"), "der Rest der Kachel bleibt: $board")
        val graphic = scalar(
            "select g.settings::text from stream_scene_graphic g join stream_scene s on s.id = g.scene where s.event = ?", without,
        ) as String
        assertFalse(graphic.contains(source.documentId.toString()), graphic)
        assertTrue(graphic.contains("\"imageDocument\": null"), graphic)
        assertTrue(graphic.contains("12"), "die übrigen Einstellungen bleiben: $graphic")

        val with = duplicate(
            source.eventId, DuplicateEventRequest(name = "Mit", parts = listOf(BOARDS, STREAM, COMPETITIONS, DOCUMENTS)),
        )
        val copiedCompetition = scalar("select id from competition where event = ?", with)
        val copiedDocument = scalar("select id from event_document where event = ?", with)
        assertTrue((scalar("select config::text from board where event_id = ?", with) as String).contains(copiedCompetition.toString()))
        assertTrue(
            (scalar(
                "select g.settings::text from stream_scene_graphic g join stream_scene s on s.id = g.scene where s.event = ?", with,
            ) as String).contains(copiedDocument.toString()),
            "das Streckenbild der Kopie ist ihr eigenes Dokument",
        )
        assertEquals(
            3, (scalar("select data from event_document_data where event_document = ?", copiedDocument) as ByteArray).size,
            "die Datei reist mit",
        )
        // Die Quelle zeigt weiter auf ihre eigenen Zeilen.
        assertTrue((scalar("select config::text from board where event_id = ?", source.eventId) as String).contains(source.competitionId.toString()))
    }

    /** Einen Anbieter, den der Ausrichter selbst vertritt, fragt niemand: Einladung und Angebote gelten in der Kopie weiter. */
    @Test
    fun materialOfARepresentedProviderKeepsItsStateInARealCopy() = testComprehension {
        val source = seedSource()
        !Jooq.query {
            execute(
                """update material_provider set created_by_organizer = (select organizer from event where id = ?)
                   where id in (select material_provider from event_has_material_provider where event = ?)""",
                source.eventId, source.eventId,
            )
        }
        val real = duplicate(source.eventId, DuplicateEventRequest(name = "Folgejahr", parts = listOf(MATERIAL)))
        assertEquals("ACCEPTED", scalar("select string_agg(status, ',') from event_has_material_provider where event = ?", real))
        assertEquals("ACTIVE/PROVIDER", scalar("select string_agg(status || '/' || origin, ',') from material_offer where event = ?", real))
    }

    /**
     * Materialvermietung (ADR-0142): In eine echte Kopie reisen Einladungen und Angebote als Frage an den
     * Anbieter - eingeladen, Bedarf des Ausrichters; was abgelehnt war, bleibt zurück. In eine
     * Testveranstaltung reisen sie mit ihrem Zustand.
     */
    @Test
    fun materialTravelsAsAQuestionIntoARealCopyAndWithItsStateIntoATestEvent() = testComprehension {
        val source = seedSource()
        val declinedProvider = UUID.randomUUID()
        val otherType = UUID.randomUUID()
        !Jooq.query {
            // Die Quelle: ein angenommener Anbieter mit einem aktiven eigenen Angebot (3 Stück) und einem
            // abgelehnten Bedarf, dazu ein Anbieter, der abgelehnt hat.
            execute(
                "update event_has_material_provider set message = 'Bitte', responded_at = now(), response_note = 'Gern' where event = ?",
                source.eventId,
            )
            execute("update material_offer set planned_count = 3, price_text = '40 €', provider_note = 'ok', decided_at = now() where event = ?", source.eventId)
            execute("insert into material_type (id, name, category, created_at, updated_at) values (?, 'C2x Kopie', 'BOAT', now(), now())", otherType)
            execute(
                """insert into material_offer (id, event, material_provider, material_type, status, origin, requested_count, created_at, updated_at)
                   select gen_random_uuid(), event, material_provider, ?, 'DECLINED', 'ORGANIZER', 2, now(), now()
                   from event_has_material_provider where event = ?""",
                otherType, source.eventId,
            )
            execute("insert into material_provider (id, name, created_at, updated_at) values (?, 'Sagt ab', now(), now())", declinedProvider)
            execute(
                "insert into event_has_material_provider (event, material_provider, status, requests_closed, created_at, updated_at) values (?, ?, 'DECLINED', false, now(), now())",
                source.eventId, declinedProvider,
            )
        }

        val real = duplicate(source.eventId, DuplicateEventRequest(name = "Folgejahr", parts = listOf(MATERIAL)))
        assertEquals("INVITED", scalar("select string_agg(status, ',') from event_has_material_provider where event = ?", real))
        assertNull(scalar("select coalesce(message, response_note, responded_at::text) from event_has_material_provider where event = ?", real))
        assertEquals(
            "PROPOSED/ORGANIZER/3/3/40 €",
            scalar(
                "select string_agg(status || '/' || origin || '/' || planned_count || '/' || requested_count || '/' || price_text, ',') from material_offer where event = ?",
                real,
            ),
            "nur das aktive Angebot reist, als Bedarf mit dem Stand des Vorjahrs als Wunsch",
        )
        assertNull(scalar("select coalesce(provider_note, decided_at::text) from material_offer where event = ?", real))

        val test = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true, parts = listOf(MATERIAL)))
        assertEquals(
            "ACCEPTED,DECLINED",
            scalar("select string_agg(status, ',' order by status) from event_has_material_provider where event = ?", test),
        )
        assertEquals(
            "ACTIVE/PROVIDER,DECLINED/ORGANIZER",
            scalar("select string_agg(status || '/' || origin, ',' order by status) from material_offer where event = ?", test),
        )
        assertEquals("Gern", scalar("select response_note from event_has_material_provider where event = ? and status = 'ACCEPTED'", test))
    }

    @Test
    fun withoutDatesTheCopyCarriesNone() = testComprehension {
        val source = seedSource()

        val copy = duplicate(
            source.eventId,
            DuplicateEventRequest(
                name = "Ohne Termine", firstDay = LocalDate.of(2027, 8, 13), dates = EventCopyDates.NONE,
                parts = listOf(COMPETITIONS, TASKS, TIMING),
            ),
        )

        val event = (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(copy)).fetchOne() })!!
        assertNull(event.registrationAvailableFrom)
        assertNull(event.registrationAvailableTo)
        assertNull(event.lateRegistrationAvailableTo)
        assertNull(event.paymentDueBy)
        assertNull(event.latePaymentDueBy)
        assertEquals(0, rows(DAYS, copy))
        assertEquals(1, rows(TASKS, copy), "Aufgaben reisen mit")
        assertNull(scalar("select due_date from task where event = ?", copy), "aber ohne Fälligkeit")
        assertEquals(1, rows(COMPETITIONS, copy))

        // Die Gegenprobe: Mit Terminen wandert alles um denselben Abstand (364 Tage, Freitag bleibt Freitag).
        val shifted = duplicate(source.eventId, DuplicateEventRequest(name = "Folgejahr", firstDay = LocalDate.of(2027, 8, 13)))
        val next = (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(shifted)).fetchOne() })!!
        assertEquals(LocalDateTime.of(2027, 5, 31, 8, 0), next.registrationAvailableFrom)
        assertEquals(LocalDateTime.of(2027, 7, 31, 20, 0), next.registrationAvailableTo)
        assertEquals(LocalDateTime.of(2027, 8, 9, 20, 0), next.lateRegistrationAvailableTo)
        assertEquals(LocalDate.of(2027, 8, 4), next.paymentDueBy)
        assertEquals(LocalDate.of(2027, 8, 11), next.latePaymentDueBy)
        assertEquals("2027-08-13", scalar("select date::text from event_day where event = ?", shifted))
        assertEquals(LocalDate.of(2026, 8, 14).dayOfWeek, LocalDate.of(2027, 8, 13).dayOfWeek)
        assertEquals("2027-08-12 18:00", scalar("select to_char(due_date, 'YYYY-MM-DD HH24:MI') from task where event = ?", shifted))
        assertEquals("2027-08-13 08:00", scalar("select to_char(time_from, 'YYYY-MM-DD HH24:MI') from work_shift where event = ?", shifted))
        assertEquals(
            "2027-08-13 10:00, 2027-08-13 12:00",
            scalar(
                "select string_agg(to_char(start_time, 'YYYY-MM-DD HH24:MI'), ', ' order by start_time) from event_schedule_slot where event = ?",
                shifted,
            ),
        )
        // Was Stand ist, kommt zurückgesetzt an.
        assertEquals(false, scalar("select requests_closed from event_has_material_provider where event = ?", shifted))
        assertEquals(0, rows(DOCUMENTS, shifted), "ohne Angabe reisen Dokumente nicht mit")
        assertEquals(0, rows(TEAM, shifted), "ohne Angabe reist das Team nicht mit")
    }

    /**
     * Das Team reist nur mit, wenn der Kopierende es an der Quelle vergeben dürfte: UPDATE STAFF und die
     * Teilmengenregel. Seine eigene Zuweisung an der Veranstaltung bleibt zurück.
     */
    @Test
    fun theTeamTravelsOnlyWithTheRightToAssignIt() = testApplicationComprehension {
        client.get("/api/health")
        val source = UUID.randomUUID()

        fun account(email: String, role: UUID, organizer: UUID? = null, event: UUID? = null) = Jooq.query {
            val user = UUID.randomUUID()
            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'T', 'K', 'de', now(), now())",
                user, email,
            )
            execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
            execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, role, organizer, event)
            val token = user.toString().replace("-", "").take(30)
            execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
            user to """{"token":"$token"}"""
        }

        val creatorOnly = UUID.randomUUID()
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", source, FIRST_ORGANIZER)
            // Eine eigene Rolle, die Veranstaltungen anlegen, aber kein Team verwalten darf.
            execute(
                "insert into role (id, name, static, organizer, created_at, updated_at) values (?, 'Nur anlegen', false, ?, now(), now())",
                creatorOnly, FIRST_ORGANIZER,
            )
            execute(
                """insert into role_has_privilege (role, privilege)
                    select ?, id from privilege where scope = 'GLOBAL' and resource = 'EVENT' and action in ('CREATE', 'READ')""",
                creatorOnly,
            )
        }
        val (leadId, lead) = !account("leitung@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val (judgeId, _) = !account("schiri@example.org", JUDGE_ROLE, event = source)
        val (_, creator) = !account("anleger@example.org", creatorOnly, organizer = FIRST_ORGANIZER)
        // Die Leitung hält zusätzlich eine Rolle nur an der Quelle.
        !Jooq.query { execute("insert into app_user_has_role (app_user, role, event) values (?, ?, ?)", leadId, JUDGE_ROLE, source) }

        suspend fun duplicate(session: String, body: String) = client.post("/api/event/$source/duplicate") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody(body)
        }

        val refused = duplicate(creator, """{"name":"Kopie","parts":["TEAM"]}""")
        assertEquals(HttpStatusCode.Forbidden, refused.status, refused.bodyAsText())
        assertEquals(1L, !Jooq.query { fetchOne("select count(*) from event")!!.get(0) as Long }, "nichts angelegt")

        val plain = duplicate(creator, """{"name":"Kopie ohne Team","parts":[]}""")
        assertEquals(HttpStatusCode.Created, plain.status, plain.bodyAsText())

        val unprocessable = duplicate(lead, """{"name":"Kopie","parts":["SCHEDULE"]}""")
        assertEquals(HttpStatusCode.UnprocessableEntity, unprocessable.status, unprocessable.bodyAsText())
        assertTrue(unprocessable.bodyAsText().contains("EVENT_COPY_PART_DEPENDENCY"), unprocessable.bodyAsText())
        val noDates = duplicate(lead, """{"name":"Kopie","parts":["DAYS"],"dates":"NONE"}""")
        assertEquals(HttpStatusCode.UnprocessableEntity, noDates.status, noDates.bodyAsText())
        assertTrue(noDates.bodyAsText().contains("EVENT_COPY_PART_NEEDS_DATES"), noDates.bodyAsText())

        val created = duplicate(lead, """{"name":"Kopie mit Team","parts":["TEAM"]}""")
        assertEquals(HttpStatusCode.Created, created.status, created.bodyAsText())
        val copy = UUID.fromString(created.bodyAsText().trim('"'))
        val team = !Jooq.query {
            fetch("select app_user, role from app_user_has_role where event = ?", copy).map { it.get(0) as UUID to it.get(1) as UUID }
        }
        assertEquals(listOf(judgeId to JUDGE_ROLE), team, "der Schiedsrichter reist mit, die eigene Zuweisung der Leitung nicht")
        assertEquals(
            2L, !Jooq.query { fetchOne("select count(*) from app_user_has_role where event = ?", source)!!.get(0) as Long },
            "die Quelle behält ihr Team",
        )
    }
}
