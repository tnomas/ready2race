package de.lambda9.ready2race.backend.app.appuser

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.REGISTRATION_OFFICE_ROLE
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Review A4, B1: Das Dashboard liest `GET /user/{id}/workshift` und `/user/{id}/task` ohne
 * Veranstaltung. Ein Konto mit Rolle nur an einer Veranstaltung bekam 403 für die eigenen Daten.
 * Eigene Daten lesen alle Angemeldeten; fremde bleiben zu.
 */
class OwnShiftsAndTasksTest {

    private val event = UUID.randomUUID()

    @Test
    fun `eigene Schichten und Aufgaben lesbar, fremde nicht`() = testApplicationComprehension {
        client.get("/api/health")
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, true, now(), now())", event, FIRST_ORGANIZER)
        }
        val (self, session) = !session(event = event)
        val (other, _) = !session(event = event)
        val (_, organizerSession) = !session(organizer = FIRST_ORGANIZER)

        for (part in listOf("workshift", "task")) {
            assertEquals(HttpStatusCode.OK, get("/user/$self/$part", session).status, "eigene $part, Rolle nur an der Veranstaltung")
            assertEquals(HttpStatusCode.Forbidden, get("/user/$other/$part", session).status, "fremde $part")
            // Review der Korrekturrunde: Mit `?event=` gilt READ EVENT der Veranstaltung. Die Liste
            // umfasst aber Schichten und Aufgaben ALLER Veranstaltungen des fremden Kontos - eine
            // Rolle an einer Veranstaltung trägt das nicht.
            assertEquals(HttpStatusCode.Forbidden, get("/user/$other/$part?event=$event", session).status, "fremde $part mit ?event=")
            assertEquals(HttpStatusCode.OK, get("/user/$self/$part?event=$event", session).status, "eigene $part mit ?event=")
            // Meldestelle beim Ausrichter: READ EVENT GLOBAL - liest wie bisher auch fremde.
            assertEquals(HttpStatusCode.OK, get("/user/$other/$part", organizerSession).status, "fremde $part mit READ EVENT")
        }
    }

    private suspend fun TestApplicationComprehensionScope<*>.get(path: String, session: String): HttpResponse =
        client.get("/api$path") { header("X-Api-Session", session) }

    /** Konto mit der Meldestelle im gegebenen Kontext; liefert Kennung und Kopf `X-Api-Session`. */
    private fun session(organizer: UUID? = null, event: UUID? = null) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Job', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, REGISTRATION_OFFICE_ROLE, organizer, event)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        user to """{"token":"$token"}"""
    }
}
