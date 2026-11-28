package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.organizer.control.OrganizerTemplateCopy
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

/**
 * Neuer Ausrichter als Kopie der Vorlagen eines bestehenden (Festlegung 5, ADR-0127): Jede Zeile wird kopiert,
 * Fremdschlüssel innerhalb der Kopie zeigen auf die Kopien, das Original bleibt unberührt.
 */
class OrganizerTemplateCopyTest {

    private val source = UUID.fromString("00000000-0000-0000-0001-0000000000c5")
    private val target = UUID.fromString("00000000-0000-0000-0001-0000000000c6")
    private val bank = UUID.randomUUID()
    private val contact = UUID.randomUUID()
    private val doc = UUID.randomUUID()
    private val gap = UUID.randomUUID()
    private val placeholder = UUID.randomUUID()

    private fun seed() = Jooq.query {
        execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Quelle', 'quelle-c3', now(), now())", source)
        execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Ziel', 'ziel-c3', now(), now())", target)
        execute("insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Meldegeld', ?, now(), now())", UUID.randomUUID(), source)
        execute("insert into rating_category (id, name, organizer, created_at, updated_at) values (?, 'Masters', ?, now(), now())", UUID.randomUUID(), source)
        execute("insert into work_type (id, name, min_user, organizer, created_at, updated_at) values (?, 'Aufbau', 1, ?, now(), now())", UUID.randomUUID(), source)
        execute("insert into bank_account (id, holder, iban, bic, bank, organizer, created_at, updated_at) values (?, 'Inhaber', 'DE00', 'BIC', 'Bank', ?, now(), now())", bank, source)
        execute("insert into contact_information (id, name, address_zip, address_city, address_street, email, organizer, created_at, updated_at) values (?, 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now(), now())", contact, source)
        execute("insert into payee_bank_account (bank_account, event, organizer, assigned_at) values (?, null, ?, now())", bank, source)
        execute("insert into contact_information_usage (contact_information, event, organizer, assigned_at) values (?, null, ?, now())", contact, source)
        execute("insert into document_template (id, name, organizer) values (?, 'Briefbogen', ?)", doc, source)
        execute("insert into document_template_data (template, data) values (?, ?)", doc, byteArrayOf(1, 2, 3))
        execute("insert into document_template_usage (document_type, template, organizer) values ('INVOICE', ?, ?)", doc, source)
        execute("insert into gap_document_template (id, name, type, organizer) values (?, 'Urkunde', 'CERTIFICATE_OF_PARTICIPATION', ?)", gap, source)
        execute("insert into gap_document_template_data (template, data) values (?, ?)", gap, byteArrayOf(4, 5))
        execute(
            "insert into gap_document_placeholder (id, template, type, page, rel_left, rel_top, rel_width, rel_height, text_align, bold, italic) " +
                "values (?, ?, 'FULL_NAME', 1, 0.1, 0.1, 0.5, 0.1, 'LEFT', false, false)",
            placeholder, gap,
        )
        execute("insert into gap_document_template_usage (type, template, organizer) values ('CERTIFICATE_OF_PARTICIPATION', ?, ?)", gap, source)
        execute(
            "insert into email_individual_template (key, language, subject, body, body_is_html, organizer, created_at, updated_at) values ('USER_INVITATION', 'DE', 'Hallo', 'Text', false, ?, now(), now())",
            source,
        )
    }

    private fun uuid(sql: String, vararg args: Any) = Jooq.query { fetchValue(sql, *args) as UUID? }
    private fun count(sql: String, vararg args: Any) = Jooq.query { (fetchValue(sql, *args) as Number).toInt() }

    @Test
    fun `kopiert Kataloge, Vorlagen und Vorgaben, Fremdschlüssel zeigen auf die Kopien`() = testComprehension {
        !seed()
        val copied = !OrganizerTemplateCopy.copy(source, target).orDie()

        assertEquals(1, copied["fee"])
        assertEquals(1, copied["gap_document_placeholder"])
        assertEquals(1, !count("select count(*) from fee where organizer = ?", target))
        assertEquals(1, !count("select count(*) from rating_category where organizer = ?", target))
        assertEquals(1, !count("select count(*) from work_type where organizer = ?", target))
        assertEquals(1, !count("select count(*) from email_individual_template where organizer = ?", target))

        val bankCopy = !uuid("select id from bank_account where organizer = ?", target)
        assertNotEquals(bank, bankCopy)
        assertEquals(bankCopy, !uuid("select bank_account from payee_bank_account where organizer = ? and event is null", target), "Vorgabe zeigt auf die Kopie")
        val contactCopy = !uuid("select id from contact_information where organizer = ?", target)
        assertEquals(contactCopy, !uuid("select contact_information from contact_information_usage where organizer = ? and event is null", target))

        val docCopy = !uuid("select id from document_template where organizer = ?", target)
        assertNotEquals(doc, docCopy)
        assertEquals(docCopy, !uuid("select template from document_template_usage where organizer = ?", target))
        assertEquals(1, !count("select count(*) from document_template_data where template = ?", docCopy!!))

        val gapCopy = !uuid("select id from gap_document_template where organizer = ?", target)
        assertEquals(gapCopy, !uuid("select template from gap_document_template_usage where organizer = ?", target))
        assertEquals(1, !count("select count(*) from gap_document_template_data where template = ?", gapCopy!!))
        val placeholderCopy = !uuid("select id from gap_document_placeholder where template = ?", gapCopy)
        assertNotEquals(placeholder, placeholderCopy)

        // Das Original bleibt, wie es war.
        assertEquals(bank, !uuid("select bank_account from payee_bank_account where organizer = ? and event is null", source))
        assertEquals(1, !count("select count(*) from gap_document_placeholder where template = ?", gap))
        assertTrue(copied.values.none { it < 0 })
    }
}
