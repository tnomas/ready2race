package de.lambda9.ready2race.backend.app.appuser

import com.fasterxml.jackson.databind.JsonNode
import de.lambda9.ready2race.backend.app.appuser.boundary.PlatformAssignmentService
import de.lambda9.ready2race.backend.app.appuser.entity.DemoteAssignmentRequest
import de.lambda9.ready2race.backend.app.auth.boundary.PlatformOperators
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.ORGANIZER_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.SUPERADMIN_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_WITH_PRIVILEGES
import de.lambda9.ready2race.testing.ConcurrentTx
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testCommittingComprehension
import de.lambda9.tailwind.core.extensions.exit.fold
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import org.jooq.DSLContext
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * Plattformweite Zuweisungen sichtbar machen und herabstufen, Sperre gegen den letzten Betreiber, Konto-Dialog
 * bei mehreren Ausrichtern (C3, ADR-0127).
 */
class PlatformAssignmentTest {

    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000c3")

    @Test
    fun `Betreiber sieht plattformweite Zuweisungen ohne Systemkonto und Basisrolle`() = testApplicationComprehension {
        val (operator, _) = !account(ADMIN_ROLE)
        val (_, other) = !account(ADMIN_ROLE)
        val (_, legacy) = !account(Job.CompetitionManagement.roleId)

        val rows = json(request(HttpMethod.Get, "/platform/assignment", operator))
        val otherRow = rows.first { it["userId"].asText() == other.toString() }
        assertTrue(otherRow["operatorRole"].asBoolean(), "Admin ist eine Betreiber-Rolle")
        val legacyRow = rows.first { it["userId"].asText() == legacy.toString() }
        assertTrue(!legacyRow["operatorRole"].asBoolean())
        assertTrue(rows.none { it["userId"].asText() == SYSTEM_USER.toString() }, "kein Systemkonto")
        assertTrue(rows.none { it["roleId"].asText() == USER_ROLE.toString() }, "keine Basisrolle")
    }

    @Test
    fun `Herabstufen macht aus dem Betreiber die Leitung des Ausrichters`() = testApplicationComprehension {
        val (operator, _) = !account(ADMIN_ROLE)
        val (otherSession, other) = !account(ADMIN_ROLE)
        val assignment = !assignmentOf(other, ADMIN_ROLE)

        assertEquals(
            HttpStatusCode.NoContent,
            request(HttpMethod.Post, "/platform/assignment/$assignment/demote", operator, """{"organizerId":"$FIRST_ORGANIZER"}""").status,
        )
        val roles = !Jooq.query {
            fetch("select role, organizer from app_user_has_role where app_user = ? and role <> ?", other, USER_ROLE)
                .map { it.get(0, UUID::class.java) to it.get(1, UUID::class.java) }
        }
        assertEquals(listOf(ORGANIZER_MANAGEMENT_ROLE to FIRST_ORGANIZER), roles)
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/platform/organizer", otherSession).status, "keine Plattform-Rechte mehr")
        assertEquals(HttpStatusCode.OK, request(HttpMethod.Get, "/organizer", otherSession).status, "aber Leitung beim Ausrichter")
    }

    @Test
    fun `eine Rolle ohne Plattform-Recht bleibt beim Herabstufen dieselbe`() = testApplicationComprehension {
        val (operator, _) = !account(ADMIN_ROLE)
        val (_, legacy) = !account(Job.CompetitionManagement.roleId)
        val assignment = !assignmentOf(legacy, Job.CompetitionManagement.roleId)
        assertEquals(
            HttpStatusCode.NoContent,
            request(HttpMethod.Post, "/platform/assignment/$assignment/demote", operator, """{"organizerId":"$FIRST_ORGANIZER"}""").status,
        )
        val organizer = !Jooq.query {
            fetchValue("select organizer from app_user_has_role where app_user = ? and role = ?", legacy, Job.CompetitionManagement.roleId) as UUID?
        }
        assertEquals(FIRST_ORGANIZER, organizer)
    }

    /**
     * Herabstufen weitet nie aus: Eine eigene Plattform-Rolle, die nur Vereine pflegt, würde als „Betreiber-Rolle“
     * sonst zur Leitung des Ausrichters - mit jedem Recht beim Ausrichter, das sie vorher nicht hatte.
     */
    @Test
    fun `eine Plattform-Rolle ohne die Rechte der Leitung wird nicht zur Leitung`() = testApplicationComprehension {
        val (operator, _) = !account(ADMIN_ROLE)
        val clubRole = !Jooq.query { createRole("Vereinspflege C3R", listOf("READ" to "CLUB", "UPDATE" to "CLUB")) }
        val (_, target) = !account(clubRole)
        val assignment = !assignmentOf(target, clubRole)

        val response = request(HttpMethod.Post, "/platform/assignment/$assignment/demote", operator, """{"organizerId":"$FIRST_ORGANIZER"}""")
        assertEquals(HttpStatusCode.Conflict, response.status)
        assertEquals("DEMOTE_WOULD_WIDEN", json(response)["errorCode"].asText())
        val roles = !Jooq.query {
            fetch("select role, organizer from app_user_has_role where app_user = ? and role <> ?", target, USER_ROLE)
                .map { it.get(0, UUID::class.java) to it.get(1, UUID::class.java) }
        }
        assertEquals(listOf(clubRole to null), roles, "Zuweisung unverändert, keine Leitung")
    }

    @Test
    fun `nicht sich selbst, nicht ohne Plattform-Recht, nicht an einen unbekannten Ausrichter`() = testApplicationComprehension {
        val (operator, self) = !account(ADMIN_ROLE)
        val own = !assignmentOf(self, ADMIN_ROLE)
        assertEquals(
            HttpStatusCode.Forbidden,
            request(HttpMethod.Post, "/platform/assignment/$own/demote", operator, """{"organizerId":"$FIRST_ORGANIZER"}""").status,
            "Niemand ändert die eigenen Zuweisungen",
        )
        val (_, other) = !account(ADMIN_ROLE)
        val theirs = !assignmentOf(other, ADMIN_ROLE)
        assertEquals(
            HttpStatusCode.NotFound,
            request(HttpMethod.Post, "/platform/assignment/$theirs/demote", operator, """{"organizerId":"${UUID.randomUUID()}"}""").status,
        )
        val (lead, _) = !account(ORGANIZER_MANAGEMENT_ROLE, FIRST_ORGANIZER)
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/platform/assignment", lead).status)
        assertEquals(
            HttpStatusCode.Forbidden,
            request(HttpMethod.Post, "/platform/assignment/$theirs/demote", lead, """{"organizerId":"$FIRST_ORGANIZER"}""").status,
        )
    }

    @Test
    fun `der letzte Betreiber bleibt`() = testApplicationComprehension {
        // Neben dem Systemkonto gibt es genau einen persönlichen Betreiber.
        !Jooq.query {
            execute(
                "delete from app_user_has_role where organizer is null and event is null and app_user <> ? and role in (?, '00000000-0000-0000-0000-000000000003')",
                SYSTEM_USER, ADMIN_ROLE,
            )
        }
        val (_, only) = !account(ADMIN_ROLE)
        val assignment = !assignmentOf(only, ADMIN_ROLE)
        val system = !systemSession()

        val demote = request(HttpMethod.Post, "/platform/assignment/$assignment/demote", system, """{"organizerId":"$FIRST_ORGANIZER"}""")
        assertEquals(HttpStatusCode.Conflict, demote.status)
        assertEquals("LAST_OPERATOR", json(demote)["errorCode"].asText())

        val dialog = request(HttpMethod.Put, "/user/$only", system, """{"firstname":"Test","lastname":"Konto","roles":[]}""")
        assertEquals(HttpStatusCode.Conflict, dialog.status, "auch nicht über den Konto-Dialog")
        assertEquals(ADMIN_ROLE, !Jooq.query {
            fetchValue("select role from app_user_has_role where id = ?", assignment) as UUID?
        }, "Zuweisung zurückgerollt")
    }

    /**
     * Zwei Betreiber werden gleichzeitig herabgestuft (etwa vom Systemkonto in zwei Fenstern): Jede Transaktion
     * sieht für sich den jeweils anderen noch, ohne Sperre committen beide - und die Plattform hat keinen
     * Betreiber mehr. Mit Sperre wartet die zweite auf die erste und scheitert an `LAST_OPERATOR`.
     */
    @Test
    fun `zwei gleichzeitige Herabstufungen lassen den letzten Betreiber stehen`() = testCommittingComprehension {
        !Jooq.query {
            execute(
                "delete from app_user_has_role where organizer is null and event is null and app_user <> ? and role in (?, ?)",
                SYSTEM_USER, ADMIN_ROLE, SUPERADMIN_ROLE,
            )
        }
        val (_, a) = !account(ADMIN_ROLE)
        val (_, b) = !account(ADMIN_ROLE)
        val assignmentA = !assignmentOf(a, ADMIN_ROLE)
        val assignmentB = !assignmentOf(b, ADMIN_ROLE)
        val system = !Jooq.query {
            selectFrom(APP_USER_WITH_PRIVILEGES).where(APP_USER_WITH_PRIVILEGES.ID.eq(SYSTEM_USER)).fetchOne()!!
        }

        val (_, second) = ConcurrentTx.runHoldingFirst(
            env,
            first = PlatformAssignmentService.demote(assignmentA, DemoteAssignmentRequest(FIRST_ORGANIZER), system),
            second = PlatformAssignmentService.demote(assignmentB, DemoteAssignmentRequest(FIRST_ORGANIZER), system),
        )
        second.fold(
            onSuccess = { fail("Die zweite gleichzeitige Herabstufung hätte den letzten Betreiber entfernt") },
            onError = { assertEquals(PlatformOperators.LastOperator, it) },
            onDefect = { fail("Die zweite Herabstufung starb: $it") },
        )
        assertEquals(setOf(b), !PlatformOperators.operators().orDie())
    }

    @Test
    fun `Konto-Dialog hebt bei zwei Ausrichtern ohne Auswahl keine Rolle auf die Plattform`() = testApplicationComprehension {
        !Jooq.query {
            execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Zweiter', 'zweiter-c3', now(), now())", organizerB)
        }
        val (operator, _) = !account(ADMIN_ROLE)
        val (_, target) = !account(USER_ROLE)
        val body = """{"firstname":"Test","lastname":"Konto","roles":["${Job.CompetitionManagement.roleId}"]}"""

        val without = request(HttpMethod.Put, "/user/$target", operator, body)
        assertEquals(HttpStatusCode.BadRequest, without.status)
        assertEquals("ORGANIZER_REQUIRED", json(without)["errorCode"].asText())
        assertEquals(0, !Jooq.query {
            fetchCount(org.jooq.impl.DSL.table("app_user_has_role"), org.jooq.impl.DSL.field("app_user").eq(target).and(org.jooq.impl.DSL.field("role").eq(Job.CompetitionManagement.roleId)))
        })

        val withHeader = client.request("/api/user/$target") {
            method = HttpMethod.Put
            header("X-Api-Session", operator)
            header("X-Organizer", organizerB.toString())
            contentType(ContentType.Application.Json)
            setBody(body)
        }
        assertEquals(HttpStatusCode.NoContent, withHeader.status)
        assertEquals(organizerB, !Jooq.query {
            fetchValue("select organizer from app_user_has_role where app_user = ? and role = ?", target, Job.CompetitionManagement.roleId) as UUID?
        }, "beim gewählten Ausrichter")
    }

    private suspend fun json(response: HttpResponse): JsonNode = jsonMapper.readTree(response.bodyAsText())

    private fun assignmentOf(user: UUID, role: UUID) = Jooq.query {
        fetchValue("select id from app_user_has_role where app_user = ? and role = ?", user, role) as UUID
    }

    private fun account(role: UUID, organizer: UUID? = null) = Jooq.query { createAccount(role, organizer) }

    /** Eigene Rolle als Kopie des Admin-Jobs mit nur den vollen Privilegien [privileges] (Aktion, Ressource). */
    private fun DSLContext.createRole(name: String, privileges: List<Pair<String, String>>): UUID {
        val role = UUID.randomUUID()
        execute(
            "insert into role (id, name, static, job, level, organizer, created_at, updated_at) values (?, ?, false, 'ADMIN', 'GLOBAL', ?, now(), now())",
            role, name, FIRST_ORGANIZER,
        )
        for ((action, resource) in privileges) {
            execute(
                "insert into role_has_privilege (role, privilege) select ?, id from privilege where action = ? and resource = ? and scope = 'GLOBAL'",
                role, action, resource,
            )
        }
        return role
    }

    private fun systemSession() = Jooq.query {
        val token = "system" + UUID.randomUUID().toString().replace("-", "").take(24)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, SYSTEM_USER)
        """{"token":"$token"}"""
    }

    private fun DSLContext.createAccount(role: UUID, organizer: UUID?): Pair<String, UUID> {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Test', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        if (role != USER_ROLE) {
            execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, role, organizer)
        }
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        return """{"token":"$token"}""" to user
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
