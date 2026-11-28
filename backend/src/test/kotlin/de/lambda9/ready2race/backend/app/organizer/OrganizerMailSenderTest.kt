package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.RequestScope
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.appuser.entity.PasswordResetInitRequest
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailBody
import de.lambda9.ready2race.backend.app.email.entity.EmailContent
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.MailSender
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.app.withRequestScope
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unsafeRunSync
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Absender je Ausrichter (B4b, ADR-0126): Mails im Namen einer Veranstaltung oder eines Ausrichters
 * tragen Absendername und Antwortadresse ihres Ausrichters, Konto-Mails der Plattform die der
 * Installation (`null`). Zwei Ausrichter mit verschiedenen Absendern.
 */
class OrganizerMailSenderTest {

    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000b3")

    private fun seed() = Jooq.query {
        execute(
            "update organizer set mail_sender_name = 'Büro A', mail_reply_to = 'a@a.example' where id = ?",
            FIRST_ORGANIZER,
        )
        execute(
            "insert into organizer (id, name, short_name, mail_sender_name, mail_reply_to, created_at, updated_at) values (?, 'B', 'b-absender', 'Büro B', 'b@b.example', now(), now())",
            organizerB,
        )
    }

    /** Absender der zuletzt an [recipient] eingereihten Mail. */
    private fun senderOf(recipient: String) = Jooq.query {
        val r = fetchOne("select sender_name, reply_to from email where recipient = ? order by created_at desc limit 1", recipient)!!
        (r.get(0) as String?) to (r.get(1) as String?)
    }

    private fun <E, A> App<E, A>.inOrganizer(organizer: UUID): App<E, A> = KIO.comprehension {
        val env = !KIO.access<JEnv>()
        unsafeRunSync(env.withRequestScope(RequestScope.forOrganizer(organizer))).fold(
            onError = { cause -> error("im Ausrichter $organizer gescheitert: $cause") },
            onSuccess = { KIO.ok(it) },
        )
    }

    private val content = EmailContent("Betreff", EmailBody.Text("Text"))

    @Test
    fun `die eine Stelle - Ausrichter des Kontexts, ausdrücklicher Ausrichter, Plattform`() = testComprehension {
        !seed()
        !EmailService.enqueue("ctx-a@example.org", content).inOrganizer(FIRST_ORGANIZER)
        !EmailService.enqueue("ctx-b@example.org", content).inOrganizer(organizerB)
        // Hintergrundjob ohne Kontext (Rechnung, Urkunde): der Ausrichter der Veranstaltung ausdrücklich.
        !EmailService.enqueue("job-b@example.org", content, sender = MailSender.Organizer(organizerB))
        !EmailService.enqueue("plattform@example.org", content, sender = MailSender.Platform).inOrganizer(organizerB)

        assertEquals("Büro A" to "a@a.example", !senderOf("ctx-a@example.org"))
        assertEquals("Büro B" to "b@b.example", !senderOf("ctx-b@example.org"))
        assertEquals("Büro B" to "b@b.example", !senderOf("job-b@example.org"))
        assertEquals(null to null, !senderOf("plattform@example.org"))
    }

    @Test
    fun `Ausrichter ohne eigenen Absender - wie die Installation`() = testComprehension {
        !EmailService.enqueue("ohne@example.org", content).inOrganizer(FIRST_ORGANIZER)
        assertEquals(null to null, !senderOf("ohne@example.org"))
    }

    @Test
    fun `Passwort-Mail bleibt beim Absender der Installation, auch im Kontext eines Ausrichters`() = testComprehension {
        !seed()
        !Jooq.query {
            execute(
                "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, 'pw@example.org', 'x', 'P', 'W', 'de', now(), now())",
                UUID.randomUUID(),
            )
        }
        !AppUserService.initPasswordReset(
            PasswordResetInitRequest(email = "pw@example.org", language = EmailLanguage.DE, callbackUrl = "http://localhost/reset/"),
        ).inOrganizer(organizerB)
        assertEquals(null to null, !senderOf("pw@example.org"))
    }

    @Test
    fun `Einladung ins Team eines Ausrichters traegt dessen Absender`() = testApplicationComprehension {
        !seed()
        suspend fun invite(organizer: UUID, email: String) {
            val session = !Jooq.query {
                val user = UUID.randomUUID()
                execute(
                    "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'L', 'K', 'de', now(), now())",
                    user, "$user@example.org",
                )
                execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
                execute("insert into app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, Job.OrganizerManagement.roleId, organizer)
                val token = user.toString().replace("-", "").take(30)
                execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
                """{"token":"$token"}"""
            }
            val response = client.post("/api/organizer/$organizer/staff/invitation") {
                header("X-Api-Session", session)
                contentType(ContentType.Application.Json)
                setBody("""{"email":"$email","firstname":"N","lastname":"E","language":"DE","roles":["${Job.RegistrationOffice.roleId}"],"callbackUrl":"http://localhost/accept/"}""")
            }
            assertEquals(HttpStatusCode.NoContent, response.status, response.bodyAsText())
        }
        invite(FIRST_ORGANIZER, "einl-a@example.org")
        invite(organizerB, "einl-b@example.org")
        assertEquals("Büro A" to "a@a.example", !senderOf("einl-a@example.org"))
        assertEquals("Büro B" to "b@b.example", !senderOf("einl-b@example.org"))
    }
}
