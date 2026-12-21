package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.boundary.ORGANIZER_HEADER
import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.CLUB_REPRESENTATIVE_ROLE
import de.lambda9.ready2race.backend.database.FINANCE_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.routing.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * Abnahme der Trennung nach außen (B4a, ADR-0123): Mit zwei Ausrichtern in der Datenbank fährt der
 * Test **jede GET-Route ohne Pfadparameter** mit der Leitung von Ausrichter A und von Ausrichter B
 * (Admin-Rolle beim Ausrichter, ohne Kopfzeile: der Kontext kommt aus der einen Zuweisung) und
 * verlangt, dass im Rumpf keine Kennung eines Objekts des anderen Ausrichters steht.
 *
 * - Die Routen kommen aus der laufenden Anwendung. Jede GET-Route ohne Pfadparameter muss in
 *   [listRoutes] eingeordnet sein (Vollständigkeit); eine Zeile ohne Route fällt ebenfalls auf.
 * - Listen des Ausrichters ([Kind.ORGANIZER]) müssen für beide Konten erfolgreich antworten - eine
 *   Ablehnung würde den Filter nicht belegen.
 * - Einzelabrufe über eine Kennung im Pfad prüft der [RouteSeparationTest] (404 aus der Kontextprüfung).
 */
class OrganizerListSeparationTest {

    /**
     * - [ORGANIZER]: Liste des Ausrichters, muss für beide Leitungen antworten und darf nichts Fremdes zeigen.
     * - [PLATFORM]: Daten der Plattform (Vereine, Material, Rechte, WebDAV …); darf nichts Fremdes zeigen.
     * - [PUBLIC]: öffentliche Liste aller Ausrichter der Installation (ADR-0123); `X-Organizer` grenzt ein
     *   (eigene Prüfung unten), deshalb ohne Leck-Prüfung.
     * - [OWN]: eigenes Konto bzw. Technisches; darf nichts Fremdes zeigen.
     * - [EVENT]: Veranstaltung als Pflicht-Query (`eventId`) - geprüft wie ein Objekt im Pfad
     *   ([RouteSeparationTest]); ohne Query 400, darf nichts Fremdes zeigen.
     */
    private enum class Kind { ORGANIZER, PLATFORM, PUBLIC, OWN, EVENT }

    /** Pflicht-Query einer Liste, ohne die sie 400 antwortet (sie wird trotzdem auf Lecks geprüft). */
    private val requiredQuery: Map<String, String> = mapOf("GET /email/templates" to "?language=DE")

    /** Jede GET-Route ohne Pfadparameter (ohne `/api`) mit ihrer Einordnung. */
    private val listRoutes: Map<String, Kind> = linkedMapOf(
        "GET /assignedBankAccount" to Kind.ORGANIZER,
        "GET /assignedContact" to Kind.ORGANIZER,
        "GET /bankAccount" to Kind.ORGANIZER,
        "GET /competitionCategory" to Kind.ORGANIZER,
        "GET /competitionSetupTemplate" to Kind.ORGANIZER,
        "GET /competitionSetupTemplate/overview" to Kind.ORGANIZER,
        "GET /competitionTemplate" to Kind.ORGANIZER,
        "GET /contact" to Kind.ORGANIZER,
        "GET /documentTemplate" to Kind.ORGANIZER,
        "GET /documentTemplateType" to Kind.ORGANIZER,
        // Mailvorlagen gehören dem Ausrichter; seit B4b mit READ TEMPLATE beim Ausrichter (ADR-0126).
        "GET /email/templates" to Kind.ORGANIZER,
        "GET /event" to Kind.ORGANIZER,
        "GET /event/export" to Kind.ORGANIZER,
        "GET /eventDocumentType" to Kind.ORGANIZER,
        "GET /fee" to Kind.ORGANIZER,
        // Auftritt des Ausrichters des Kontexts (B4b, ADR-0126).
        "GET /organizer" to Kind.ORGANIZER,
        "GET /gapDocumentTemplate" to Kind.ORGANIZER,
        "GET /gapDocumentTemplateType" to Kind.ORGANIZER,
        "GET /invoice" to Kind.ORGANIZER,
        "GET /matchResultImportConfig" to Kind.ORGANIZER,
        "GET /namedParticipant" to Kind.ORGANIZER,
        "GET /pace-reference" to Kind.ORGANIZER,
        "GET /participantRequirement" to Kind.ORGANIZER,
        "GET /ratingCategory" to Kind.ORGANIZER,
        "GET /role" to Kind.ORGANIZER,
        "GET /startListConfig" to Kind.ORGANIZER,
        "GET /user" to Kind.ORGANIZER,
        "GET /user/invitation" to Kind.ORGANIZER,
        "GET /worktype" to Kind.ORGANIZER,
        "GET /app/qr-assignment/participants" to Kind.EVENT,
        "GET /club" to Kind.PLATFORM,
        "GET /club/search" to Kind.PLATFORM,
        "GET /clubNameRule" to Kind.PLATFORM,
        "GET /clubShortName" to Kind.PLATFORM,
        "GET /clubShortName/forName" to Kind.PLATFORM,
        "GET /email/smtp-override" to Kind.PLATFORM,
        "GET /globalConfigurations/createClubOnRegistration" to Kind.PLATFORM,
        "GET /job" to Kind.PLATFORM,
        "GET /materialProvider" to Kind.PLATFORM,
        "GET /materialType" to Kind.PLATFORM,
        "GET /privileges" to Kind.PLATFORM,
        "GET /user/registration" to Kind.PLATFORM,
        // Bereich „Plattform“ (C3, ADR-0127): Ausrichter mit Zustand, plattformweite Zuweisungen - nur Betreiber.
        "GET /platform/organizer" to Kind.PLATFORM,
        "GET /platform/assignment" to Kind.PLATFORM,
        "GET /webDAV/export" to Kind.PLATFORM,
        "GET /webDAV/import" to Kind.PLATFORM,
        "GET /webDAV/import/options" to Kind.PLATFORM,
        "GET /documentation" to Kind.PUBLIC,
        "GET /documentation/documentation.yaml" to Kind.PUBLIC,
        "GET /health" to Kind.PUBLIC,
        "GET /instance" to Kind.PUBLIC,
        "GET /event/public" to Kind.PUBLIC,
        // Ausrichter mit veröffentlichter Veranstaltung (Wurzel `/`, ADR-0127).
        "GET /organizer/public" to Kind.PUBLIC,
        "GET /event/registration" to Kind.PUBLIC,
        "GET /user/registration/singleCompetitionSelfRegistrationsAvailable" to Kind.PUBLIC,
        "GET /login" to Kind.OWN,
        "GET /user/clubRepresentative/approval" to Kind.OWN,
        // Verbindungen Person–Konto des eigenen Kontos (C4, ADR-0129).
        "GET /participantLink" to Kind.OWN,
    )

    private val orgB = UUID.fromString("00000000-0000-0000-0001-0000000000b4")

    /** Kennungen der Objekte je Ausrichter, die der jeweils andere nie sehen darf. */
    private val objects = mutableMapOf<UUID, MutableList<String>>()

    /** Je Ausrichter: Konto nur an seiner Veranstaltung, seine eigene Rolle, seine veröffentlichte Veranstaltung. */
    private val members = mutableMapOf<UUID, Triple<UUID, UUID, UUID>>()

    @Test
    fun `Listen ohne Objekt zeigen nur den eigenen Ausrichter`() = testApplicationComprehension {
        var routes: List<String> = emptyList()
        extendApplication {
            routes = plugin(RoutingRoot).getAllRoutes().mapNotNull { routeKey(it.toString()) }.distinct().sorted()
        }
        client.get("/api/health")
        val lists = routes.filter { it.startsWith("GET ") && !it.contains("{") && !it.contains("/ws/") }
        assertTrue(lists.size > 30, "GET-Listen: ${lists.size}")

        !seed(FIRST_ORGANIZER, "a")
        !seed(orgB, "b")
        val leaderA = !leader(FIRST_ORGANIZER)
        val leaderB = !leader(orgB)

        val leaks = mutableListOf<String>()
        val refusedLists = mutableListOf<String>()
        lists.forEach { route ->
            val path = route.removePrefix("GET ")
            listOf(Triple("A", leaderA, orgB), Triple("B", leaderB, FIRST_ORGANIZER)).forEach { (who, token, other) ->
                val r = client.get("/api$path${requiredQuery[route] ?: ""}") { header("X-Api-Session", token) }
                val body = r.bodyAsText()
                val seen = objects.getValue(other).filter { body.contains(it) }
                if (seen.isNotEmpty() && listRoutes[route] != Kind.PUBLIC) leaks += "$route als $who: ${r.status.value}, fremd: $seen"
                if (listRoutes[route] == Kind.ORGANIZER && !r.status.isSuccess()) {
                    refusedLists += "$route als $who: ${r.status.value} ${body.take(200)}"
                }
            }
        }

        // Öffentliche Liste: alle Ausrichter, die Kopfzeile grenzt ein (auch anonym).
        val publicAll = client.get("/api/event/public").bodyAsText()
        val publicB = client.get("/api/event/public") { header(ORGANIZER_HEADER, orgB.toString()) }.bodyAsText()
        assertTrue(objects.getValue(FIRST_ORGANIZER).any { publicAll.contains(it) } && objects.getValue(orgB).any { publicAll.contains(it) }, "öffentlich: beide Ausrichter")
        assertTrue(objects.getValue(FIRST_ORGANIZER).none { publicB.contains(it) } && objects.getValue(orgB).any { publicB.contains(it) }, "öffentlich mit X-Organizer: nur B")
        val ratingB = client.get("/api/ratingCategory") { header(ORGANIZER_HEADER, orgB.toString()) }.bodyAsText()
        assertTrue(objects.getValue(FIRST_ORGANIZER).none { ratingB.contains(it) }, "öffentliche Wertungskategorien mit X-Organizer: nur B")

        val unclassified = lists.filter { it !in listRoutes }
        println("OrganizerListSeparationTest: ${lists.size} GET-Listen, ${leaks.size} Lecks")
        if (unclassified.isNotEmpty()) println("OLST ohne Einordnung:\n${unclassified.joinToString("\n")}")
        if (leaks.isNotEmpty()) fail("Fremde Objekte in Listen (${leaks.size}):\n${leaks.joinToString("\n")}")
        assertEquals(emptyList(), unclassified, "GET-Listen ohne Einordnung")
        assertEquals(emptyList(), listRoutes.keys.filter { it !in lists }, "Einordnungen ohne Route")
        assertEquals(emptyList(), refusedLists, "Listen des Ausrichters abgelehnt")
    }

    @Test
    fun `Betreiber ohne Kopfzeile - ein Ausrichter wie heute, zwei verlangen die Angabe`() = testApplicationComprehension {
        client.get("/api/health")
        val operator = !operatorSession()
        // Ein Ausrichter: alles wie heute.
        assertEquals(HttpStatusCode.OK, client.get("/api/fee") { header("X-Api-Session", operator) }.status)

        !seed(orgB, "b")
        val fee = client.get("/api/fee") { header("X-Api-Session", operator) }
        assertEquals(HttpStatusCode.BadRequest, fee.status)
        assertTrue(fee.bodyAsText().contains("ORGANIZER_REQUIRED"), fee.bodyAsText())
        // Mit Kopfzeile: die Liste dieses Ausrichters.
        val feeB = client.get("/api/fee") { header("X-Api-Session", operator); header(ORGANIZER_HEADER, orgB.toString()) }
        assertEquals(HttpStatusCode.OK, feeB.status)
        assertTrue(objects.getValue(orgB).any { feeB.bodyAsText().contains(it) })
        // Mailvorlagen gehören dem Ausrichter, die Route verlangt ein Plattform-Recht: ohne Angabe 400, nicht 500.
        val templates = client.get("/api/email/templates?language=DE") { header("X-Api-Session", operator) }
        assertEquals(HttpStatusCode.BadRequest, templates.status, templates.bodyAsText())
        assertTrue(templates.bodyAsText().contains("ORGANIZER_REQUIRED"), templates.bodyAsText())
        val templatesB = client.get("/api/email/templates?language=DE") { header("X-Api-Session", operator); header(ORGANIZER_HEADER, orgB.toString()) }
        assertEquals(HttpStatusCode.OK, templatesB.status)
        assertTrue(objects.getValue(orgB).any { templatesB.bodyAsText().contains(it) }, "Mailvorlage von B")
        // Plattform-Routen brauchen keinen Ausrichter; Betreiber sehen alle Konten.
        assertEquals(HttpStatusCode.OK, client.get("/api/club") { header("X-Api-Session", operator) }.status)
        val users = client.get("/api/user") { header("X-Api-Session", operator) }
        assertEquals(HttpStatusCode.OK, users.status)
        assertTrue(objects.getValue(orgB).any { users.bodyAsText().contains(it) }, "Betreiber sieht Konten von B")
    }

    @Test
    fun `Konten über Kennung zeigen nur, was auch die Liste zeigt`() = testApplicationComprehension {
        client.get("/api/health")
        !seed(FIRST_ORGANIZER, "a")
        !seed(orgB, "b")
        val leaderA = !leader(FIRST_ORGANIZER)
        val operator = !operatorSession()
        val (memberA, _, _) = members.getValue(FIRST_ORGANIZER)
        val (memberB, roleB, eventB) = members.getValue(orgB)

        // Ein Konto nur bei B ist für A nicht da - wie in der Liste.
        assertEquals(HttpStatusCode.OK, client.get("/api/user/$memberA") { header("X-Api-Session", leaderA) }.status)
        assertEquals(HttpStatusCode.NotFound, client.get("/api/user/$memberB") { header("X-Api-Session", leaderA) }.status)
        assertEquals(HttpStatusCode.OK, client.get("/api/user/$memberB") { header("X-Api-Session", operator) }.status)

        // Ein Konto bei A und B: A sieht es, aber nicht seine Rolle und Veranstaltung bei B.
        !Jooq.query { execute("insert into app_user_has_role (app_user, role, event) values (?, ?, ?)", memberA, roleB, eventB) }
        val single = client.get("/api/user/$memberA") { header("X-Api-Session", leaderA) }.bodyAsText()
        val list = client.get("/api/user?limit=500") { header("X-Api-Session", leaderA) }.bodyAsText()
        listOf("Einzelabruf" to single, "Liste" to list).forEach { (what, body) ->
            assertTrue(body.contains(memberA.toString()), "$what: Konto fehlt")
            assertTrue(!body.contains(roleB.toString()) && !body.contains(eventB.toString()), "$what zeigt Zuweisung bei B: $body")
        }
        // Der Betreiber sieht alle Zuweisungen.
        val all = client.get("/api/user/$memberA") { header("X-Api-Session", operator) }.bodyAsText()
        assertTrue(all.contains(roleB.toString()) && all.contains(eventB.toString()), all)
    }

    @Test
    fun `Konto nur an einer unveröffentlichten Veranstaltung sieht sie in der Veranstaltungsliste`() = testApplicationComprehension {
        client.get("/api/health")
        !seed(FIRST_ORGANIZER, "a")
        !seed(orgB, "b")
        val (session, draft) = !Jooq.query {
            val user = UUID.randomUUID()
            val draft = UUID.randomUUID()
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Nur intern', ?, false, now(), now())", draft, orgB)
            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Kasse', 'Intern', 'de', now(), now())",
                user, "$user@example.org",
            )
            execute("insert into app_user_has_role (app_user, role, event) values (?, ?, ?)", user, ADMIN_ROLE, draft)
            val token = user.toString().replace("-", "").take(30)
            execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
            """{"token":"$token"}""" to draft
        }
        val events = client.get("/api/event?limit=200") { header("X-Api-Session", session) }
        assertEquals(HttpStatusCode.OK, events.status)
        assertTrue(events.bodyAsText().contains(draft.toString()), "eigene unveröffentlichte Veranstaltung fehlt: ${events.bodyAsText().take(300)}")
        // Fremde Entwürfe bleiben verborgen.
        val foreignDrafts = !Jooq.query { fetch("select id from event where published = false and id <> ?", draft).map { it.get(0).toString() } }
        assertTrue(foreignDrafts.none { events.bodyAsText().contains(it) }, "fremder Entwurf sichtbar")
    }

    /**
     * Personen gehören der Plattform, ein Ausrichter sieht sie nur über Meldungen zu seinen Veranstaltungen
     * (Design 6.4, ADR-0129). Ein Fall je Route unter `/club/{clubId}/participant`, die Personen liefert.
     */
    @Test
    fun `Personen eines Vereins sieht ein Ausrichter nur über Meldungen zu seinen Veranstaltungen`() = testApplicationComprehension {
        client.get("/api/health")
        !seed(FIRST_ORGANIZER, "a")
        !seed(orgB, "b")
        val leaderA = !leader(FIRST_ORGANIZER)
        val operator = !operatorSession()
        val eventA = members.getValue(FIRST_ORGANIZER).third
        val eventB = members.getValue(orgB).third
        val club = UUID.randomUUID()
        val persons = mutableMapOf<String, UUID>()
        val (rep, kasseA) = !Jooq.query {
            execute("insert into club (id, name, created_at, updated_at) values (?, 'Personenverein', now(), now())", club)
            listOf("beiA", "beiB", "nie").forEach { tag ->
                val id = UUID.randomUUID()
                execute(
                    "insert into participant (id, club, firstname, lastname, year, gender, external, created_at, updated_at) values (?, ?, 'P', ?, 2000, 'F', false, now(), now())",
                    id, club, tag,
                )
                persons[tag] = id
            }
            val np = UUID.randomUUID()
            execute("insert into named_participant (id, name, organizer, created_at, updated_at) values (?, 'Einer', ?, now(), now())", np, FIRST_ORGANIZER)
            listOf(eventA to persons.getValue("beiA"), eventB to persons.getValue("beiB")).forEach { (event, person) ->
                val competition = UUID.randomUUID()
                val eventRegistration = UUID.randomUUID()
                val registration = UUID.randomUUID()
                execute("insert into competition (id, event, created_at, updated_at) values (?, ?, now(), now())", competition, event)
                execute("insert into event_registration (id, event, club, created_at, updated_at) values (?, ?, ?, now(), now())", eventRegistration, event, club)
                execute(
                    "insert into competition_registration (id, event_registration, competition, club, created_at, updated_at) values (?, ?, ?, ?, now(), now())",
                    registration, eventRegistration, competition, club,
                )
                execute(
                    "insert into competition_registration_named_participant (competition_registration, named_participant, participant) values (?, ?, ?)",
                    registration, np, person,
                )
            }
            fun account(club: UUID?, role: UUID, organizer: UUID?): String {
                val user = UUID.randomUUID()
                execute(
                    "insert into app_user (id, email, password, firstname, lastname, language, club, created_at, updated_at) values (?, ?, 'x', 'Konto', 'Person', 'de', ?, now(), now())",
                    user, "$user@example.org", club,
                )
                execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
                execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, role, organizer)
                val token = user.toString().replace("-", "").take(30)
                execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
                return """{"token":"$token"}"""
            }
            account(club, CLUB_REPRESENTATIVE_ROLE, null) to account(null, FINANCE_ROLE, FIRST_ORGANIZER)
        }
        suspend fun body(path: String, session: String): Pair<HttpStatusCode, String> =
            client.get("/api$path") { header("X-Api-Session", session) }.let { it.status to it.bodyAsText() }
        val all = persons.values.map { it.toString() }
        val onlyA = listOf(persons.getValue("beiA").toString())

        // GET /club/{clubId}/participant: Leitung von A nur die Person mit Meldung bei A.
        val (listStatus, listA) = body("/club/$club/participant?limit=100&offset=0", leaderA)
        assertEquals(HttpStatusCode.OK, listStatus, listA)
        assertEquals(onlyA, all.filter { listA.contains(it) }, listA)
        // Betreiber und der eigene Verein sehen den ganzen Bestand.
        listOf("Betreiber" to operator, "Verein" to rep).forEach { (who, session) ->
            val (status, list) = body("/club/$club/participant?limit=100&offset=0", session)
            assertEquals(HttpStatusCode.OK, status, "$who: $list")
            assertEquals(all.sorted(), all.filter { list.contains(it) }.sorted(), who)
        }

        // GET /club/{clubId}/participant/{participantId}: wie die Liste.
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/${persons["beiA"]}", leaderA).first)
        assertEquals(HttpStatusCode.NotFound, body("/club/$club/participant/${persons["beiB"]}", leaderA).first)
        assertEquals(HttpStatusCode.NotFound, body("/club/$club/participant/${persons["nie"]}", leaderA).first)
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/${persons["nie"]}", rep).first)

        // GET …/participant/event und …/participant/search (Melden im Namen des Vereins): nur wer an der
        // Veranstaltung Meldungen schreibt; die Kasse liest den Bestand nicht.
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/event?eventId=$eventA", leaderA).first)
        assertEquals(HttpStatusCode.Forbidden, body("/club/$club/participant/event?eventId=$eventA", kasseA).first)
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/search?eventId=$eventA&search=nie", leaderA).first)
        assertEquals(HttpStatusCode.Forbidden, body("/club/$club/participant/search?eventId=$eventA&search=nie", kasseA).first)

        // GET …/participant/{participantId}/accountLink: Pflege der Person, nur Verein und Betreiber.
        assertEquals(HttpStatusCode.Forbidden, body("/club/$club/participant/${persons["beiA"]}/accountLink", leaderA).first)
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/${persons["beiA"]}/accountLink", rep).first)
        assertEquals(HttpStatusCode.OK, body("/club/$club/participant/${persons["beiA"]}/accountLink", operator).first)
    }

    // ---------------------------------------------------------------------------------------------

    /** Betreiber: Admin-Rolle ohne Kontext (plattformweit). */
    private fun operatorSession() = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Betrieb', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, ADMIN_ROLE)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }

    private fun routeKey(node: String): String? {
        val method = Regex("""\(method:([A-Z]+)\)""").find(node)?.groupValues?.get(1) ?: return null
        if (node.contains("{...}")) return null
        val path = node
            .replace(Regex("""/\([^)]*\)"""), "")
            .removePrefix("/api")
            .trimEnd('/')
            .ifEmpty { "/" }
        return "$method $path"
    }

    /** Leitung eines Ausrichters: Admin-Rolle beim Ausrichter; liefert den Kopf `X-Api-Session`. */
    private fun leader(organizer: UUID) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Leitung', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, ADMIN_ROLE, organizer)
        objects.getValue(organizer) += user.toString()
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }

    /** Je Ausrichter ein Satz Objekte, deren Kennungen in [objects] landen. */
    private fun seed(org: UUID, tag: String) = Jooq.query {
        if (org != FIRST_ORGANIZER) {
            execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Ausrichter $tag', '$tag', now(), now())", org)
        }
        val ids = objects.getOrPut(org) { mutableListOf() }

        fun one(sql: String, vararg args: Any?): UUID {
            val id = UUID.randomUUID()
            execute(sql, id, *args)
            ids += id.toString()
            return id
        }

        one("insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Gebühr $tag', ?, now(), now())", org)
        one("insert into competition_category (id, name, organizer, created_at, updated_at) values (?, 'Kategorie $tag', ?, now(), now())", org)
        one("insert into rating_category (id, name, organizer, created_at, updated_at) values (?, 'Wertung $tag', ?, now(), now())", org)
        one("insert into named_participant (id, name, organizer, created_at, updated_at) values (?, 'Ruderer $tag', ?, now(), now())", org)
        one("insert into pace_reference (id, name, mode, reference_meters, organizer, created_at, updated_at) values (?, '500 m $tag', 'TIME_PER_DISTANCE', 500, ?, now(), now())", org)
        one("insert into participant_requirement (id, name, optional, organizer, created_at, updated_at) values (?, 'Attest $tag', false, ?, now(), now())", org)
        one("insert into work_type (id, name, min_user, organizer, created_at, updated_at) values (?, 'Aufbau $tag', 1, ?, now(), now())", org)
        one("insert into startlist_export_config (id, name, organizer, created_at, updated_at) values (?, 'Startliste $tag', ?, now(), now())", org)
        one("insert into match_result_import_config (id, name, col_team_registration_id, col_team_place, organizer, created_at, updated_at) values (?, 'Import $tag', 'ID', 'Platz', ?, now(), now())", org)
        val setupTemplate = one("insert into competition_setup_template (id, name, organizer, created_at, updated_at) values (?, 'K.-o. $tag', ?, now(), now())", org)
        val competitionTemplate = one("insert into competition_template (id, competition_setup_template, organizer, created_at, updated_at) values (?, ?, ?, now(), now())", setupTemplate, org)
        execute("insert into competition_properties (id, competition_template, identifier, name) values (?, ?, '1', 'Vorlage $tag')", UUID.randomUUID(), competitionTemplate)
        val docTemplate = one("insert into document_template (id, name, organizer) values (?, 'Briefbogen $tag', ?)", org)
        val gapTemplate = one("insert into gap_document_template (id, name, type, organizer) values (?, 'Urkunde $tag', 'CERTIFICATE_OF_PARTICIPATION', ?)", org)
        one("insert into event_document_type (id, name, required, confirmation_required, organizer, created_at, updated_at) values (?, 'Ausschreibung $tag', false, false, ?, now(), now())", org)
        val bank = one("insert into bank_account (id, holder, iban, bic, bank, organizer, created_at, updated_at) values (?, 'Inhaber $tag', 'DE00$tag', 'BIC', 'Bank', ?, now(), now())", org)
        val contact = one("insert into contact_information (id, name, address_zip, address_city, address_street, email, organizer, created_at, updated_at) values (?, 'Büro $tag', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now(), now())", org)
        one(
            "insert into invoice (id, invoice_number, filename, payment_due_by, payee_holder, payee_iban, payee_bic, payee_bank, contact_name, contact_zip, contact_city, contact_street, contact_email, organizer, created_at) " +
                "values (?, 'R-$tag', 'r.pdf', current_date, 'Verein', 'DE00', 'BIC', 'Bank', 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now())",
            org,
        )
        val role = one("insert into role (id, name, static, organizer, created_at, updated_at) values (?, 'Eigene Rolle $tag', false, ?, now(), now())", org)
        val published = one("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta $tag', ?, true, now(), now())", org)
        one("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Entwurf $tag', ?, false, now(), now())", org)

        // Standards und Zuordnungen des Ausrichters (ohne eigene Kennung: über die Zielkennung erkannt)
        execute("insert into payee_bank_account (bank_account, event, organizer, assigned_at) values (?, null, ?, now())", bank, org)
        execute("insert into contact_information_usage (contact_information, event, organizer, assigned_at) values (?, null, ?, now())", contact, org)
        execute("insert into document_template_usage (document_type, template, organizer) values ('INVOICE', ?, ?)", docTemplate, org)
        execute("insert into gap_document_template_usage (type, template, organizer) values ('CERTIFICATE_OF_PARTICIPATION', ?, ?)", gapTemplate, org)
        val subject = "Betreff-${UUID.randomUUID()}"
        execute(
            "insert into email_individual_template (key, language, subject, body, body_is_html, organizer, created_at, updated_at) values ('USER_INVITATION', 'DE', ?, 'Text', false, ?, now(), now())",
            subject, org,
        )
        ids += subject

        // Konto mit Rolle nur an der Veranstaltung des Ausrichters, und eine Einladung des Ausrichters
        val member = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Helfer', ?, 'de', now(), now())",
            member, "$member@example.org", tag,
        )
        execute("insert into app_user_has_role (app_user, role, event) values (?, ?, ?)", member, role, published)
        ids += member.toString()
        members[org] = Triple(member, role, published)
        val invitation = UUID.randomUUID()
        execute(
            "insert into app_user_invitation (id, token, email, firstname, lastname, language, expires_at, created_at) values (?, ?, ?, 'Neu', ?, 'de', now() + interval '1 day', now())",
            invitation, UUID.randomUUID().toString().replace("-", "").take(30), "$invitation@example.org", tag,
        )
        execute("insert into app_user_invitation_has_role (app_user_invitation, role, organizer) values (?, ?, ?)", invitation, role, org)
        ids += invitation.toString()
    }
}
