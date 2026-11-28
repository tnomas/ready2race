package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.fee.control.FeeRepo
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.io.File
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Lücken aus B4a, geschlossen in B4b (ADR-0126): `/event/registration` grenzt per `X-Organizer` ein, der
 * WebDAV-Export gehört einem Ausrichter, Mailvorlagen verlangen das Recht auf Vorlagen beim Ausrichter.
 */
class OrganizerB4aGapsTest {

    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000b4")
    private val eventA = UUID.randomUUID()
    private val eventB = UUID.randomUUID()

    private fun seed() = Jooq.query {
        execute(
            "insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'B', 'b-luecken', now(), now())",
            organizerB,
        )
        listOf(eventA to FIRST_ORGANIZER, eventB to organizerB).forEach { (id, organizer) ->
            execute(
                "insert into event (id, name, organizer, published, created_at, updated_at) values (?, ?, ?, true, now(), now())",
                id, "Regatta $id", organizer,
            )
            val club = UUID.randomUUID()
            execute("insert into club (id, name, created_at, updated_at) values (?, ?, now(), now())", club, "Verein $id")
            execute(
                "insert into event_registration (id, event, club, created_at, updated_at) values (?, ?, ?, now(), now())",
                UUID.randomUUID(), id, club,
            )
        }
        execute("insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Gebühr A', ?, now(), now())", UUID.randomUUID(), FIRST_ORGANIZER)
        execute("insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Gebühr B', ?, now(), now())", UUID.randomUUID(), organizerB)
    }

    private fun session(role: UUID, organizer: UUID? = null) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'T', 'K', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, role, organizer)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }

    @Test
    fun `event registration grenzt per X-Organizer ein`() = testApplicationComprehension {
        !seed()
        suspend fun events(organizer: UUID?): Set<String> {
            val response = client.get("/api/event/registration?limit=100") {
                if (organizer != null) header("X-Organizer", organizer.toString())
            }
            assertEquals(HttpStatusCode.OK, response.status, response.bodyAsText())
            return jsonMapper.readTree(response.bodyAsText())["data"].map { it["eventId"].asText() }.toSet()
        }
        val onlyB = events(organizerB)
        assertTrue(eventB.toString() in onlyB && eventA.toString() !in onlyB, "nur B: $onlyB")
        val all = events(null)
        assertTrue(eventA.toString() in all && eventB.toString() in all, "ohne Kopfzeile alle: $all")
    }

    @Test
    fun `Mailvorlagen mit dem Recht auf Vorlagen beim Ausrichter, nicht mehr mit ADMINISTRATION`() = testApplicationComprehension {
        val lead = !session(Job.OrganizerManagement.roleId, organizer = FIRST_ORGANIZER)
        val response = client.get("/api/email/templates?language=DE") { header("X-Api-Session", lead) }
        assertEquals(HttpStatusCode.OK, response.status, response.bodyAsText())
    }

    /**
     * Entscheidung vom 28.11. (ADR-0128): Mailvorlagen nur für den Ausrichter - auch Lesen verlangt UPDATE TEMPLATE.
     * Ein Job mit nur READ TEMPLATE (Sprecher) beim Ausrichter bekommt 403 auf jeder Mailvorlagen-Route, liest
     * den Auftritt (`GET /organizer`) aber weiter.
     */
    @Test
    fun `Mailvorlagen - READ TEMPLATE allein reicht nicht, der Auftritt bleibt lesbar`() = testApplicationComprehension {
        val reader = !session(Job.Announcer.roleId, organizer = FIRST_ORGANIZER)
        val get = client.get("/api/email/templates?language=DE") { header("X-Api-Session", reader) }
        assertEquals(HttpStatusCode.Forbidden, get.status, get.bodyAsText())
        val put = client.put("/api/email/templates?key=USER_INVITATION&language=DE") {
            header("X-Api-Session", reader)
            contentType(ContentType.Application.Json)
            setBody("""{"subject":"S","body":"##recipient## ##link##","bodyIsHtml":false}""")
        }
        assertEquals(HttpStatusCode.Forbidden, put.status, put.bodyAsText())
        val delete = client.delete("/api/email/templates?key=USER_INVITATION&language=DE") { header("X-Api-Session", reader) }
        assertEquals(HttpStatusCode.Forbidden, delete.status, delete.bodyAsText())
        val organizer = client.get("/api/organizer") { header("X-Api-Session", reader) }
        assertEquals(HttpStatusCode.OK, organizer.status, organizer.bodyAsText())
    }

    @Test
    fun `WebDAV-Export - keine fremde Veranstaltung, Kataloge nur des Ausrichters`() = testApplicationComprehension {
        !seed()
        val admin = !session(ADMIN_ROLE)
        val body = """{"name":"export","events":[{"eventId":"$eventB","selectedExports":["DB_EVENT"],"selectedCompetitions":[]}],"selectedDatabaseExports":[]}"""
        val foreign = client.post("/api/webDAV/export") {
            header("X-Api-Session", admin)
            header("X-Organizer", FIRST_ORGANIZER.toString())
            contentType(ContentType.Application.Json)
            setBody(body)
        }
        assertEquals(HttpStatusCode.NotFound, foreign.status, "Veranstaltung von B im Export von A")

        val feesA = jsonMapper.readTree(!FeeRepo.allAsJson(FIRST_ORGANIZER))
        val names = feesA["records"].map { it.toString() }
        assertTrue(names.any { "Gebühr A" in it } && names.none { "Gebühr B" in it }, "nur A: $names")
    }

    /** ADR-0128: Die Statusliste zeigt nur Aufträge des Ausrichters der Anfrage, keinen ohne Ausrichter mehr. */
    @Test
    fun `WebDAV-Statusliste - nur Auftraege des Ausrichters der Anfrage`() = testApplicationComprehension {
        !seed()
        val ofA = UUID.randomUUID()
        val ofB = UUID.randomUUID()
        !Jooq.query {
            execute("insert into webdav_export_process (id, name, created_at, organizer) values (?, 'Export A', now(), ?)", ofA, FIRST_ORGANIZER)
            execute("insert into webdav_export_process (id, name, created_at, organizer) values (?, 'Export B', now(), ?)", ofB, organizerB)
        }
        val admin = !session(ADMIN_ROLE)
        suspend fun processes(organizer: UUID): Set<String> {
            val response = client.get("/api/webDAV/export") {
                header("X-Api-Session", admin)
                header("X-Organizer", organizer.toString())
            }
            assertEquals(HttpStatusCode.OK, response.status, response.bodyAsText())
            return jsonMapper.readTree(response.bodyAsText()).map { it["processId"].asText() }.toSet()
        }
        assertEquals(setOf(ofA.toString()), processes(FIRST_ORGANIZER))
        assertEquals(setOf(ofB.toString()), processes(organizerB))
    }

    @Test
    fun `Migration gibt Rollen mit ADMINISTRATION das Recht auf Vorlagen - wiederholbar`() = testComprehension {
        val role = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into role (id, name, static, organizer, created_at, updated_at) values (?, 'Konfiguration', false, ?, now(), now())",
                role, FIRST_ORGANIZER,
            )
            execute(
                "insert into role_has_privilege (role, privilege) select ?, id from privilege where resource = 'ADMINISTRATION' and scope = 'GLOBAL' and action in ('READ', 'UPDATE')",
                role,
            )
            execute(File("src/main/resources/db/migration/V202611281200__webdav_export_ausrichter_mailvorlagen_recht.sql").readText())
        }
        val granted = !Jooq.query {
            fetch(
                "select p.action from role_has_privilege rhp join privilege p on p.id = rhp.privilege where rhp.role = ? and p.resource = 'TEMPLATE'",
                role,
            ).map { it.get(0) as String }.toSet()
        }
        assertEquals(setOf("READ", "UPDATE"), granted)
    }
}
