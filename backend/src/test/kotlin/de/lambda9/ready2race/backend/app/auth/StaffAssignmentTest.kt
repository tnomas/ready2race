package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.database.ADMIN_ROLE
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
}
