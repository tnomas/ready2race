package de.lambda9.ready2race.backend.app.organizer

import com.fasterxml.jackson.databind.JsonNode
import de.lambda9.ready2race.backend.app.globalConfigurations.boundary.ThemeUpload
import de.lambda9.ready2race.backend.app.globalConfigurations.entity.UpdateThemeRequest
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerService
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerAssetKind
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.file.File
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import org.jooq.DSLContext
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Auftritt je Ausrichter (B4b, ADR-0126): Stammdaten lesen und schreiben nur im eigenen Ausrichter,
 * Einstiegsseite über die Kurzadresse, Erscheinungsbild im Kontext einer Veranstaltung.
 */
class OrganizerAppearanceTest {

    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000b2")
    private val eventA = UUID.randomUUID()
    private val eventAPast = UUID.randomUUID()
    private val eventAHidden = UUID.randomUUID()
    private val eventB = UUID.randomUUID()

    private fun seed() = Jooq.query {
        execute(
            "insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Zweiter Ausrichter', 'zweiter', now(), now())",
            organizerB,
        )
        listOf(
            Triple(eventA, FIRST_ORGANIZER, true),
            Triple(eventAPast, FIRST_ORGANIZER, true),
            Triple(eventAHidden, FIRST_ORGANIZER, false),
            Triple(eventB, organizerB, true),
        ).forEach { (id, organizer, published) ->
            execute(
                "insert into event (id, name, organizer, published, created_at, updated_at) values (?, ?, ?, ?, now(), now())",
                id, "Regatta $id", organizer, published,
            )
        }
        execute("insert into event_day (id, event, date, created_at, updated_at) values (?, ?, current_date - 400, now(), now())", UUID.randomUUID(), eventAPast)
        execute("insert into event_day (id, event, date, created_at, updated_at) values (?, ?, current_date + 30, now(), now())", UUID.randomUUID(), eventA)
    }

    @Test
    fun `Leitung liest und schreibt nur den eigenen Ausrichter`() = testApplicationComprehension {
        !seed()
        val leadA = !session(Job.OrganizerManagement.roleId, organizer = FIRST_ORGANIZER)
        val leadB = !session(Job.OrganizerManagement.roleId, organizer = organizerB)
        val atEventA = !session(Job.CompetitionManagement.roleId, event = eventA)

        assertEquals(HttpStatusCode.OK, request(HttpMethod.Get, "/organizer/$FIRST_ORGANIZER", leadA).status)
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/organizer/$FIRST_ORGANIZER", leadB).status, "B liest A nicht")
        assertEquals(organizerB.toString(), json(request(HttpMethod.Get, "/organizer", leadB))["id"].asText(), "Ausrichter des Kontexts")

        val body = """{"name":"Erster Ausrichter","shortName":"erster","mailSenderName":"Regattabüro Erster","mailReplyTo":"buero@erster.example"}"""
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Put, "/organizer/$FIRST_ORGANIZER", leadB, body).status, "B schreibt A nicht")
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Put, "/organizer/$FIRST_ORGANIZER", atEventA, body).status, "nie aus einer Zuweisung an der Veranstaltung")
        assertEquals(HttpStatusCode.NoContent, request(HttpMethod.Put, "/organizer/$FIRST_ORGANIZER", leadA, body).status)

        val read = json(request(HttpMethod.Get, "/organizer/$FIRST_ORGANIZER", leadA))
        assertEquals("erster", read["shortName"].asText())
        assertEquals("Regattabüro Erster", read["mailSenderName"].asText())
        assertEquals("buero@erster.example", read["mailReplyTo"].asText())

        val taken = request(HttpMethod.Put, "/organizer/$organizerB", leadB, body.replace("Erster Ausrichter", "B"))
        assertEquals(HttpStatusCode.Conflict, taken.status, "Kurzadresse vergeben")
        assertTrue(taken.bodyAsText().contains("ORGANIZER_SHORT_NAME_TAKEN"))
        val invalid = """{"name":"B","shortName":"Groß Buchstaben","mailSenderName":null,"mailReplyTo":null}"""
        assertEquals(HttpStatusCode.UnprocessableEntity, request(HttpMethod.Put, "/organizer/$organizerB", leadB, invalid).status)
    }

    @Test
    fun `Absendername ohne Steuerzeichen, leere Antwortadresse heisst wie die Installation`() = testApplicationComprehension {
        !seed()
        val leadB = !session(Job.OrganizerManagement.roleId, organizer = organizerB)
        // Ein Zeilenumbruch im Anzeigenamen landet in der From-Kopfzeile jeder Mail des Ausrichters.
        val crlf = """{"name":"B","shortName":"zweiter","mailSenderName":"Büro\r\nBcc: x@example.org","mailReplyTo":null}"""
        assertEquals(HttpStatusCode.UnprocessableEntity, request(HttpMethod.Put, "/organizer/$organizerB", leadB, crlf).status)
        val tab = """{"name":"B","shortName":"zweiter","mailSenderName":"Büro\tB","mailReplyTo":null}"""
        assertEquals(HttpStatusCode.UnprocessableEntity, request(HttpMethod.Put, "/organizer/$organizerB", leadB, tab).status)

        val blank = """{"name":"B","shortName":"zweiter","mailSenderName":" ","mailReplyTo":""}"""
        assertEquals(HttpStatusCode.NoContent, request(HttpMethod.Put, "/organizer/$organizerB", leadB, blank).status)
        val read = json(request(HttpMethod.Get, "/organizer/$organizerB", leadB))
        assertTrue(read.path("mailSenderName").let { it.isMissingNode || it.isNull })
        assertTrue(read.path("mailReplyTo").let { it.isMissingNode || it.isNull })
    }

    @Test
    fun `Logo und Schrift werden nie als Seite ausgeliefert`() = testApplicationComprehension {
        !Jooq.query {
            execute(
                "insert into organizer_asset (organizer, kind, filename, content_type, data, updated_at) values (?, 'LOGO', 'logo.svg', 'image/svg+xml', ?, now())",
                FIRST_ORGANIZER, "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".toByteArray(),
            )
        }
        val logo = client.get("/api/organizer/$FIRST_ORGANIZER/logo")
        assertEquals(HttpStatusCode.OK, logo.status)
        assertEquals("nosniff", logo.headers["X-Content-Type-Options"])
        assertTrue(logo.headers["Content-Security-Policy"].orEmpty().contains("sandbox"), "ein SVG mit Skript läuft nicht")
        assertTrue(logo.headers[HttpHeaders.ContentDisposition].orEmpty().startsWith("attachment"))
    }

    @Test
    fun `Einstiegsseite zeigt nur veroeffentlichte Veranstaltungen dieses Ausrichters ohne Absender`() = testApplicationComprehension {
        !seed()
        val page = client.get("/api/organizer/public/ausrichter")
        assertEquals(HttpStatusCode.OK, page.status)
        val dto = json(page)
        assertEquals(FIRST_ORGANIZER.toString(), dto["id"].asText())
        val ids = dto["events"].map { it["id"].asText() }.toSet()
        assertTrue(eventA.toString() in ids && eventAPast.toString() in ids, "kommende und vergangene")
        assertTrue(eventAHidden.toString() !in ids, "unveröffentlichte nicht")
        assertTrue(eventB.toString() !in ids, "fremde nicht")
        assertTrue(!dto.has("mailSenderName") && !dto.has("mailReplyTo"), "kein Absender auf der öffentlichen Seite")
        assertTrue(dto.path("theme").let { it.isMissingNode || it.isNull }, "ohne eigenes Theme erbt er das der Installation")

        assertEquals(HttpStatusCode.NotFound, client.get("/api/organizer/public/gibtsnicht").status)
    }

    @Test
    fun `Erscheinungsbild einer Veranstaltung ist das ihres Ausrichters`() = testApplicationComprehension {
        !seed()
        val ofB = json(client.get("/api/event/$eventB/theme"))
        assertEquals(organizerB.toString(), ofB["organizerId"].asText())
        assertTrue(ofB.path("theme").let { it.isMissingNode || it.isNull }, "B ohne eigenes Theme")
        assertEquals(HttpStatusCode.NotFound, client.get("/api/event/${UUID.randomUUID()}/theme").status)
    }

    @Test
    fun `eigenes Theme mit Logo setzen und zuruecksetzen`() = testComprehension {
        val logo = File("logo.png", byteArrayOf(1, 2, 3))
        !OrganizerService.updateTheme(
            FIRST_ORGANIZER,
            ThemeUpload(themeRequest(enableLogo = true), fontFile = null, logoFile = logo),
            SYSTEM_USER,
        )
        val organizer = assertNotNull(!OrganizerRepo.get(FIRST_ORGANIZER))
        val theme = assertNotNull(OrganizerService.themeOf(organizer))
        assertEquals("#112233", theme.primary.main)
        assertEquals("logo.png", theme.customLogo.filename)
        val file = !OrganizerService.asset(FIRST_ORGANIZER, OrganizerAssetKind.LOGO)
        assertEquals(3, file.bytes.size)

        // Ohne neue Datei bleibt das Logo; abgeschaltet verschwindet es.
        !OrganizerService.updateTheme(FIRST_ORGANIZER, ThemeUpload(themeRequest(enableLogo = true), null, null), SYSTEM_USER)
        assertTrue(!OrganizerRepo.hasAsset(FIRST_ORGANIZER, OrganizerAssetKind.LOGO))
        !OrganizerService.updateTheme(FIRST_ORGANIZER, ThemeUpload(themeRequest(enableLogo = false), null, null), SYSTEM_USER)
        assertTrue(!(!OrganizerRepo.hasAsset(FIRST_ORGANIZER, OrganizerAssetKind.LOGO)))

        !OrganizerService.resetTheme(FIRST_ORGANIZER, SYSTEM_USER)
        assertNull(OrganizerService.themeOf(assertNotNull(!OrganizerRepo.get(FIRST_ORGANIZER))))
    }

    // ---------------------------------------------------------------------------------------------

    private fun themeRequest(enableLogo: Boolean) = UpdateThemeRequest.example.copy(
        primary = UpdateThemeRequest.PrimaryColorsRequest(main = "#112233", light = "#eeeeee"),
        enableCustomFont = false,
        enableCustomLogo = enableLogo,
    )

    private suspend fun json(response: HttpResponse): JsonNode = jsonMapper.readTree(response.bodyAsText())

    private fun session(role: UUID, organizer: UUID? = null, event: UUID? = null) = Jooq.query { createSession(role, organizer, event) }

    private fun DSLContext.createSession(role: UUID, organizer: UUID?, event: UUID?): String {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Leitung', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, role, organizer, event)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        return """{"token":"$token"}"""
    }

    private suspend fun TestApplicationComprehensionScope<*>.request(
        method: HttpMethod,
        path: String,
        session: String,
        body: String? = null,
    ): HttpResponse = client.request("/api$path") {
        this.method = method
        header("X-Api-Session", session)
        if (body != null) {
            contentType(ContentType.Application.Json)
            setBody(body)
        }
    }
}
