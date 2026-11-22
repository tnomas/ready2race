package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.CLUB_REPRESENTATIVE_ROLE
import de.lambda9.ready2race.backend.database.MATERIAL_PROVIDER_ROLE
import de.lambda9.ready2race.backend.database.SUPERADMIN_ROLE
import de.lambda9.ready2race.backend.database.COMPETITION_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.JUDGE_ROLE
import de.lambda9.ready2race.backend.database.TIMEKEEPER_ROLE
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Team und Einladung mit Kontext (ADR-0115, Design 6.3): Wettkampfleitung beim Ausrichter gibt eine
 * Rolle nur an Veranstaltung A1; das Konto arbeitet dort und nirgends sonst. Plattform-Rollen lassen
 * sich nicht an eine Veranstaltung binden. Eine Einladung an eine bestehende Adresse bestätigt das
 * Konto angemeldet.
 */
class StaffAssignmentTest {

    private val eventA1 = UUID.randomUUID()
    private val eventA2 = UUID.randomUUID()

    private fun account(email: String, role: UUID?, organizer: UUID? = null, event: UUID? = null) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'T', 'K', 'de', now(), now())",
            user, email,
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        if (role != null) {
            execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, role, organizer, event)
        }
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        user to """{"token":"$token"}"""
    }

    @Test
    fun `Rolle nur an einer Veranstaltung`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            listOf(eventA1, eventA2).forEach {
                execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", it, FIRST_ORGANIZER)
            }
        }
        val (_, lead) = !account("leitung@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val (judgeId, judge) = !account("schiri@example.org", null)

        suspend fun post(session: String, path: String, body: String) = client.post("/api$path") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody(body)
        }

        // Plattform-Rolle an einer Veranstaltung: nein.
        val admin = post(lead, "/event/$eventA1/staff", """{"userId":"$judgeId","roleId":"$ADMIN_ROLE"}""")
        assertEquals(HttpStatusCode.Conflict, admin.status, admin.bodyAsText())

        val created = post(lead, "/event/$eventA1/staff", """{"userId":"$judgeId","roleId":"$JUDGE_ROLE"}""")
        assertEquals(HttpStatusCode.Created, created.status, created.bodyAsText())

        suspend fun get(session: String, path: String) = client.get("/api$path") { header("X-Api-Session", session) }

        assertEquals(HttpStatusCode.OK, get(judge, "/event/$eventA1/liveDashboard").status)
        assertEquals(HttpStatusCode.Forbidden, get(judge, "/event/$eventA2/liveDashboard").status)

        val staff = get(lead, "/event/$eventA1/staff")
        assertEquals(HttpStatusCode.OK, staff.status)
        assertTrue(staff.bodyAsText().contains(judgeId.toString()))
        // Seit wann (ADR-0124): jede neue Zuweisung trägt ihren Anlagezeitpunkt.
        assertTrue(Regex("\"createdAt\"\\s*:\\s*\"\\d{4}-").containsMatchIn(staff.bodyAsText()), staff.bodyAsText())

        // Die Nutzer-Auskunft trägt die Zuweisung mit Kontext.
        val login = get(judge, "/login").bodyAsText()
        assertTrue(login.contains("\"eventId\":\"$eventA1\""), login)

        // Der Schiedsrichter selbst vergibt nichts.
        val selfService = post(judge, "/event/$eventA1/staff", """{"userId":"$judgeId","roleId":"$TIMEKEEPER_ROLE"}""")
        assertEquals(HttpStatusCode.Forbidden, selfService.status)

        // Wieder entziehen.
        val assignmentId = created.bodyAsText().trim('"')
        val removed = client.delete("/api/event/$eventA1/staff/$assignmentId") { header("X-Api-Session", lead) }
        assertEquals(HttpStatusCode.NoContent, removed.status, removed.bodyAsText())
        assertEquals(HttpStatusCode.Forbidden, get(judge, "/event/$eventA1/liveDashboard").status)
    }

    @Test
    fun `Einladung an eine bestehende Adresse wird bestaetigt`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", eventA1, FIRST_ORGANIZER)
        }
        val (_, lead) = !account("leitung2@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val (existingId, existing) = !account("vorhanden@example.org", null)

        val invited = client.post("/api/event/$eventA1/staff/invitation") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"email":"vorhanden@example.org","firstname":"V","lastname":"H","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""")
        }
        assertEquals(HttpStatusCode.NoContent, invited.status, invited.bodyAsText())

        val token = !Jooq.query {
            fetchOne("select token from app_user_invitation where app_user = ?", existingId)!!.get(0) as String
        }
        // Annehmen wie ein neues Konto geht nicht ...
        val accept = client.post("/api/user/invitation/accept") {
            contentType(ContentType.Application.Json)
            setBody("""{"token":"$token","password":"einLangesPasswort1!"}""")
        }
        assertEquals(HttpStatusCode.Conflict, accept.status, accept.bodyAsText())
        // ... bestätigen als das Konto schon.
        val confirm = client.post("/api/user/invitation/confirm") {
            header("X-Api-Session", existing)
            contentType(ContentType.Application.Json)
            setBody("""{"token":"$token"}""")
        }
        assertEquals(HttpStatusCode.NoContent, confirm.status, confirm.bodyAsText())
        val event = !Jooq.query {
            fetchOne("select event from app_user_has_role where app_user = ? and role = ?", existingId, JUDGE_ROLE)?.get(0) as UUID?
        }
        assertEquals(eventA1, event)
        // Die Adresse gehört weiter dem Konto.
        assertEquals(1L, !Jooq.query { fetchOne("select count(*) from email_address where email = 'vorhanden@example.org'")!!.get(0) as Long })
    }

    /**
     * Offene Einladungen im Team (Restposten 22.11.): sehen, zurückziehen und erneut senden nur im
     * Kontext der Einladung. Eine Einladung an A1 erscheint nicht bei A2, A2 zieht sie nicht zurück,
     * und eine Einladung ohne Kontext (Verwaltung) erreicht das Team gar nicht.
     */
    @Test
    fun `offene Einladungen im Team sehen, erneut senden und zurueckziehen`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            listOf(eventA1, eventA2).forEach {
                execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", it, FIRST_ORGANIZER)
            }
        }
        val (_, lead) = !account("leitung-einl@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val (_, judgeA1) = !account("schiri-einl@example.org", JUDGE_ROLE, event = eventA1)

        val invited = client.post("/api/event/$eventA1/staff/invitation") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"email":"neu-einl@example.org","firstname":"N","lastname":"E","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""")
        }
        assertEquals(HttpStatusCode.NoContent, invited.status, invited.bodyAsText())
        val invitationId = !Jooq.query {
            fetchOne("select id from app_user_invitation where email = 'neu-einl@example.org'")!!.get(0) as UUID
        }
        // Einladung ohne Kontext, wie die Verwaltung sie anlegt.
        val platformInvitation = !Jooq.query {
            val id = UUID.randomUUID()
            execute(
                "insert into app_user_invitation (id, email, firstname, lastname, language, token, expires_at, created_at) values (?, 'plattform-einl@example.org', 'P', 'E', 'de', 'tok-plattform-einl', now() + interval '1 day', now())",
                id,
            )
            execute("insert into app_user_invitation_has_role (app_user_invitation, role) values (?, ?)", id, JUDGE_ROLE)
            id
        }

        suspend fun get(session: String, path: String) = client.get("/api$path") { header("X-Api-Session", session) }
        suspend fun resend(session: String, path: String) = client.put("/api$path") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody("""{"callbackUrl":"http://localhost/accept/"}""")
        }
        suspend fun delete(session: String, path: String) = client.delete("/api$path") { header("X-Api-Session", session) }

        val listA1 = get(lead, "/event/$eventA1/staff/invitation")
        assertEquals(HttpStatusCode.OK, listA1.status, listA1.bodyAsText())
        assertTrue(listA1.bodyAsText().contains(invitationId.toString()), listA1.bodyAsText())
        assertFalse(listA1.bodyAsText().contains(platformInvitation.toString()))
        assertFalse(get(lead, "/event/$eventA2/staff/invitation").bodyAsText().contains(invitationId.toString()))
        // Ohne STAFF keine Liste.
        assertEquals(HttpStatusCode.Forbidden, get(judgeA1, "/event/$eventA1/staff/invitation").status)

        // Fremder Kontext und Einladung ohne Kontext: nicht über dieses Team.
        assertEquals(HttpStatusCode.NotFound, delete(lead, "/event/$eventA2/staff/invitation/$invitationId").status)
        assertEquals(HttpStatusCode.NotFound, delete(lead, "/event/$eventA1/staff/invitation/$platformInvitation").status)
        assertEquals(HttpStatusCode.NotFound, resend(lead, "/event/$eventA1/staff/invitation/$platformInvitation/resend").status)

        val tokenBefore = !Jooq.query { fetchOne("select token from app_user_invitation where id = ?", invitationId)!!.get(0) as String }
        val resent = resend(lead, "/event/$eventA1/staff/invitation/$invitationId/resend")
        assertEquals(HttpStatusCode.NoContent, resent.status, resent.bodyAsText())
        val tokenAfter = !Jooq.query { fetchOne("select token from app_user_invitation where id = ?", invitationId)!!.get(0) as String }
        assertTrue(tokenBefore != tokenAfter)

        val revoked = delete(lead, "/event/$eventA1/staff/invitation/$invitationId")
        assertEquals(HttpStatusCode.NoContent, revoked.status, revoked.bodyAsText())
        assertFalse(get(lead, "/event/$eventA1/staff/invitation").bodyAsText().contains(invitationId.toString()))
        assertEquals(1L, !Jooq.query { fetchOne("select count(*) from app_user_invitation where id = ?", platformInvitation)!!.get(0) as Long })
    }

    /**
     * Rechteausweitung über das Team (Review B2): Ein Konto mit STAFF nur an A1 vergibt nichts an
     * A2, beim Ausrichter oder plattformweit, keine Plattform- oder systemverwalteten Rollen, nichts
     * an sich selbst, entzieht keine Zuweisung beim Ausrichter und legt keine eigene Rolle an.
     */
    @Test
    fun `Team an einer Veranstaltung weitet keine Rechte aus`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            listOf(eventA1, eventA2).forEach {
                execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", it, FIRST_ORGANIZER)
            }
        }
        val (leadId, lead) = !account("leitung-a1@example.org", COMPETITION_MANAGEMENT_ROLE, event = eventA1)
        val (otherId, _) = !account("anderes@example.org", null)
        val (orgLeadId, _) = !account("leitung-org@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val orgAssignment = !Jooq.query {
            fetchOne("select id from app_user_has_role where app_user = ? and role = ?", orgLeadId, COMPETITION_MANAGEMENT_ROLE)!!.get(0) as UUID
        }

        suspend fun post(path: String, body: String) = client.post("/api$path") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody(body)
        }
        fun refused(status: HttpStatusCode) = !status.isSuccess()

        // Im eigenen Bereich geht es (Gegenprobe).
        val ok = post("/event/$eventA1/staff", """{"userId":"$otherId","roleId":"$JUDGE_ROLE"}""")
        assertEquals(HttpStatusCode.Created, ok.status, ok.bodyAsText())

        // Andere Veranstaltung, Ausrichter: kein STAFF dort.
        assertEquals(HttpStatusCode.Forbidden, post("/event/$eventA2/staff", """{"userId":"$otherId","roleId":"$JUDGE_ROLE"}""").status)
        assertEquals(HttpStatusCode.Forbidden, post("/organizer/$FIRST_ORGANIZER/staff", """{"userId":"$otherId","roleId":"$JUDGE_ROLE"}""").status)
        assertEquals(HttpStatusCode.Forbidden, post("/event/$eventA2/staff/invitation", """{"email":"neu-a2@example.org","firstname":"N","lastname":"N","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""").status)

        // Plattform-, Superadmin- und systemverwaltete Rollen: nicht an einer Veranstaltung.
        listOf(ADMIN_ROLE, SUPERADMIN_ROLE, CLUB_REPRESENTATIVE_ROLE, MATERIAL_PROVIDER_ROLE, USER_ROLE).forEach { role ->
            val r = post("/event/$eventA1/staff", """{"userId":"$otherId","roleId":"$role"}""")
            assertTrue(refused(r.status), "Rolle $role an A1: ${r.status}")
        }
        // Nicht an sich selbst (auch keine weitere Rolle).
        assertTrue(refused(post("/event/$eventA1/staff", """{"userId":"$leadId","roleId":"$TIMEKEEPER_ROLE"}""").status))

        // Eine Zuweisung beim Ausrichter entzieht man nicht über das Team der Veranstaltung.
        val removeOrg = client.delete("/api/event/$eventA1/staff/$orgAssignment") { header("X-Api-Session", lead) }
        assertEquals(HttpStatusCode.NotFound, removeOrg.status, removeOrg.bodyAsText())
        assertEquals(1L, !Jooq.query { fetchOne("select count(*) from app_user_has_role where id = ?", orgAssignment)!!.get(0) as Long })

        // Keine eigene Rolle, kein fremdes Konto, keine Einladung der Plattform.
        assertEquals(HttpStatusCode.Forbidden, post("/role", """{"name":"Mehr","description":null,"privileges":[],"job":"JUDGE"}""").status)
        val putUser = client.put("/api/user/$otherId") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"firstname":"X","lastname":"Y","roles":["$JUDGE_ROLE"]}""")
        }
        assertEquals(HttpStatusCode.Forbidden, putUser.status, putUser.bodyAsText())
        assertEquals(HttpStatusCode.Forbidden, post("/user/invitation", """{"email":"neu-p@example.org","firstname":"N","lastname":"N","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""").status)
    }

    /**
     * `GET /role?event=…` meldet `assignable` mit derselben Regel wie die Vergabe an der Veranstaltung
     * (`checkRules(atEvent)`, Review C2): Rechte, die nur beim Ausrichter wirken, zählen dort nicht zur
     * Teilmengenregel. Sonst bot die Team-Fläche einer Wettkampfleitung nur an A1 ihren eigenen Job
     * nicht an, obwohl der Server die Vergabe annimmt. Ohne Veranstaltung bleibt die strenge Regel.
     */
    @Test
    fun `vergebbare Rollen an einer Veranstaltung wie die Vergabe dort`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", eventA1, FIRST_ORGANIZER)
        }
        val (_, lead) = !account("leitung-rollen@example.org", COMPETITION_MANAGEMENT_ROLE, event = eventA1)
        val (otherId, _) = !account("rollen-ziel@example.org", null)
        val mapper = com.fasterxml.jackson.module.kotlin.jacksonObjectMapper()

        suspend fun assignable(query: String, role: UUID): Boolean? {
            val response = client.get("/api/role?limit=500$query") { header("X-Api-Session", lead) }
            assertEquals(HttpStatusCode.OK, response.status, response.bodyAsText())
            return mapper.readTree(response.bodyAsText())["data"]
                .firstOrNull { it["id"].asText() == role.toString() }
                ?.get("assignable")?.asBoolean()
        }

        assertEquals(true, assignable("&event=$eventA1", COMPETITION_MANAGEMENT_ROLE))
        assertEquals(true, assignable("&event=$eventA1", JUDGE_ROLE))
        // Die Vergabe an A1 nimmt der Server an (Gegenprobe zur Anzeige).
        val created = client.post("/api/event/$eventA1/staff") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"userId":"$otherId","roleId":"$COMPETITION_MANAGEMENT_ROLE"}""")
        }
        assertEquals(HttpStatusCode.Created, created.status, created.bodyAsText())

        // Konten zur Auswahl: im Kontext der Veranstaltung (`?event=`) mit READ USER von dort,
        // ohne Angabe gilt der Ausrichter - dort hat das Konto nichts (Review C2).
        val withEvent = client.get("/api/user?limit=20&event=$eventA1") { header("X-Api-Session", lead) }
        assertEquals(HttpStatusCode.OK, withEvent.status, withEvent.bodyAsText())
        val withoutEvent = client.get("/api/user?limit=20") { header("X-Api-Session", lead) }
        assertEquals(HttpStatusCode.Forbidden, withoutEvent.status)
    }

    /**
     * Eine offene Einladung trägt nur, solange der Einladende das Recht im Kontext der Einladung
     * noch hält (Review B2); ein anderes Konto bestätigt sie nie.
     */
    @Test
    fun `Einladung gilt nur mit dem Recht des Einladenden`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", eventA1, FIRST_ORGANIZER)
        }
        val (leadId, lead) = !account("leitung3@example.org", COMPETITION_MANAGEMENT_ROLE, event = eventA1)
        val (existingId, existing) = !account("eingeladen@example.org", null)
        val (_, stranger) = !account("fremder@example.org", null)

        suspend fun invite(email: String) = client.post("/api/event/$eventA1/staff/invitation") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"email":"$email","firstname":"V","lastname":"H","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""")
        }
        assertEquals(HttpStatusCode.NoContent, invite("eingeladen@example.org").status)
        assertEquals(HttpStatusCode.NoContent, invite("ganz-neu@example.org").status)
        val tokenExisting = !Jooq.query { fetchOne("select token from app_user_invitation where app_user = ?", existingId)!!.get(0) as String }
        val tokenNew = !Jooq.query { fetchOne("select token from app_user_invitation where email = 'ganz-neu@example.org'")!!.get(0) as String }

        suspend fun confirm(session: String, token: String) = client.post("/api/user/invitation/confirm") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody("""{"token":"$token"}""")
        }
        // Ein fremdes Konto bestätigt nicht - und verbraucht die Einladung dabei nicht.
        assertEquals(HttpStatusCode.NotFound, confirm(stranger, tokenExisting).status)

        // Der Einladende verliert sein Recht an A1.
        !Jooq.query { execute("delete from app_user_has_role where app_user = ? and role = ?", leadId, COMPETITION_MANAGEMENT_ROLE) }

        assertEquals(HttpStatusCode.NotFound, confirm(existing, tokenExisting).status)
        val accept = client.post("/api/user/invitation/accept") {
            contentType(ContentType.Application.Json)
            setBody("""{"token":"$tokenNew","password":"einLangesPasswort1!"}""")
        }
        assertEquals(HttpStatusCode.NotFound, accept.status, accept.bodyAsText())
        assertFalse(!Jooq.query { fetchOne("select exists(select 1 from app_user_has_role where role = ? and event = ?)", JUDGE_ROLE, eventA1)!!.get(0) as Boolean })
    }

    /**
     * Einladungen beim Ausrichter (Review Restposten 22.11.): Das Team des Ausrichters sieht, sendet und
     * zieht sie über `/organizer/{id}/staff/invitation` zurück. Ein Team nur an einer Veranstaltung erreicht
     * sie weder über seine Veranstaltung (404) noch über den Ausrichter (403), und die Leitung eines fremden
     * Ausrichters erreicht sie über ihren eigenen Pfad nicht.
     */
    @Test
    fun `Einladungen beim Ausrichter nur im Team des Ausrichters`() = testApplicationComprehension {
        client.get("/api/health")
        val orgB = UUID.randomUUID()
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, false, now(), now())", eventA1, FIRST_ORGANIZER)
            execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Fremder Ausrichter', 'fremd-einl', now(), now())", orgB)
        }
        val (_, lead) = !account("leitung-org-einl@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val (_, eventLead) = !account("leitung-ver-einl@example.org", COMPETITION_MANAGEMENT_ROLE, event = eventA1)
        val (_, leadB) = !account("leitung-b-einl@example.org", COMPETITION_MANAGEMENT_ROLE, organizer = orgB)

        val invited = client.post("/api/organizer/$FIRST_ORGANIZER/staff/invitation") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"email":"neu-org-einl@example.org","firstname":"N","lastname":"E","language":"DE","roles":["$JUDGE_ROLE"],"callbackUrl":"http://localhost/accept/"}""")
        }
        assertEquals(HttpStatusCode.NoContent, invited.status, invited.bodyAsText())
        val invitationId = !Jooq.query {
            fetchOne("select id from app_user_invitation where email = 'neu-org-einl@example.org'")!!.get(0) as UUID
        }

        suspend fun get(session: String, path: String) = client.get("/api$path") { header("X-Api-Session", session) }
        suspend fun resend(session: String, path: String) = client.put("/api$path") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody("""{"callbackUrl":"http://localhost/accept/"}""")
        }
        suspend fun delete(session: String, path: String) = client.delete("/api$path") { header("X-Api-Session", session) }
        val org = "/organizer/$FIRST_ORGANIZER/staff/invitation"

        val list = get(lead, org)
        assertEquals(HttpStatusCode.OK, list.status, list.bodyAsText())
        assertTrue(list.bodyAsText().contains(invitationId.toString()), list.bodyAsText())
        assertFalse(list.bodyAsText().contains("\"token\""), list.bodyAsText())
        // Die Liste der Veranstaltung zeigt die Einladung des Ausrichters nicht.
        assertFalse(get(lead, "/event/$eventA1/staff/invitation").bodyAsText().contains(invitationId.toString()))

        // Team nur an der Veranstaltung: über die Veranstaltung 404, über den Ausrichter 403.
        assertEquals(HttpStatusCode.NotFound, delete(eventLead, "/event/$eventA1/staff/invitation/$invitationId").status)
        assertEquals(HttpStatusCode.NotFound, resend(eventLead, "/event/$eventA1/staff/invitation/$invitationId/resend").status)
        assertEquals(HttpStatusCode.Forbidden, get(eventLead, org).status)
        assertEquals(HttpStatusCode.Forbidden, delete(eventLead, "$org/$invitationId").status)
        // Fremder Ausrichter über seinen eigenen Pfad: nicht erreichbar.
        val foreign = "/organizer/$orgB/staff/invitation"
        assertFalse(get(leadB, foreign).bodyAsText().contains(invitationId.toString()))
        assertEquals(HttpStatusCode.NotFound, delete(leadB, "$foreign/$invitationId").status)
        assertEquals(HttpStatusCode.NotFound, resend(leadB, "$foreign/$invitationId/resend").status)

        val tokenBefore = !Jooq.query { fetchOne("select token from app_user_invitation where id = ?", invitationId)!!.get(0) as String }
        assertEquals(HttpStatusCode.NoContent, resend(lead, "$org/$invitationId/resend").status)
        val tokenAfter = !Jooq.query { fetchOne("select token from app_user_invitation where id = ?", invitationId)!!.get(0) as String }
        assertTrue(tokenBefore != tokenAfter)
        // Rückruf-Adresse außerhalb der Allowlist: abgelehnt, kein neuer Token.
        val evil = client.put("/api$org/$invitationId/resend") {
            header("X-Api-Session", lead)
            contentType(ContentType.Application.Json)
            setBody("""{"callbackUrl":"https://evil.example.com/accept/"}""")
        }
        assertFalse(evil.status == HttpStatusCode.NoContent, evil.bodyAsText())
        assertEquals(tokenAfter, !Jooq.query { fetchOne("select token from app_user_invitation where id = ?", invitationId)!!.get(0) as String })

        assertEquals(HttpStatusCode.NoContent, delete(lead, "$org/$invitationId").status)
        assertEquals(0L, !Jooq.query { fetchOne("select count(*) from app_user_invitation where id = ?", invitationId)!!.get(0) as Long })
    }
}
