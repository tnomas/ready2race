package de.lambda9.ready2race.backend.app.participantLink

import de.lambda9.ready2race.backend.database.CLUB_REPRESENTATIVE_ROLE
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Die Einladung zur Verbindung Person–Konto schickt eine Mail an eine Adresse, die der Verein selbst
 * einträgt (ADR-0129). Ohne Takt könnte ein Vereinskonto über „Erneut senden“ beliebig viele Mails an
 * dieselbe Adresse auslösen; wie beim Passwort-Reset begrenzt ein Rate-Limit je Person.
 */
class ParticipantLinkInviteRateLimitTest {

    @Test
    fun `Erneut senden ist je Person begrenzt`() = testApplicationComprehension {
        client.get("/api/health")
        val club = UUID.randomUUID()
        val person = UUID.randomUUID()
        val other = UUID.randomUUID()
        val session = !Jooq.query {
            execute("insert into club (id, name, created_at, updated_at) values (?, 'Einladeverein', now(), now())", club)
            listOf(person, other).forEach {
                execute(
                    "insert into participant (id, club, firstname, lastname, year, gender, external, email, created_at, updated_at) values (?, ?, 'P', 'Q', 2000, 'F', false, ?, now(), now())",
                    it, club, "$it@example.org",
                )
            }
            val user = UUID.randomUUID()
            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, club, created_at, updated_at) values (?, ?, 'x', 'Konto', 'Verein', 'de', ?, now(), now())",
                user, "$user@example.org", club,
            )
            execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
            execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, CLUB_REPRESENTATIVE_ROLE)
            val token = user.toString().replace("-", "").take(30)
            execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
            """{"token":"$token"}"""
        }

        suspend fun invite(participant: UUID): HttpStatusCode =
            client.post("/api/club/$club/participant/$participant/accountLink/invitation") {
                header("X-Api-Session", session)
                contentType(ContentType.Application.Json)
                setBody("""{"callbackUrl":"http://localhost/personLink/","language":"DE"}""")
            }.let {
                if (it.status != HttpStatusCode.NoContent && it.status != HttpStatusCode.TooManyRequests) {
                    error("unerwartet ${it.status}: ${it.bodyAsText()}")
                }
                it.status
            }

        val first = (1..3).map { invite(person) }
        assertEquals(List(3) { HttpStatusCode.NoContent }, first)
        assertEquals(HttpStatusCode.TooManyRequests, invite(person))
        // Eine andere Person desselben Vereins bleibt unberührt.
        assertEquals(HttpStatusCode.NoContent, invite(other))
    }
}
