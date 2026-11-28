package de.lambda9.ready2race.backend.app.organizer

import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.DriverManager
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Die Migration V202611281000 (B4a-Rest): Vorher haben die Pflichtspalten `organizer` den Übergangs-Default auf den
 * ersten Ausrichter, nachher keine einzige mehr. Eigener Container wie in den übrigen Migrationstests.
 */
class OrganizerDefaultsDroppedMigrationTest {

    private val query = """
        select table_name from information_schema.columns
        where table_schema = 'ready2race' and column_name = 'organizer' and column_default is not null
        order by table_name
    """.trimIndent()

    @Test
    fun `nach der Migration hat keine organizer-Spalte mehr eine Vorgabe`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            fun flyway() = Flyway.configure()
                .dataSource(postgres.jdbcUrl, postgres.username, postgres.password)
                .defaultSchema("ready2race")
            fun withDefaults(): List<String> =
                DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use { conn ->
                    conn.createStatement().use { st ->
                        st.executeQuery(query).use { rs -> buildList { while (rs.next()) add(rs.getString(1)) } }
                    }
                }

            flyway().target("202611221100").skipDefaultCallbacks(true).load().migrate()
            assertTrue(withDefaults().size >= 23, "vorher: Vorgaben vorhanden")

            flyway().load().migrate()
            assertEquals(emptyList(), withDefaults())
        } finally {
            postgres.stop()
        }
    }
}
