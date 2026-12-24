package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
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
import org.jooq.DSLContext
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

    /*
     * Die Matrix läuft in zwei Hälften der Jobs (je eigener Test): Jede Hälfte braucht rund 2250 Aufrufe und bleibt
     * auch unter Last des Rechners unter der festen 60-s-Grenze von testApplication; zusammen prüfen sie dasselbe.
     */
    @Test
    fun `jeder Job erreicht an seiner Veranstaltung genau die Routen seiner Rechte (erste Hälfte)`() =
        matrix(jobs.take(jobs.size / 2))

    @Test
    fun `jeder Job erreicht an seiner Veranstaltung genau die Routen seiner Rechte (zweite Hälfte)`() =
        matrix(jobs.drop(jobs.size / 2))

    private fun matrix(jobs: List<Job>) = testApplicationComprehension {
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
                val expected = entry.reachesAfter(held) && !entry.notAtEvent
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

    /**
     * Vollständigkeit von [RouteRights] (Review-Befund N3, ADR-0119): Für jede Route außerhalb der Tabelle
     * kommt ein Konto mit allen Rechten der Veranstaltungs- und App-Ressourcen genau dann durch, wenn auch ein
     * Konto ohne Rechte durchkommt. Sonst verlangt die Route ein solches Recht und fehlt in der Tabelle; die
     * Meldung nennt die einzeln ermittelten Rechte als fertige Zeile. Grenze: Routen, die den Rumpf vor der
     * Prüfung lesen, antworten mit `{}` beiden Konten gleich (400) und fallen hier nicht auf.
     */
    @Test
    fun `jede Route mit einem Recht der Veranstaltung oder einer App steht in RouteRights`() = testApplicationComprehension {
        var routes: Set<String> = emptySet()
        extendApplication {
            routes = plugin(RoutingRoot).getAllRoutes().mapNotNull { routeKey(it.toString()) }.toSet()
        }
        client.get("/api/health")
        !seedEvents()

        val monitored = Privilege.entries.filter { it.scope == Privilege.Scope.GLOBAL && it.resource in appResources }
        val none = !session(null)
        val all = !sessionWith(monitored)
        val single: Map<Privilege, String> = monitored.associateWith { p -> !sessionWith(listOf(p)) }

        val listed = RouteRights.entries.map { it.route }.toSet()
        val missing = mutableListOf<String>()
        // Abmelden beendet die Sitzung der Prüfkonten; es verlangt kein Recht.
        val candidates = (routes - listed).filterNot { it.endsWith(" /login") }.sorted()
        candidates.forEach { route ->
            val withAll = call(route, all).status
            val withNone = call(route, none).status
            if (withAll.passes() && !withNone.passes()) {
                val needs = single.filter { (_, session) -> call(route, session).status.passes() }.keys
                val rights = needs.joinToString(", ") { it.toString() }.ifEmpty { "ALL? (kein Einzelrecht genügt)" }
                missing += "Entry(\"$route\", listOf($rights), listOf($rights)),"
            }
        }
        // Gegenprobe: Die Prüfkonten waren bis zuletzt angemeldet (sonst wäre jede Antwort 401 und nichts fiele auf).
        val probe = request(HttpMethod.Get, "/event/$eventE/invoices", all).status
        assertTrue(probe.passes(), "Prüfkonto angemeldet: $probe")
        println("RouteRights-Vollständigkeit: ${candidates.size} Routen außerhalb der Tabelle geprüft, ${missing.size} fehlen")
        if (missing.isNotEmpty()) fail("In RouteRights fehlen (${missing.size}):\n" + missing.joinToString("\n"))
    }

    @Test
    fun `UPDATE EVENT steht nur noch an den Stellen, die die Veranstaltung einrichten`() {
        val main = File("src/main/kotlin")
        val found = main.walkTopDown().filter { it.isFile && it.extension == "kt" }
            .associate { it.relativeTo(main).path.substringAfterLast("/app/") to Regex("""\bUpdateEventGlobal\b""").findAll(it.readText()).count() }
            .filterValues { it > 0 }
        assertEquals(
            mapOf(
                // Veranstaltung einrichten: Abschnitt Einrichten, Dokumente, Anbieter einladen/ausladen und ihre
                // Auswahl; Kataloge lesen (Dokumenttypen).
                "eventDocument/boundary/eventDocument.kt" to 3,
                // Anbieter einladen/ausladen und ihre Auswahl; Bedarf melden, ändern, löschen und dafür die
                // Materialarten lesen (ADR-0142); dazu die eine Stelle, die den Ausrichter an seiner Veranstaltung
                // entscheiden, zuteilen und die Vergabe schließen lässt (`authenticateActing`, Stufe 4), und der
                // Katalog der Materialarten, in dem auch der Ausrichter anlegt (`typeWriters`, `typeActor`).
                // Neuer Anbieter durch den Ausrichter: anlegen, Übernahme-Link senden und zurückziehen, und wer
                // dessen Kontaktadresse sieht.
                "material/boundary/material.kt" to 15,
                "eventDocumentType/boundary/eventDocumentType.kt" to 1,
                // Veranstaltung einrichten: PUT /event/{id}/setup und die Rückfrage vor dem Abschalten
                // einer App (GET /event/{id}/appUsage, ADR-0125).
                "event/boundary/event.kt" to 2,
                "auth/entity/Privilege.kt" to 1,
                "role/entity/Job.kt" to 1,
            ),
            found,
        )
    }

    // ---------------------------------------------------------------------------------------------

    private val appResources = setOf(
        Privilege.Resource.EVENT, Privilege.Resource.COMPETITION, Privilege.Resource.REGISTRATION,
        Privilege.Resource.SUBSTITUTION, Privilege.Resource.EXECUTION, Privilege.Resource.RESULT,
        Privilege.Resource.INVOICE, Privilege.Resource.LIVE_DASHBOARD, Privilege.Resource.TIMING,
        Privilege.Resource.BOARD, Privilege.Resource.STREAM, Privilege.Resource.TASK, Privilege.Resource.TEMPLATE,
        Privilege.Resource.APP_TIMING, Privilege.Resource.APP_EVENT_REQUIREMENT, Privilege.Resource.APP_QR_MANAGEMENT,
        Privilege.Resource.APP_COMPETITION_CHECK, Privilege.Resource.APP_CATERER,
    )

    private fun HttpStatusCode.passes() = this != HttpStatusCode.Unauthorized && this != HttpStatusCode.Forbidden

    /** Konto mit einer eigenen Rolle aus genau [privileges] beim ersten Ausrichter. */
    private fun sessionWith(privileges: Collection<Privilege>) = Jooq.query {
        val role = UUID.randomUUID()
        execute("insert into role (id, name, static, organizer, level, created_at, updated_at) values (?, 'Prüfrolle', false, ?, 'ORGANIZER', now(), now())", role, FIRST_ORGANIZER)
        privileges.forEach { p ->
            execute(
                "insert into role_has_privilege (role, privilege) select ?, id from privilege where action = ? and resource = ? and scope = ?",
                role, p.action.name, p.resource.name, p.scope.name,
            )
        }
        createSession(role, FIRST_ORGANIZER, null)
    }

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
    private fun session(role: UUID?, organizer: UUID? = null, event: UUID? = null) = Jooq.query { createSession(role, organizer, event) }

    private fun DSLContext.createSession(role: UUID?, organizer: UUID?, event: UUID?): String {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Job', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        if (role != null) execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, role, organizer, event)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        return """{"token":"$token"}"""
    }
}
