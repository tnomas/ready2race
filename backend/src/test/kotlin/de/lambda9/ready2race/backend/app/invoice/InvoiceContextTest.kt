package de.lambda9.ready2race.backend.app.invoice

import de.lambda9.ready2race.backend.app.auth.boundary.ContextParams
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.database.FINANCE_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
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
import kotlin.test.assertTrue

/**
 * Eine Rechnung zu einer Meldung gehört deren Veranstaltung (Review B3a). Vorher kannte die
 * Kontextprüfung nur den Ausrichter der Rechnung: Eine Kasse nur an Veranstaltung A1 markierte mit
 * `?event=A1` die Rechnung einer anderen Veranstaltung A2 desselben Ausrichters als bezahlt.
 */
class InvoiceContextTest {

    private val eventA1 = UUID.randomUUID()
    private val eventA2 = UUID.randomUUID()
    private val invoiceA2 = UUID.randomUUID()
    private val invoiceWithoutRegistration = UUID.randomUUID()

    @Test
    fun `Rechnung einer Meldung gehoert ihrer Veranstaltung`() = testApplicationComprehension {
        client.get("/api/health")
        !seed()

        val owners = !RequestContextResolver.ownersOf(listOf("invoiceId" to invoiceA2.toString()), "/api/invoice/x")
        assertEquals(listOf<ContextParams.Owner>(ContextParams.Owner.OfEvent(eventA2)), owners)
        val loose = !RequestContextResolver.ownersOf(listOf("invoiceId" to invoiceWithoutRegistration.toString()), "/api/invoice/x")
        assertEquals(listOf<ContextParams.Owner>(ContextParams.Owner.OfOrganizer(FIRST_ORGANIZER)), loose)

        // Kasse nur an A1: weder mit noch ohne ?event=A1 an die Rechnung von A2.
        val financeA1 = !session(event = eventA1)
        val viaOwnEvent = put("/invoice/$invoiceA2?event=$eventA1", financeA1)
        assertTrue(viaOwnEvent.status == HttpStatusCode.NotFound || viaOwnEvent.status == HttpStatusCode.Forbidden, "über ?event=A1: ${viaOwnEvent.status}")
        assertEquals(HttpStatusCode.Forbidden, put("/invoice/$invoiceA2", financeA1).status, "ohne Query")
        assertTrue(!Jooq.query { fetchOne("select paid_at from invoice where id = ?", invoiceA2)!!.get(0) == null }, "Rechnung von A2 bleibt offen")

        // Gegenprobe: Kasse an A2 und Kasse beim Ausrichter dürfen es.
        assertEquals(HttpStatusCode.NoContent, put("/invoice/$invoiceA2", !session(event = eventA2)).status, "Kasse an A2")
        assertEquals(HttpStatusCode.NoContent, put("/invoice/$invoiceA2", !session(organizer = FIRST_ORGANIZER)).status, "Kasse beim Ausrichter")
    }

    /**
     * Die Liste `GET /invoice` folgt dem geprüften Kontext: Mit `?event=A1` las eine Kasse nur an A1
     * sonst alle Rechnungen des Ausrichters samt Empfängern und Beträgen (Befund E-1, 21.12.2026).
     */
    @Test
    fun `Rechnungsliste an einer Veranstaltung zeigt nur deren Rechnungen`() = testApplicationComprehension {
        client.get("/api/health")
        !seed()

        suspend fun list(query: String, session: String) =
            client.get("/api/invoice?limit=100&offset=0$query") { header("X-Api-Session", session) }

        val financeA1 = !session(event = eventA1)
        val atA1 = list("&event=$eventA1", financeA1)
        assertEquals(HttpStatusCode.OK, atA1.status)
        assertTrue(!atA1.bodyAsText().contains(invoiceA2.toString()), "Kasse an A1 sieht die Rechnung von A2 nicht")
        assertTrue(atA1.bodyAsText().contains("\"total\":0"), "A1 hat keine Rechnung: ${atA1.bodyAsText()}")
        assertEquals(HttpStatusCode.Forbidden, list("", financeA1).status, "ohne Query")
        assertEquals(HttpStatusCode.Forbidden, list("&event=$eventA2", financeA1).status, "fremde Veranstaltung")

        val atA2 = list("&event=$eventA2", !session(event = eventA2))
        assertTrue(atA2.bodyAsText().contains(invoiceA2.toString()), "Kasse an A2 sieht ihre Rechnung")
        assertTrue(!atA2.bodyAsText().contains(invoiceWithoutRegistration.toString()), "aber keine ohne Veranstaltung")

        // Beim Ausrichter: ohne Query alle, mit ?event= nur die der Veranstaltung.
        val organizer = !session(organizer = FIRST_ORGANIZER)
        val all = list("", organizer).bodyAsText()
        assertTrue(all.contains(invoiceA2.toString()), "Ausrichter sieht die Rechnungen aller Veranstaltungen")
        assertTrue(!list("&event=$eventA1", organizer).bodyAsText().contains(invoiceA2.toString()), "Ausrichter mit ?event=A1")
    }

    /**
     * Die Sicht der Rechnungsliste sortiert nach der Zahl am Ende der Rechnungsnummer. Eine lange
     * Ziffernfolge (ein Datum als Rechnungskreis) sprengte `int`: jede Liste des Ausrichters 500.
     * Aufgefallen ist es, weil dieser Test Nummern mit einer UUID am Ende sät - etwa jeder hundertste
     * Lauf endete auf zehn Ziffern und fiel um.
     */
    @Test
    fun `Rechnungsliste vertraegt eine lange Ziffernfolge am Ende der Rechnungsnummer`() = testApplicationComprehension {
        client.get("/api/health")
        !seed()
        !Jooq.query { execute("update invoice set invoice_number = '2026122200001' where id = ?", invoiceA2) }

        val response = client.get("/api/invoice?limit=100&offset=0") {
            header("X-Api-Session", !session(organizer = FIRST_ORGANIZER))
        }
        assertEquals(HttpStatusCode.OK, response.status, response.bodyAsText())
        assertTrue(response.bodyAsText().contains("2026122200001"))
    }

    private suspend fun TestApplicationComprehensionScope<*>.put(path: String, session: String): HttpResponse =
        client.put("/api$path") {
            header("X-Api-Session", session)
            contentType(ContentType.Application.Json)
            setBody("""{"paid":true}""")
        }

    private fun seed() = Jooq.query {
        listOf(eventA1, eventA2).forEach {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, true, now(), now())", it, FIRST_ORGANIZER)
        }
        val club = UUID.randomUUID()
        execute("insert into club (id, name, created_at, updated_at) values (?, 'Ruderverein', now(), now())", club)
        val registration = UUID.randomUUID()
        execute("insert into event_registration (id, event, club, created_at, updated_at) values (?, ?, ?, now(), now())", registration, eventA2, club)
        listOf(invoiceA2, invoiceWithoutRegistration).forEachIndexed { i, id ->
            execute(
                "insert into invoice (id, invoice_number, filename, payment_due_by, payee_holder, payee_iban, payee_bic, payee_bank, contact_name, contact_zip, contact_city, contact_street, contact_email, organizer, created_at) " +
                    "values (?, ?, 'r.pdf', current_date, 'Verein', 'DE00', 'BIC', 'Bank', 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now())",
                id, "R-$i-$id", FIRST_ORGANIZER,
            )
        }
        execute("insert into event_registration_invoice (event_registration, invoice) values (?, ?)", registration, invoiceA2)
    }

    /** Konto mit der Kasse im gegebenen Kontext; liefert den Kopf `X-Api-Session`. */
    private fun session(organizer: UUID? = null, event: UUID? = null) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Kasse', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute("insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)", user, FINANCE_ROLE, organizer, event)
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }
}
