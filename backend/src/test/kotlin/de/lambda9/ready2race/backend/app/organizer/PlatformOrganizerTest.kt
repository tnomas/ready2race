package de.lambda9.ready2race.backend.app.organizer

import com.fasterxml.jackson.databind.JsonNode
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerService
import de.lambda9.ready2race.backend.app.organizer.boundary.PlatformOrganizerService
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerError
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerRequest
import de.lambda9.ready2race.backend.app.organizer.entity.UpdatePlatformOrganizerRequest
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.ORGANIZER_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.ConcurrentTx
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testCommittingComprehension
import de.lambda9.tailwind.core.extensions.exit.fold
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
 * Bereich „Plattform“ (C3, ADR-0127): Betreiber legen Ausrichter an und pflegen Name und Kurzadresse;
 * eine Leitung eines Ausrichters erreicht nichts davon. Ein neuer Ausrichter erscheint in keiner fremden
 * Liste.
 */
class PlatformOrganizerTest {

    @Test
    fun `Betreiber legt einen Ausrichter mit bestehendem Konto als Leitung an`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        val (leadSession, leadId) = !account(USER_ROLE)

        val response = request(
            HttpMethod.Post, "/platform/organizer", operator,
            """{"name":"Kieler Ruderclub","shortName":"krc","leadUserId":"$leadId"}""",
        )
        assertEquals(HttpStatusCode.Created, response.status)
        val id = UUID.fromString(createdId(response))

        val list = json(request(HttpMethod.Get, "/platform/organizer", operator))
        val entry = list.first { it["id"].asText() == id.toString() }
        assertEquals("krc", entry["shortName"].asText())
        assertEquals(0, entry["eventCount"].asInt())
        assertEquals(leadId.toString(), entry["leads"][0]["userId"].asText())

        // Die neue Leitung arbeitet bei ihrem Ausrichter (Kontext aus der einzigen Bindung).
        val own = json(request(HttpMethod.Get, "/organizer", leadSession))
        assertEquals(id.toString(), own["id"].asText())
    }

    @Test
    fun `Leitung eines Ausrichters erreicht den Bereich Plattform nicht`() = testApplicationComprehension {
        val lead = !session(ORGANIZER_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        assertEquals(HttpStatusCode.Forbidden, request(HttpMethod.Get, "/platform/organizer", lead).status)
        assertEquals(
            HttpStatusCode.Forbidden,
            request(HttpMethod.Post, "/platform/organizer", lead, """{"name":"X","shortName":"x"}""").status,
        )
        assertEquals(
            HttpStatusCode.Forbidden,
            request(HttpMethod.Put, "/platform/organizer/$FIRST_ORGANIZER", lead, """{"name":"X","shortName":"x"}""").status,
            "auch nicht mit dem eigenen Ausrichter im Pfad",
        )
    }

    @Test
    fun `Einladung der ersten Leitung und belegte Kurzadresse`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        val invite = """{"email":"neu@example.org","firstname":"Neu","lastname":"Leitung","language":"DE","callbackUrl":"http://localhost/invitation/"}"""
        val response = request(
            HttpMethod.Post, "/platform/organizer", operator,
            """{"name":"Flensburger RC","shortName":"frc","leadInvitation":$invite}""",
        )
        assertEquals(HttpStatusCode.Created, response.status)
        val id = createdId(response)
        val entry = json(request(HttpMethod.Get, "/platform/organizer", operator)).first { it["id"].asText() == id }
        assertEquals(1, entry["pendingLeadInvitations"].asInt())
        assertEquals(0, entry["leads"].size())

        val taken = request(HttpMethod.Post, "/platform/organizer", operator, """{"name":"Doppelt","shortName":"frc"}""")
        assertEquals(HttpStatusCode.Conflict, taken.status)
        assertEquals("ORGANIZER_SHORT_NAME_TAKEN", json(taken)["errorCode"].asText())

        val both = request(
            HttpMethod.Post, "/platform/organizer", operator,
            """{"name":"Beides","shortName":"beides","leadUserId":"${UUID.randomUUID()}","leadInvitation":$invite}""",
        )
        assertEquals(HttpStatusCode.UnprocessableEntity, both.status, "Konto oder Einladung, nicht beides")
    }

    @Test
    fun `scheitert die Leitung, gibt es auch den Ausrichter nicht`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        val response = request(
            HttpMethod.Post, "/platform/organizer", operator,
            """{"name":"Ohne Konto","shortName":"ohne-konto","leadUserId":"${UUID.randomUUID()}"}""",
        )
        assertEquals(HttpStatusCode.NotFound, response.status)
        val list = json(request(HttpMethod.Get, "/platform/organizer", operator))
        assertTrue(list.none { it["shortName"].asText() == "ohne-konto" })
    }

    @Test
    fun `neuer Ausrichter steht in keiner fremden und keiner öffentlichen Liste`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        val leadA = !session(ORGANIZER_MANAGEMENT_ROLE, organizer = FIRST_ORGANIZER)
        val id = createdId(request(HttpMethod.Post, "/platform/organizer", operator, """{"name":"Still","shortName":"still"}"""))

        val public = client.get("/api/organizer/public").bodyAsText()
        assertTrue(id !in public, "ohne veröffentlichte Veranstaltung nicht öffentlich")
        val login = request(HttpMethod.Get, "/login", leadA).bodyAsText()
        assertTrue(id !in login, "nicht unter den erreichbaren Ausrichtern der Leitung A")
        assertTrue(id in request(HttpMethod.Get, "/login", operator).bodyAsText(), "Betreiber erreichen jeden Ausrichter")
    }

    @Test
    fun `Start als Kopie eines bestehenden Ausrichters`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        !Jooq.query {
            execute("insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Meldegeld C3', ?, now(), now())", UUID.randomUUID(), FIRST_ORGANIZER)
        }
        val unknown = request(
            HttpMethod.Post, "/platform/organizer", operator,
            """{"name":"Kopie","shortName":"kopie-x","copyFrom":"${UUID.randomUUID()}"}""",
        )
        assertEquals(HttpStatusCode.NotFound, unknown.status)

        val id = createdId(
            request(
                HttpMethod.Post, "/platform/organizer", operator,
                """{"name":"Kopie","shortName":"kopie","copyFrom":"$FIRST_ORGANIZER"}""",
            )
        )
        val fees = !Jooq.query {
            fetch("select name from fee where organizer = ?", UUID.fromString(id)).map { it.get(0, String::class.java) }
        }
        assertTrue("Meldegeld C3" in fees)
    }

    @Test
    fun `Betreiber ändert Name und Kurzadresse`() = testApplicationComprehension {
        val operator = !session(ADMIN_ROLE)
        val id = createdId(request(HttpMethod.Post, "/platform/organizer", operator, """{"name":"Alt","shortName":"alt"}"""))
        assertEquals(
            HttpStatusCode.NoContent,
            request(HttpMethod.Put, "/platform/organizer/$id", operator, """{"name":"Neu","shortName":"neu"}""").status,
        )
        assertEquals(
            HttpStatusCode.Conflict,
            request(HttpMethod.Put, "/platform/organizer/$id", operator, """{"name":"Neu","shortName":"ausrichter"}""").status,
            "Kurzadresse des ersten Ausrichters",
        )
        val entry = json(request(HttpMethod.Get, "/platform/organizer", operator)).first { it["id"].asText() == id }
        assertEquals("Neu", entry["name"].asText())
        assertEquals("neu", entry["shortName"].asText())
    }

    /** B4b-Review: Zwei gleichzeitige Speichervorgänge mit derselben Kurzadresse - der zweite bekommt 409, keinen Defekt. */
    @Test
    fun `gleichzeitige Kurzadresse endet in Konflikt statt Defekt`() = testCommittingComprehension {
        val second = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Zweiter', 'zweiter-wettlauf', now(), now())",
                second,
            )
        }
        val wanted = "wettlauf-${second.toString().take(8)}"
        val (_, b) = ConcurrentTx.runHoldingFirst(
            env,
            first = OrganizerService.update(
                FIRST_ORGANIZER,
                OrganizerRequest(name = "Ausrichter", shortName = wanted, mailSenderName = null, mailReplyTo = null),
                SYSTEM_USER,
            ),
            second = PlatformOrganizerService.update(second, UpdatePlatformOrganizerRequest("Zweiter", wanted), SYSTEM_USER),
        )
        b.fold(
            onSuccess = { fail("Die zweite gleichzeitige Kurzadresse hätte abgewiesen werden müssen") },
            onError = { assertEquals(OrganizerError.ShortNameTaken, it) },
            onDefect = { fail("Die zweite Speicherung starb: $it") },
        )
        // Aufräumen: Die Datenbank ist nach einem Commit-Test schmutzig, der erste Ausrichter soll für
        // folgende Klassen seine Kurzadresse behalten.
        !Jooq.query {
            execute("update organizer set short_name = 'ausrichter' where id = ?", FIRST_ORGANIZER)
            execute("delete from organizer where id = ?", second)
        }
    }

    private suspend fun createdId(response: HttpResponse): String = response.bodyAsText().trim('"')

    private suspend fun json(response: HttpResponse): JsonNode = jsonMapper.readTree(response.bodyAsText())

    private fun session(role: UUID, organizer: UUID? = null) = Jooq.query { createAccount(role, organizer).first }

    private fun account(role: UUID) = Jooq.query { createAccount(role, null) }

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
