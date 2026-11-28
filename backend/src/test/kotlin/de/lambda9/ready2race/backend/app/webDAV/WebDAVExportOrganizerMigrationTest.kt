package de.lambda9.ready2race.backend.app.webDAV

import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Die Migrationen V202611281300/1310 (Entscheidung vom 28.11., ADR-0128): Alte WebDAV-Export-Aufträge ohne
 * Ausrichter gehören danach dem ersten Ausrichter, Aufträge mit Ausrichter bleiben, und die Spalte ist Pflicht.
 * Eigener Container wie in den übrigen Migrationstests.
 */
class WebDAVExportOrganizerMigrationTest {

    private val firstOrganizer = UUID.fromString("00000000-0000-0000-0001-000000000001")
    private val organizerB = UUID.fromString("00000000-0000-0000-0001-0000000000d5")

    @Test
    fun `alte Auftraege gehen an den ersten Ausrichter, danach ist organizer Pflicht`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            fun flyway() = Flyway.configure()
                .dataSource(postgres.jdbcUrl, postgres.username, postgres.password)
                .defaultSchema("ready2race")
            fun <T> sql(block: (Connection) -> T): T =
                DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use(block)

            flyway().target("202611281200").skipDefaultCallbacks(true).load().migrate()
            val old = UUID.randomUUID()
            val ofB = UUID.randomUUID()
            sql { conn ->
                conn.createStatement().use { st ->
                    st.execute("set search_path to ready2race")
                    st.execute("insert into organizer (id, name, short_name, created_at, updated_at) values ('$organizerB', 'B', 'b-webdav', now(), now())")
                    st.execute("insert into webdav_export_process (id, name, created_at, organizer) values ('$old', 'alt', now(), null)")
                    st.execute("insert into webdav_export_process (id, name, created_at, organizer) values ('$ofB', 'von B', now(), '$organizerB')")
                }
            }

            flyway().load().migrate()

            fun organizerOf(id: UUID): String = sql { conn ->
                conn.createStatement().use { st ->
                    st.executeQuery("select organizer from ready2race.webdav_export_process where id = '$id'")
                        .use { rs -> rs.next(); rs.getString(1) }
                }
            }
            assertEquals(firstOrganizer.toString(), organizerOf(old))
            assertEquals(organizerB.toString(), organizerOf(ofB))
            val nullable = sql { conn ->
                conn.createStatement().use { st ->
                    st.executeQuery(
                        "select is_nullable from information_schema.columns where table_schema = 'ready2race' and table_name = 'webdav_export_process' and column_name = 'organizer'"
                    ).use { rs -> rs.next(); rs.getString(1) }
                }
            }
            assertEquals("NO", nullable)
        } finally {
            postgres.stop()
        }
    }
}
