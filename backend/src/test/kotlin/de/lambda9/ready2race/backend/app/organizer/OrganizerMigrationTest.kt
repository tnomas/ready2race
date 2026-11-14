package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Die Migrationen V202611142100/2110 gegen einen Bestand von vor dem Ausrichter.
 *
 * Belegt wird der Backfill: Jede Veranstaltung, jede Katalogzeile, jede Vorlage, jede Rechnung,
 * jeder Standard und jede eigene Rolle gehört danach dem ersten Ausrichter; nichts bleibt NULL.
 * Job-Rollen und die Zuordnungen je Veranstaltung bleiben ohne Ausrichter, weil sie der
 * Plattform bzw. der Veranstaltung gehören.
 *
 * Eigener Container wie in den übrigen Migrationstests: Der übliche Testcontainer migriert immer
 * bis zum Ende, über einer leeren Datenbank gäbe es nichts zu überführen.
 */
class OrganizerMigrationTest {

    private val eventId = UUID.randomUUID()
    private val bankAccountId = UUID.randomUUID()
    private val contactId = UUID.randomUUID()
    private val documentTemplateId = UUID.randomUUID()
    private val gapTemplateId = UUID.randomUUID()
    private val customRoleId = UUID.randomUUID()

    /** Tabellen, deren Zeilen nach der Migration alle den ersten Ausrichter tragen müssen. */
    private val organizerTables = listOf(
        "event", "bank_account", "contact_information", "document_template", "gap_document_template",
        "event_document_type", "fee", "competition_category", "rating_category", "named_participant",
        "pace_reference", "participant_requirement", "work_type", "startlist_export_config",
        "match_result_import_config", "competition_template", "competition_setup_template", "invoice",
        "document_template_usage", "gap_document_template_usage", "email_individual_template", "sequence",
    )

    @Test
    fun `der Bestand wird zum ersten Ausrichter`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            flyway(postgres).target("202611141415").skipDefaultCallbacks(true).load().migrate()
            connect(postgres).use { seedLegacyState(it) }

            // Bis zum Ende, mit afterMigrate.sql: die Sichten müssen über dem neuen Schema bauen.
            flyway(postgres).load().migrate()

            connect(postgres).use { conn ->
                assertEquals(1, count(conn, "select count(*) from ready2race.organizer"))
                assertEquals(
                    1,
                    count(conn, "select count(*) from ready2race.organizer where id = ? and short_name = 'ausrichter'", FIRST_ORGANIZER),
                )

                organizerTables.forEach { table ->
                    assertTrue(count(conn, "select count(*) from ready2race.$table") > 0, "$table hat keinen Bestand im Test")
                    assertEquals(
                        0,
                        count(conn, "select count(*) from ready2race.$table where organizer is distinct from ?", FIRST_ORGANIZER),
                        "$table: jede Zeile gehört dem ersten Ausrichter",
                    )
                    assertTrue(columnNotNull(conn, table), "$table.organizer ist Pflicht")
                }

                // Der Rechnungszähler läuft beim ersten Ausrichter mit dem alten Stand weiter (eine
                // Zeile, kein Neubeginn bei 1), die alte Rechnungsnummer bleibt unverändert.
                assertEquals(1, count(conn, "select count(*) from ready2race.sequence where consumer = 'INVOICE'"))
                assertEquals(
                    42,
                    count(conn, "select value from ready2race.sequence where organizer = ? and consumer = 'INVOICE'", FIRST_ORGANIZER),
                )
                assertEquals(1, count(conn, "select count(*) from ready2race.invoice where invoice_number = 'R-41'"))

                // Eigene Rolle beim Ausrichter, Job-Rollen ohne.
                assertEquals(FIRST_ORGANIZER, queryUuid(conn, "select organizer from ready2race.role where id = ?", customRoleId))
                assertEquals(0, count(conn, "select count(*) from ready2race.role where static and organizer is not null"))

                // Standards tragen den Ausrichter, Zuordnungen je Veranstaltung nicht.
                listOf("payee_bank_account", "contact_information_usage").forEach { table ->
                    assertEquals(
                        FIRST_ORGANIZER,
                        queryUuid(conn, "select organizer from ready2race.$table where event is null"),
                        "$table: Standard",
                    )
                    assertEquals(
                        0,
                        count(conn, "select count(*) from ready2race.$table where event is not null and organizer is not null"),
                        "$table: Zuordnung je Veranstaltung",
                    )
                }

                // Die Sichten führen den Ausrichter der Veranstaltung mit.
                assertEquals(FIRST_ORGANIZER, queryUuid(conn, "select organizer from ready2race.event_view where id = ?", eventId))

                // Installationsweite Eindeutigkeiten sind weg, die je Ausrichter stehen.
                val uniques = uniqueDefinitions(conn)
                assertFalse(uniques.any { it.endsWith("pace_reference (name)") }, uniques.joinToString("\n"))
                assertFalse(uniques.any { it.endsWith("participant_requirement (name)") }, uniques.joinToString("\n"))
                assertFalse(uniques.any { it.endsWith("invoice (invoice_number)") }, uniques.joinToString("\n"))
                assertTrue(uniques.any { it.endsWith("invoice (organizer, invoice_number)") }, uniques.joinToString("\n"))
                assertTrue(uniques.any { it.endsWith("document_template_usage (organizer, document_type)") }, uniques.joinToString("\n"))
                assertTrue(uniques.any { it.endsWith("sequence (organizer, consumer)") }, uniques.joinToString("\n"))
                assertTrue(uniques.any { it.endsWith("email_individual_template (organizer, key, language)") }, uniques.joinToString("\n"))

                // Ein zweiter Ausrichter darf denselben Bedingungsnamen und dieselbe Rechnungsnummer haben.
                val second = UUID.randomUUID()
                exec(conn, "insert into ready2race.organizer (id, name, short_name, created_at, updated_at) values (?, 'Zweiter', 'zweiter', now(), now())", second)
                exec(conn, "insert into ready2race.participant_requirement (id, name, optional, created_at, updated_at, organizer) values (?, 'Ärztliches Attest', false, now(), now(), ?)", UUID.randomUUID(), second)
                exec(conn, "insert into ready2race.payee_bank_account (bank_account, event, assigned_at, organizer) values (?, null, now(), ?)", bankAccountId, second)
            }
        } finally {
            postgres.stop()
        }
    }

    private fun seedLegacyState(conn: Connection) {
        exec(conn, "insert into ready2race.event (id, name, created_at, updated_at) values (?, 'Altregatta', now(), now())", eventId)
        exec(conn, "insert into ready2race.bank_account (id, holder, iban, bic, bank, created_at, updated_at) values (?, 'Verein', 'DE00', 'BIC', 'Bank', now(), now())", bankAccountId)
        exec(conn, "insert into ready2race.payee_bank_account (bank_account, event, assigned_at) values (?, null, now())", bankAccountId)
        exec(conn, "insert into ready2race.payee_bank_account (bank_account, event, assigned_at) values (?, ?, now())", bankAccountId, eventId)
        exec(conn, "insert into ready2race.contact_information (id, name, address_zip, address_city, address_street, email, created_at, updated_at) values (?, 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', now(), now())", contactId)
        exec(conn, "insert into ready2race.contact_information_usage (contact_information, event, assigned_at) values (?, null, now())", contactId)
        exec(conn, "insert into ready2race.contact_information_usage (contact_information, event, assigned_at) values (?, ?, now())", contactId, eventId)
        exec(conn, "insert into ready2race.document_template (id, name) values (?, 'Briefbogen')", documentTemplateId)
        exec(conn, "insert into ready2race.document_template_usage (document_type, template) values ('INVOICE', ?)", documentTemplateId)
        exec(conn, "insert into ready2race.gap_document_template (id, name, type) values (?, 'Urkunde', 'CERTIFICATE_OF_PARTICIPATION')", gapTemplateId)
        exec(conn, "insert into ready2race.gap_document_template_usage (type, template) values ('CERTIFICATE_OF_PARTICIPATION', ?)", gapTemplateId)
        exec(conn, "insert into ready2race.event_document_type (id, name, required, confirmation_required, created_at, updated_at) values (?, 'Ausschreibung', false, false, now(), now())", UUID.randomUUID())
        listOf("fee", "competition_category", "rating_category", "named_participant").forEach { table ->
            exec(conn, "insert into ready2race.$table (id, name, created_at, updated_at) values (?, 'Eintrag', now(), now())", UUID.randomUUID())
        }
        exec(conn, "insert into ready2race.pace_reference (id, name, mode, reference_meters, created_at, updated_at) values (?, '500 m', 'TIME_PER_DISTANCE', 500, now(), now())", UUID.randomUUID())
        exec(conn, "insert into ready2race.participant_requirement (id, name, optional, created_at, updated_at) values (?, 'Ärztliches Attest', false, now(), now())", UUID.randomUUID())
        exec(conn, "insert into ready2race.work_type (id, name, min_user, created_at, updated_at) values (?, 'Aufbau', 1, now(), now())", UUID.randomUUID())
        exec(conn, "insert into ready2race.startlist_export_config (id, name, created_at, updated_at) values (?, 'Startliste', now(), now())", UUID.randomUUID())
        exec(conn, "insert into ready2race.match_result_import_config (id, name, col_team_registration_id, col_team_place, created_at, updated_at) values (?, 'Ergebnis', 'ID', 'Platz', now(), now())", UUID.randomUUID())
        val setupTemplateId = UUID.randomUUID()
        exec(conn, "insert into ready2race.competition_setup_template (id, name, created_at, updated_at) values (?, 'K.-o.', now(), now())", setupTemplateId)
        exec(conn, "insert into ready2race.competition_template (id, competition_setup_template, created_at, updated_at) values (?, ?, now(), now())", UUID.randomUUID(), setupTemplateId)
        exec(conn, "insert into ready2race.email_individual_template (key, language, subject, body, body_is_html, created_at, updated_at) values ('USER_REGISTRATION', 'de', 'Betreff', 'Text', false, now(), now())")
        exec(conn, "insert into ready2race.sequence (consumer, value, step) values ('INVOICE', 42, 1)")
        exec(
            conn,
            "insert into ready2race.invoice (id, invoice_number, filename, payment_due_by, payee_holder, payee_iban, payee_bic, payee_bank, " +
                "contact_name, contact_zip, contact_city, contact_street, contact_email, created_at) " +
                "values (?, 'R-41', 'r-41.pdf', current_date, 'Verein', 'DE00', 'BIC', 'Bank', 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', now())",
            UUID.randomUUID(),
        )
        exec(conn, "insert into ready2race.role (id, name, static, created_at, updated_at) values (?, 'Eigene Rolle', false, now(), now())", customRoleId)
        exec(conn, "insert into ready2race.role (id, name, static, created_at, updated_at) values (?, 'Job', true, now(), now())", UUID.randomUUID())
    }

    private fun uniqueDefinitions(conn: Connection): List<String> =
        conn.prepareStatement(
            "select regexp_replace(indexdef, '^.* ON ready2race\\.(\\S+) USING btree ', '\\1 ') from pg_indexes " +
                "where schemaname = 'ready2race' and indexdef like 'CREATE UNIQUE%'"
        ).use { stmt ->
            stmt.executeQuery().use { rs -> generateSequence { if (rs.next()) rs.getString(1) else null }.toList() }
        }

    private fun columnNotNull(conn: Connection, table: String): Boolean =
        count(
            conn,
            "select count(*) from information_schema.columns where table_schema = 'ready2race' " +
                "and table_name = ? and column_name = 'organizer' and is_nullable = 'NO'",
            table,
        ) == 1

    private fun flyway(postgres: PostgreSQLContainer<*>) = Flyway.configure()
        .dataSource(postgres.jdbcUrl, postgres.username, postgres.password)
        .defaultSchema("ready2race")

    private fun connect(postgres: PostgreSQLContainer<*>): Connection =
        DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password)

    private fun exec(conn: Connection, sql: String, vararg args: Any?) =
        conn.prepareStatement(sql).use { stmt ->
            args.forEachIndexed { index, value -> stmt.setObject(index + 1, value) }
            stmt.executeUpdate()
        }

    private fun queryUuid(conn: Connection, sql: String, vararg args: Any?): UUID? =
        conn.prepareStatement(sql).use { stmt ->
            args.forEachIndexed { index, value -> stmt.setObject(index + 1, value) }
            stmt.executeQuery().use { rs -> if (rs.next()) rs.getObject(1, UUID::class.java) else null }
        }

    private fun count(conn: Connection, sql: String, vararg args: Any?): Int =
        conn.prepareStatement(sql).use { stmt ->
            args.forEachIndexed { index, value -> stmt.setObject(index + 1, value) }
            stmt.executeQuery().use { rs -> if (rs.next()) rs.getInt(1) else 0 }
        }
}
