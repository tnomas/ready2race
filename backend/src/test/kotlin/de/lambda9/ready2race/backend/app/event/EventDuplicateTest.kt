package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.club.seedClubChain
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailBody
import de.lambda9.ready2race.backend.app.email.entity.EmailContent
import de.lambda9.ready2race.backend.app.event.boundary.EventCopyLogic
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.boundary.EventSettingsService
import de.lambda9.ready2race.backend.app.event.entity.DuplicateEventRequest
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.ready2race.backend.app.event.entity.EventSetupRequest
import de.lambda9.ready2race.backend.app.eventRegistration.entity.OpenForRegistrationType
import de.lambda9.ready2race.backend.app.invoice.boundary.InvoiceService
import de.lambda9.ready2race.backend.app.invoice.entity.ProduceInvoicesRequest
import de.lambda9.ready2race.backend.app.invoice.entity.RegistrationInvoiceType
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.BoardRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventDayRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.TimingStationRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.BOARD
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION_NAMED_PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_ROUND
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DAY
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.TIMING_STATION
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.JSONB
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Veranstaltung duplizieren und Testveranstaltung (ADR-0135): Die Kopie trägt den Aufbau der Quelle mit
 * neuen Kennungen, ist unveröffentlicht und hat weder Läufe noch – als echte Kopie – Meldungen. Eine
 * Testveranstaltung wird nie veröffentlicht, erzeugt keine Rechnungen, reiht keine Mail ein und lässt
 * sich samt Meldungen und Läufen löschen.
 */
class EventDuplicateTest {

    private val now = LocalDateTime.of(2026, 8, 14, 9, 0)

    private data class Source(
        val eventId: UUID,
        val competitionId: UUID,
        val stationA: UUID,
        val stationB: UUID,
    )

    /** Die Vereinskette (ein Wettkampf, eine Runde, ein gewerteter Lauf, eine Meldung) plus Tag, Board, Posten. */
    private fun TestComprehensionScope<JEnv>.seedSource(): Source {
        val chain = seedClubChain()
        !EVENT_DAY.insert(
            EventDayRecord(
                id = UUID.randomUUID(), event = chain.eventId, date = LocalDate.of(2026, 8, 14),
                operationsStart = LocalDateTime.of(2026, 8, 13, 16, 0), createdAt = now, updatedAt = now,
            )
        )
        !Jooq.query {
            update(EVENT)
                .set(EVENT.PUBLISHED, true)
                .set(EVENT.REGISTRATION_AVAILABLE_TO, LocalDateTime.of(2026, 8, 1, 20, 0))
                .set(EVENT.INVOICES_PRODUCED, now)
                .where(EVENT.ID.eq(chain.eventId)).execute()
        }
        !BOARD.insert(
            BoardRecord(
                id = UUID.randomUUID(), eventId = chain.eventId, name = "Steg",
                config = JSONB.valueOf("""{"tiles":[{"competition":"${chain.competitionId}"}]}"""),
                createdAt = now, updatedAt = now,
            )
        )
        val a = UUID.randomUUID()
        val b = UUID.randomUUID()
        !TIMING_STATION.insert(
            TimingStationRecord(
                id = a, event = chain.eventId, name = "Start", type = "START", sorting = 1,
                captureMode = "ONETOUCH", armed = false, createdAt = now, updatedAt = now,
            )
        )
        !TIMING_STATION.insert(
            TimingStationRecord(
                id = b, event = chain.eventId, name = "Anzeige", type = "ANZEIGE", sorting = 2, linkedStation = a,
                captureMode = "ONETOUCH", armed = false, createdAt = now, updatedAt = now,
            )
        )
        return Source(chain.eventId, chain.competitionId, a, b)
    }

    private fun TestComprehensionScope<JEnv>.duplicate(source: UUID, request: DuplicateEventRequest): UUID =
        (!EventService.duplicateEvent(source, request, SYSTEM_USER)).id

    private fun count(table: org.jooq.Table<*>, condition: org.jooq.Condition) = Jooq.query { fetchCount(table, condition) }

    private fun competitionsOf(eventId: UUID) = Jooq.query {
        select(COMPETITION.ID).from(COMPETITION).where(COMPETITION.EVENT.eq(eventId)).fetch { it.value1()!! }
    }

    private fun setupMatchesOf(eventId: UUID) = Jooq.query {
        select(COMPETITION_SETUP_MATCH.ID).from(COMPETITION_SETUP_MATCH)
            .join(COMPETITION_SETUP_ROUND).on(COMPETITION_SETUP_ROUND.ID.eq(COMPETITION_SETUP_MATCH.COMPETITION_SETUP_ROUND))
            .join(COMPETITION_PROPERTIES).on(COMPETITION_PROPERTIES.ID.eq(COMPETITION_SETUP_ROUND.COMPETITION_SETUP))
            .join(COMPETITION).on(COMPETITION.ID.eq(COMPETITION_PROPERTIES.COMPETITION))
            .where(COMPETITION.EVENT.eq(eventId)).fetch { it.value1()!! }
    }

    private val mail = EmailContent(subject = "Betreff", body = EmailBody.Text("Text"))

    @Test
    fun theOffsetIsTheDistanceBetweenTheFirstDays() {
        assertEquals(364, EventCopyLogic.offsetDays(LocalDate.of(2026, 8, 14), LocalDate.of(2027, 8, 13)))
        assertEquals(-3, EventCopyLogic.offsetDays(LocalDate.of(2026, 8, 14), LocalDate.of(2026, 8, 11)))
        assertEquals(0, EventCopyLogic.offsetDays(null, LocalDate.of(2027, 8, 13)), "Quelle ohne Tage")
        assertEquals(0, EventCopyLogic.offsetDays(LocalDate.of(2026, 8, 14), null), "kein neuer Tag gewählt")
    }

    @Test
    fun theCopyCarriesTheStructureWithNewIdsAndNothingElse() = testComprehension {
        val source = seedSource()

        val copyId = duplicate(
            source.eventId,
            DuplicateEventRequest(name = "Regatta 2027", firstDay = LocalDate.of(2027, 8, 13)),
        )

        val copy = (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(copyId)).fetchOne() })!!
        assertEquals("Regatta 2027", copy.name)
        assertEquals(false, copy.published, "die Kopie ist unveröffentlicht")
        assertEquals(false, copy.test)
        assertNull(copy.invoicesProduced, "der Rechnungslauf gehört zur Quelle")
        assertEquals("Renngemeinschaft", copy.mixedTeamTerm, "Einstellungen reisen mit")
        assertEquals(LocalDateTime.of(2026, 8, 1, 20, 0).plusDays(364), copy.registrationAvailableTo)

        val day = (!Jooq.query { selectFrom(EVENT_DAY).where(EVENT_DAY.EVENT.eq(copyId)).fetchOne() })!!
        assertEquals(LocalDate.of(2027, 8, 13), day.date)
        assertEquals(LocalDateTime.of(2027, 8, 12, 16, 0), day.operationsStart)

        val copiedCompetitions = !competitionsOf(copyId)
        assertEquals(1, copiedCompetitions.size)
        assertNotEquals(source.competitionId, copiedCompetitions.single(), "neue Kennung")
        val copiedMatches = !setupMatchesOf(copyId)
        assertEquals(1, copiedMatches.size, "der Rundenaufbau ist kopiert")
        assertEquals(
            0, !count(COMPETITION_MATCH, COMPETITION_MATCH.COMPETITION_SETUP_MATCH.`in`(copiedMatches)),
            "Läufe und Ergebnisse bleiben bei der Quelle",
        )
        assertEquals(0, !count(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(copyId)), "keine Meldungen")
        assertEquals(0, !count(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.`in`(copiedCompetitions)))

        val board = (!Jooq.query { selectFrom(BOARD).where(BOARD.EVENT_ID.eq(copyId)).fetchOne() })!!
        assertTrue(board.config.data().contains(copiedCompetitions.single().toString()), "Verweise im Board zeigen in die Kopie")
        assertFalse(board.config.data().contains(source.competitionId.toString()))

        val stations = !Jooq.query { selectFrom(TIMING_STATION).where(TIMING_STATION.EVENT.eq(copyId)).fetch() }
        assertEquals(2, stations.size)
        val start = stations.single { it.name == "Start" }
        assertEquals(start.id, stations.single { it.name == "Anzeige" }.linkedStation, "verknüpfter Posten der Kopie")
        assertNotEquals(source.stationA, start.id)

        // Die Quelle bleibt, wie sie war.
        assertEquals(1, (!competitionsOf(source.eventId)).size)
        assertEquals(1, !count(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(source.eventId)))
        assertEquals(1, !count(COMPETITION_MATCH, COMPETITION_MATCH.COMPETITION_SETUP_MATCH.`in`(!setupMatchesOf(source.eventId))))
        assertEquals(true, (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(source.eventId)).fetchOne() })!!.published)
    }

    @Test
    fun registrationsTravelOnlyIntoATestEvent() = testComprehension {
        val source = seedSource()

        assertKIOFails(EventError.RegistrationsOnlyIntoTestEvent) {
            EventService.duplicateEvent(
                source.eventId, DuplicateEventRequest(name = "Echt", withRegistrations = true), SYSTEM_USER,
            )
        }

        val testId = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true, withRegistrations = true))

        assertEquals(true, (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(testId)).fetchOne() })!!.test)
        assertEquals(1, !count(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(testId)))
        val boats = !Jooq.query {
            select(COMPETITION_REGISTRATION.ID).from(COMPETITION_REGISTRATION)
                .where(COMPETITION_REGISTRATION.COMPETITION.`in`(!competitionsOf(testId))).fetch { it.value1()!! }
        }
        assertEquals(1, boats.size)
        assertEquals(
            7,
            !count(COMPETITION_REGISTRATION_NAMED_PARTICIPANT, COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION.`in`(boats)),
            "die Besetzung reist mit",
        )
        assertEquals(0, !count(COMPETITION_MATCH, COMPETITION_MATCH.COMPETITION_SETUP_MATCH.`in`(!setupMatchesOf(testId))))
    }

    /**
     * Die Fixierung reist nicht mit: Mitgereiste Meldungen kommen ohne Meldungsnummer an, und die Regel
     * „Startnummer = Meldungsnummer“ entsteht erst mit der Fixierung in der Kopie. Vorher trug die Kopie
     * Nummern, galt aber als nicht fixiert und ließ sich nicht fixieren (nichts zu vergeben).
     */
    @Test
    fun copiedRegistrationsArriveUnfinalized() = testComprehension {
        val source = seedSource()
        !Jooq.query {
            update(EVENT).set(EVENT.TEAM_NUMBERS_AS_START_NUMBERS, true).where(EVENT.ID.eq(source.eventId)).execute()
            update(COMPETITION_REGISTRATION).set(COMPETITION_REGISTRATION.TEAM_NUMBER, 7)
                .where(COMPETITION_REGISTRATION.COMPETITION.eq(source.competitionId)).execute()
            update(TIMING_STATION).set(TIMING_STATION.ARMED, true).where(TIMING_STATION.EVENT.eq(source.eventId)).execute()
        }

        val testId = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true, withRegistrations = true))

        val numbers = !Jooq.query {
            select(COMPETITION_REGISTRATION.TEAM_NUMBER).from(COMPETITION_REGISTRATION)
                .where(COMPETITION_REGISTRATION.COMPETITION.`in`(!competitionsOf(testId))).fetch { it.value1() }
        }
        assertEquals(listOf<Int?>(null), numbers, "Meldungsnummern vergibt die Fixierung in der Kopie")
        val copy = (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(testId)).fetchOne() })!!
        assertEquals(false, copy.teamNumbersAsStartNumbers)
        assertEquals(
            0, !count(TIMING_STATION, TIMING_STATION.EVENT.eq(testId).and(TIMING_STATION.ARMED.isTrue)),
            "kein Posten der Kopie ist scharf",
        )
        // Die Quelle behält, was sie hatte.
        assertEquals(1, !count(COMPETITION_REGISTRATION, COMPETITION_REGISTRATION.COMPETITION.eq(source.competitionId).and(COMPETITION_REGISTRATION.TEAM_NUMBER.eq(7))))
    }

    /**
     * Melden proben (ADR-0139): Eine Testveranstaltung ist nie veröffentlicht. Für das Regattabüro gilt ihr
     * Meldezeitraum trotzdem, für alle anderen bleibt sie geschlossen wie jede unveröffentlichte.
     */
    @Test
    fun theOfficeRegistersInATestEventNobodyElse() = testComprehension {
        val source = seedSource()
        val testId = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true))
        val now = LocalDateTime.now()
        !Jooq.query {
            update(EVENT)
                .set(EVENT.REGISTRATION_AVAILABLE_FROM, now.minusDays(1))
                .set(EVENT.REGISTRATION_AVAILABLE_TO, now.plusDays(1))
                .set(EVENT.LATE_REGISTRATION_AVAILABLE_TO, now.plusDays(2))
                .where(EVENT.ID.`in`(testId, source.eventId)).execute()
            // Die Gegenprobe: eine echte, unveröffentlichte Veranstaltung.
            update(EVENT).set(EVENT.PUBLISHED, false).where(EVENT.ID.eq(source.eventId)).execute()
        }

        assertEquals(OpenForRegistrationType.REGULAR, !EventService.getOpenForRegistrationType(testId, rehearsal = true))
        assertEquals(OpenForRegistrationType.CLOSED, !EventService.getOpenForRegistrationType(testId))
        assertEquals(
            OpenForRegistrationType.CLOSED, !EventService.getOpenForRegistrationType(source.eventId, rehearsal = true),
            "eine echte unveröffentlichte Veranstaltung bleibt auch für das Büro geschlossen",
        )

        !Jooq.query {
            update(EVENT).set(EVENT.REGISTRATION_AVAILABLE_TO, now.minusHours(1)).where(EVENT.ID.eq(testId)).execute()
        }
        assertEquals(OpenForRegistrationType.LATE, !EventService.getOpenForRegistrationType(testId, rehearsal = true))
    }

    @Test
    fun aTestEventIsNeverPublishedAndProducesNoInvoices() = testComprehension {
        val source = seedSource()
        val testId = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true, withRegistrations = true))

        assertKIOFails(EventError.TestEvent) {
            EventSettingsService.updateSetup(testId, SYSTEM_USER, EventSetupRequest(published = true))
        }
        assertEquals(false, (!Jooq.query { selectFrom(EVENT).where(EVENT.ID.eq(testId)).fetchOne() })!!.published)

        assertKIOFails(EventError.TestEvent) {
            InvoiceService.createRegistrationInvoicesForEventJobs(
                testId, ProduceInvoicesRequest(RegistrationInvoiceType.REGULAR), SYSTEM_USER,
            )
        }

        // Die Sperre liegt auch an der Tabelle: Kein Schreibweg kommt an ihr vorbei.
        assertKIOFails<Any?> {
            Jooq.query { update(EVENT).set(EVENT.PUBLISHED, true).where(EVENT.ID.eq(testId)).execute() }
        }
    }

    @Test
    fun mailsOfATestEventAreNotEnqueued() = testComprehension {
        val source = seedSource()
        val testId = duplicate(source.eventId, DuplicateEventRequest(name = "Probe", test = true))
        val before = !Jooq.query { fetchCount(EMAIL) }

        assertNull(!EmailService.enqueueForEvent(testId, "verein@example.org", mail))
        assertEquals(before, !Jooq.query { fetchCount(EMAIL) }, "nichts eingereiht")

        assertNotNull(!EmailService.enqueueForEvent(source.eventId, "verein@example.org", mail))
        assertEquals(before + 1, !Jooq.query { fetchCount(EMAIL) }, "die echte Veranstaltung reiht ein")
    }

    @Test
    fun aRealEventWithRegistrationsIsNotDeleted() = testComprehension {
        val source = seedSource()

        assertKIOFails(EventError.HasRegistrations) { EventService.deleteEvent(source.eventId) }
        assertEquals(1, !count(EVENT, EVENT.ID.eq(source.eventId)))

        // Ohne Meldungen geht es - samt Aufbau, Posten und Board.
        val copyId = duplicate(source.eventId, DuplicateEventRequest(name = "Leer"))
        !EventService.deleteEvent(copyId)
        assertEquals(0, !count(EVENT, EVENT.ID.eq(copyId)))
        assertEquals(0, !count(COMPETITION, COMPETITION.EVENT.eq(copyId)))
    }

    @Test
    fun aTestEventIsDeletedWithRegistrationsAndRaces() = testComprehension {
        val source = seedSource()
        // Die Quelle selbst zur Testveranstaltung machen: Sie hat eine Meldung, einen Lauf und ein Ergebnis.
        !Jooq.query {
            update(EVENT).set(EVENT.PUBLISHED, false).set(EVENT.TEST, true).where(EVENT.ID.eq(source.eventId)).execute()
        }
        val matches = !setupMatchesOf(source.eventId)

        !EventService.deleteEvent(source.eventId)

        assertEquals(0, !count(EVENT, EVENT.ID.eq(source.eventId)))
        assertEquals(0, !count(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(source.eventId)))
        assertEquals(0, !count(COMPETITION, COMPETITION.EVENT.eq(source.eventId)))
        assertEquals(0, !count(COMPETITION_MATCH, COMPETITION_MATCH.COMPETITION_SETUP_MATCH.`in`(matches)))
        assertEquals(0, !count(TIMING_STATION, TIMING_STATION.EVENT.eq(source.eventId)))

        assertKIOFails(EventError.NotFound) { EventService.deleteEvent(source.eventId) }
    }
}
