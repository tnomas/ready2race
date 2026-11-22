package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Abschnitte der Veranstaltung (ADR-0119): Jeder Abschnitt schreibt genau seine Spalten, mit dem Rumpf,
 * den die Oberfläche für diese Felder sendet (Datumsangaben wie im `EventDto`), verlangt das Recht seines
 * Bereichs, lässt Fehlendes unverändert und leert nur über `clear`.
 */
class EventSettingsSectionsTest {

    private val eventId = UUID.randomUUID()

    private data class Section(
        val path: String,
        val privilege: Privilege,
        val body: String,
        /** Spalte → erwarteter Wert nach dem Aufruf. */
        val expected: Map<String, Any?>,
    )

    private val sections = listOf(
        Section(
            "setup", Privilege.UpdateEventGlobal,
            """{"name":"Neuer Name","description":"Neue Beschreibung","location":"Kiel","published":false,"apps":["timing","boards"]}""",
            mapOf(
                "name" to "Neuer Name", "description" to "Neue Beschreibung", "location" to "Kiel", "published" to false,
                // ADR-0125: vollständige Liste, Regattabüro immer dabei.
                "apps" to listOf("raceOffice", "timing", "boards"),
            ),
        ),
        Section(
            "settings/planning", Privilege.UpdateCompetitionGlobal,
            """{"mixedTeamTerm":"Vereinskette"}""",
            mapOf("mixed_team_term" to "Vereinskette"),
        ),
        Section(
            "settings/registration", Privilege.UpdateRegistrationGlobal,
            """{"registrationAvailableFrom":"2026-12-01T08:00:00","registrationAvailableTo":"2026-12-10T20:00:00",
               "lateRegistrationAvailableTo":"2026-12-12T20:00:00","allowParticipantSelfRegistration":true,
               "allowCrossClubRegistration":true,"allowSelfSubmission":true,"submissionNeedsVerification":true,
               "teamNumbersAsStartNumbers":true}""",
            mapOf(
                "registration_available_from" to LocalDateTime.of(2026, 12, 1, 8, 0),
                "registration_available_to" to LocalDateTime.of(2026, 12, 10, 20, 0),
                "late_registration_available_to" to LocalDateTime.of(2026, 12, 12, 20, 0),
                "participant_self_registration" to true,
                "cross_club_registration" to true,
                "self_submission" to true,
                "submission_needs_verification" to true,
                "team_numbers_as_start_numbers" to true,
            ),
        ),
        Section(
            "settings/raceDay", Privilege.UpdateExecutionGlobal,
            """{"chainProgressionMode":"REGATTABUERO","autoCreateFollowingRounds":true,"executionAutoRefresh":false,"executionAutoRefreshSeconds":30}""",
            mapOf(
                "chain_progression_mode" to "REGATTABUERO",
                "auto_create_following_rounds" to true,
                "execution_auto_refresh" to false,
                "execution_auto_refresh_seconds" to 30,
            ),
        ),
        Section(
            "settings/results", Privilege.UpdateResultGlobal,
            """{"publicResultsVisibility":"RESULTS_COMPLETE"}""",
            mapOf("public_results_visibility" to "RESULTS_COMPLETE"),
        ),
        Section(
            "settings/cash", Privilege.UpdateInvoiceGlobal,
            """{"invoicePrefix":"KI26","paymentDueBy":"2027-01-15","latePaymentDueBy":"2027-01-31"}""",
            mapOf(
                "invoice_prefix" to "KI26",
                "payment_due_by" to LocalDate.of(2027, 1, 15),
                "late_payment_due_by" to LocalDate.of(2027, 1, 31),
            ),
        ),
        Section(
            "settings/displays", Privilege.UpdateBoardGlobal,
            """{"showBreaksOnPublicBoards":true}""",
            mapOf("show_breaks_on_public_boards" to true),
        ),
    )

    @Test
    fun `jeder Abschnitt schreibt genau seine Spalten und verlangt das Recht seines Bereichs`() = testApplicationComprehension {
        client.get("/api/health")
        !seedEvent()

        sections.forEachIndexed { index, section ->
            val own = !session(section.privilege)
            val other = !session(sections[(index + 1) % sections.size].privilege)

            assertEquals(HttpStatusCode.Forbidden, put(section.path, other, section.body).status, "${section.path} mit fremdem Recht")

            val before = !row()
            assertEquals(HttpStatusCode.NoContent, put(section.path, own, section.body).status, section.path)
            val after = !row()

            val changed = after.keys.filter { after[it] != before[it] && it !in setOf("updated_at", "updated_by") }
            assertEquals(section.expected.keys.sorted(), changed.sorted(), "${section.path}: geänderte Spalten")
            section.expected.forEach { (column, value) -> assertEquals(value, after[column], "${section.path}: $column") }

            // Fehlend = unverändert.
            assertEquals(HttpStatusCode.NoContent, put(section.path, own, "{}").status, "${section.path} leer")
            val unchanged = !row()
            assertEquals(after - setOf("updated_at", "updated_by"), unchanged - setOf("updated_at", "updated_by"), "${section.path} leer")
        }
    }

    @Test
    fun `Leeren nur ausdruecklich, Setzen und Leeren zugleich ist ein Widerspruch`() = testApplicationComprehension {
        client.get("/api/health")
        !seedEvent()
        val cash = !session(Privilege.UpdateInvoiceGlobal)
        val setup = !session(Privilege.UpdateEventGlobal)

        assertEquals(HttpStatusCode.NoContent, put("settings/cash", cash, """{"clear":["paymentDueBy"]}""").status)
        val after = !row()
        assertEquals(null, after["payment_due_by"])
        assertEquals("A26", after["invoice_prefix"], "nicht geleertes Feld bleibt")

        // Ungültige Rümpfe: 422 wie jede Validierung; Ergebnisart ohne Challenge: 400 (EventError).
        assertEquals(HttpStatusCode.UnprocessableEntity, put("settings/cash", cash, """{"invoicePrefix":"X","clear":["invoicePrefix"]}""").status)
        assertEquals(HttpStatusCode.UnprocessableEntity, put("settings/cash", cash, """{"invoicePrefix":"  "}""").status, "leerer Präfix")
        assertEquals(HttpStatusCode.BadRequest, put("setup", setup, """{"challengeResultType":"DISTANCE"}""").status, "keine Challenge")
        assertEquals(HttpStatusCode.UnprocessableEntity, put("settings/raceDay", !session(Privilege.UpdateExecutionGlobal), """{"executionAutoRefreshSeconds":1}""").status)
        assertEquals("A26", (!row())["invoice_prefix"])
    }

    @Test
    fun `Fixierung folgt der Meldungsnummern-Regel und schreibt sie nicht`() = testApplicationComprehension {
        client.get("/api/health")
        !seedEvent()
        val registration = !session(Privilege.UpdateRegistrationGlobal)

        assertEquals(HttpStatusCode.NoContent, put("settings/registration", registration, """{"teamNumbersAsStartNumbers":true}""").status)
        assertEquals(HttpStatusCode.NoContent, finalize(registration, "").status)
        assertEquals(true, (!row())["team_numbers_as_start_numbers"], "Regel an: bleibt an")

        assertEquals(HttpStatusCode.NoContent, put("settings/registration", registration, """{"teamNumbersAsStartNumbers":false}""").status)
        assertEquals(HttpStatusCode.NoContent, finalize(registration, "").status)
        assertEquals(false, (!row())["team_numbers_as_start_numbers"], "Regel aus: bleibt aus")
    }

    @Test
    fun `Anlegen mit dem Rumpf des knappen Dialogs setzt die Vorgaben`() = testApplicationComprehension {
        client.get("/api/health")
        val creator = !session(Privilege.CreateEventGlobal)
        val response = client.post("/api/event") {
            header("X-Api-Session", creator)
            contentType(ContentType.Application.Json)
            setBody("""{"name":"Herbstregatta","description":null,"location":"Flensburg","challengeEvent":false}""")
        }
        assertEquals(HttpStatusCode.Created, response.status, response.bodyAsText())
        val id = UUID.fromString(response.bodyAsText().trim('"'))
        val created = !Jooq.query { fetchOne(EVENT, EVENT.ID.eq(id))!!.intoMap() }
        assertEquals(false, created["published"])
        assertEquals(false, created["show_breaks_on_public_boards"])
        assertEquals("FINISHED_ONLY", created["public_results_visibility"])
        assertEquals(false, created["cross_club_registration"])
        assertEquals(false, created["participant_self_registration"])
        assertEquals("Flensburg", created["location"])

        val challenge = client.post("/api/event") {
            header("X-Api-Session", creator)
            contentType(ContentType.Application.Json)
            setBody("""{"name":"Challenge","challengeEvent":true}""")
        }
        assertEquals(HttpStatusCode.UnprocessableEntity, challenge.status, "Challenge ohne Ergebnisart")
    }

    @Test
    fun `Praefix und Rechnungsstand stehen nur mit einem Recht der Kasse in der Antwort`() = testApplicationComprehension {
        client.get("/api/health")
        !seedEvent()
        val reader = !session(Privilege.ReadEventGlobal)
        val cash = !session(Privilege.ReadEventGlobal, Privilege.ReadInvoiceGlobal)

        val asReader = client.get("/api/event/$eventId") { header("X-Api-Session", reader) }.bodyAsText()
        val asCash = client.get("/api/event/$eventId") { header("X-Api-Session", cash) }.bodyAsText()
        assertEquals(false, asReader.contains("\"invoicePrefix\":\"A26\""), asReader)
        assertEquals(true, asCash.contains("\"invoicePrefix\":\"A26\""), asCash)
    }

    // ---------------------------------------------------------------------------------------------

    private suspend fun TestApplicationComprehensionScope<*>.put(path: String, session: String, body: String): HttpResponse =
        client.put("/api/event/$eventId/$path") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody(body)
        }

    private suspend fun TestApplicationComprehensionScope<*>.finalize(session: String, query: String): HttpResponse =
        client.post("/api/event/$eventId/finalizeRegistrations$query") { header("X-Api-Session", session) }

    /** Arrays (`apps`, ADR-0125) als Liste, damit Vergleiche den Inhalt prüfen statt der Referenz. */
    private fun row() = Jooq.query {
        fetchOne(EVENT, EVENT.ID.eq(eventId))!!.intoMap().mapValues { (_, v) -> if (v is Array<*>) v.toList() else v }
    }

    /** Veranstaltung mit Werten in jedem Abschnitt (Stand „A“). */
    private fun seedEvent() = Jooq.query {
        execute(
            """
            insert into event (id, name, description, location, organizer, published, created_at, updated_at,
                registration_available_from, registration_available_to, late_registration_available_to,
                invoice_prefix, payment_due_by, late_payment_due_by, mixed_team_term,
                self_submission, submission_needs_verification, participant_self_registration, cross_club_registration,
                chain_progression_mode, auto_create_following_rounds, show_breaks_on_public_boards,
                public_results_visibility, execution_auto_refresh, execution_auto_refresh_seconds,
                team_numbers_as_start_numbers, challenge_event)
            values (?, 'Regatta A', 'Beschreibung A', 'Ort A', ?, true, now(), now(),
                '2026-11-01 08:00', '2026-11-10 20:00', '2026-11-12 20:00',
                'A26', '2026-11-30', '2026-12-05', 'Renngemeinschaft',
                false, false, false, false,
                'DEAKTIVIERT', false, false,
                'FINISHED_ONLY', true, 5,
                false, false)
            """.trimIndent(),
            eventId, FIRST_ORGANIZER,
        )
    }

    /** Konto mit einer eigenen Rolle aus genau [privileges], beim ersten Ausrichter. */
    private fun session(vararg privileges: Privilege) = Jooq.query {
        val user = UUID.randomUUID()
        val role = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Ab', 'Schnitt', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into role (id, name, static, organizer, level, created_at, updated_at) values (?, 'Abschnitt', false, ?, 'ORGANIZER', now(), now())", role, FIRST_ORGANIZER)
        privileges.forEach { p ->
            execute(
                "insert into role_has_privilege (role, privilege) select ?, id from privilege where action = ? and resource = ? and scope = ?",
                role, p.action.name, p.resource.name, p.scope.name,
            )
        }
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, role, FIRST_ORGANIZER)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }
}
