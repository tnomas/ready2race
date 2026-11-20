package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.entity.isOrganizerOnly
import de.lambda9.ready2race.backend.app.auth.entity.isPlatformOnly
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.testing.RouteRights
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.routing.*
import java.io.File
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * Abnahme der Rechte je App (ADR-0117) an der laufenden Anwendung.
 *
 * - **Matrix:** Je Job ein Konto mit dem Job **nur an Veranstaltung E**. Jede Route aus [RouteRights]
 *   (Kataloge mit `?event=E`, Rumpf `{}`) kommt genau dann durch (kein 401/403), wenn die Rechte des
 *   Jobs, die an einer Veranstaltung wirken, die Route nach B3a erreichen; sonst 403.
 * - **Befund aus dem B3-Plan:** Ein Konto mit Rolle nur an X schreibt mit `?event=X` nicht beim
 *   Ausrichter und löscht X nicht.
 * - **Kataloge im Veranstaltungskontext:** lesen mit `?event=`, nicht ohne, nicht für fremde Veranstaltungen.
 * - **Sperrklinke:** `UpdateEventGlobal` steht nur noch an den Stellen, die die Veranstaltung einrichten.
 */
class AppRightsMatrixTest {

    private val eventE = UUID.randomUUID()
    private val eventF = UUID.randomUUID()

    /** Die Jobs der Matrix: alle außer Betreiber, Nutzer, Verein und Anbieter (systemverwaltet). */
    private val jobs = Job.entries - setOf(Job.Superadmin, Job.Admin, Job.User, Job.ClubRepresentative, Job.MaterialProvider)

    private val nonUuidValues = mapOf(
        "graphicType" to "CLOCK",
        "documentType" to "INVOICE",
        "nameKey" to "testverein",
        "folderName" to "ordner",
        "accessToken" to "x".repeat(30),
        "passwordResetToken" to "x".repeat(30),
        "qrCode" to "qr-unbekannt",
        "qrCodeId" to "qr-unbekannt",
    )

    @Test
    fun `jeder Job erreicht an seiner Veranstaltung genau die Routen seiner Rechte`() = testApplicationComprehension {
        var routes: Set<String> = emptySet()
        extendApplication {
            routes = plugin(RoutingRoot).getAllRoutes().mapNotNull { routeKey(it.toString()) }.toSet()
        }
        client.get("/api/health")

        // Keine Leiche: jede Zeile der Tabelle ist eine Route der Anwendung.
        assertEquals(emptyList(), RouteRights.entries.map { it.route }.filter { it !in routes }, "RouteRights ohne Route")

        !seedEvents()
        val wrong = mutableListOf<String>()
        var calls = 0
        jobs.forEach { job ->
            val session = !session(job.roleId, event = eventE)
            val held = job.privileges.filter { !it.isOrganizerOnly() && !it.isPlatformOnly() }
            RouteRights.entries.filter { !it.bodyFirst && !it.optional }.forEach { entry ->
                val expected = entry.reachesAfter(held)
                val response = call(entry.route, session)
                calls++
                val passed = response.status != HttpStatusCode.Unauthorized && response.status != HttpStatusCode.Forbidden
                if (passed != expected) {
                    wrong += "${job.key}: ${entry.route} -> ${response.status.value} (erwartet ${if (expected) "durch" else "403"})"
                }
            }
        }
        println("AppRightsMatrixTest: ${jobs.size} Jobs, $calls Aufrufe, ${wrong.size} Abweichungen")
        if (wrong.isNotEmpty()) fail("Abweichungen (${wrong.size}):\n" + wrong.joinToString("\n"))
    }

    @Test
    fun `Rolle nur an einer Veranstaltung schreibt nicht beim Ausrichter und loescht die Veranstaltung nicht`() = testApplicationComprehension {
        !seedEvents()
        // Die Admin-Rolle trägt alle Rechte; an der Veranstaltung wirken die organisationsweiten nicht.
        val eventOnly = !session(Job.Admin.roleId, event = eventE)
        val management = !session(Job.CompetitionManagement.roleId, event = eventE)

        listOf(eventOnly, management).forEach { session ->
            assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Post, "/fee?event=$eventE", session).status, "POST /fee?event=E")
            assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Post, "/role?event=$eventE", session).status, "POST /role?event=E")
            assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Post, "/event?event=$eventE", session).status, "POST /event?event=E")
            assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Delete, "/event/$eventE", session).status, "DELETE /event/E")
        }
        assertTrue(!Jooq.query { fetchExists(EVENT, EVENT.ID.eq(eventE)) }, "Veranstaltung E besteht weiter")

        // Gegenprobe: dieselbe Rolle beim Ausrichter darf es.
        val atOrganizer = !session(Job.CompetitionManagement.roleId, organizer = FIRST_ORGANIZER)
        assertEquals(HttpStatusCode.Created, request(HttpMethod.Post, "/fee", atOrganizer, """{"name":"Startgeld","description":null}""").status)
        assertEquals(HttpStatusCode.NoContent, request(HttpMethod.Delete, "/event/$eventF", atOrganizer).status)
    }

    @Test
    fun `Kataloge des Ausrichters liest ein Konto an der Veranstaltung mit event in der Query`() = testApplicationComprehension {
        !seedEvents()
        val finance = !session(Job.Finance.roleId, event = eventE)

        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/bankAccount", finance).status, "ohne event")
        assertEquals(HttpStatusCode.OK, request(HttpMethod.Get, "/bankAccount?event=$eventE", finance).status, "mit event=E")
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/bankAccount?event=$eventF", finance).status, "fremde Veranstaltung")
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Post, "/bankAccount?event=$eventE", finance).status, "schreiben")

        val registrationOffice = !session(Job.RegistrationOffice.roleId, organizer = FIRST_ORGANIZER)
        assertEquals(HttpStatusCode.OK, request(HttpMethod.Get, "/fee", registrationOffice).status, "Meldestelle beim Ausrichter")
    }

    @Test
    fun `UPDATE EVENT steht nur noch an den Stellen, die die Veranstaltung einrichten`() {
        val main = File("src/main/kotlin")
        val found = main.walkTopDown().filter { it.isFile && it.extension == "kt" }
            .associate { it.relativeTo(main).path.substringAfterLast("/app/") to Regex("""\bUpdateEventGlobal\b""").findAll(it.readText()).count() }
            .filterValues { it > 0 }
        assertEquals(
            mapOf(
                // Veranstaltung einrichten: Dokumente, Anbieter einladen/ausladen; Kataloge lesen (Dokumenttypen).
                "eventDocument/boundary/eventDocument.kt" to 3,
                "material/boundary/material.kt" to 2,
                "eventDocumentType/boundary/eventDocumentType.kt" to 1,
                // Übergang bis B3c: altes PUT /event/{id} mit allen Abschnittsrechten.
                "event/boundary/event.kt" to 1,
                "auth/entity/Privilege.kt" to 1,
                "role/entity/Job.kt" to 1,
            ),
            found,
        )
    }

    // ---------------------------------------------------------------------------------------------

    private fun routeKey(node: String): String? {
        val method = Regex("""\(method:([A-Z]+)\)""").find(node)?.groupValues?.get(1) ?: return null
        if (node.contains("{...}")) return null
        val path = node.replace(Regex("""/\([^)]*\)"""), "").removePrefix("/api").trimEnd('/').ifEmpty { "/" }
        return "$method $path"
    }

    private suspend fun TestApplicationComprehensionScope<*>.call(route: String, session: String): HttpResponse {
        val (method, template) = route.split(" ", limit = 2)
        var path = Regex("""\{([^}?]+)\??}""").replace(template) { m ->
            val name = m.groupValues[1]
            if (name == "eventId") eventE.toString() else nonUuidValues[name] ?: UUID.randomUUID().toString()
        }
        if (!template.contains("{eventId}")) path += "?event=$eventE"
        return request(HttpMethod.parse(method), path, session, if (method == "POST" || method == "PUT") "{}" else null)
    }

    private suspend fun TestApplicationComprehensionScope<*>.request(
        method: HttpMethod,
        path: String,
        session: String,
        body: String? = if (method == HttpMethod.Post || method == HttpMethod.Put) "{}" else null,
    ): HttpResponse = client.request("/api$path") {
        this.method = method
        header("X-Api-Session", session)
        if (body != null) {
            contentType(ContentType.Application.Json)
            setBody(body)
        }
    }

    private fun seedEvents() = Jooq.query {
        listOf(eventE, eventF).forEach {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, true, now(), now())", it, FIRST_ORGANIZER)
        }
    }

    /** Konto mit [role] im gegebenen Kontext; liefert den Kopf `X-Api-Session`. */
    private fun session(role: UUID, organizer: UUID? = null, event: UUID? = null) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Job', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, role, organizer, event)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }
}
