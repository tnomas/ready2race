package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Die Migration V202611221100 gegen einen Bestand von vor C1 (ADR-0125): Jede vorhandene
 * Veranstaltung hat danach alle Apps, keine verliert eine Route oder ein Gerät (Design 8).
 * Eigener Container wie in den übrigen Migrationstests.
 */
class EventAppsMigrationTest {

    @Test
    fun `Bestand hat nach der Migration alle Apps`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            fun flyway() = Flyway.configure()
                .dataSource(postgres.jdbcUrl, postgres.username, postgres.password)
                .defaultSchema("ready2race")
            flyway().target("202611221000").skipDefaultCallbacks(true).load().migrate()

            val events = listOf(UUID.randomUUID(), UUID.randomUUID())
            DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use { conn ->
                events.forEach { id ->
                    conn.prepareStatement(
                        "insert into ready2race.event (id, organizer, name, created_at, updated_at) values (?, ?, 'Altregatta', now(), now())"
                    ).use { stmt ->
                        stmt.setObject(1, id)
                        stmt.setObject(2, FIRST_ORGANIZER)
                        stmt.executeUpdate()
                    }
                }
            }

            flyway().load().migrate()

            DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use { conn ->
                events.forEach { id ->
                    val apps = conn.prepareStatement("select apps from ready2race.event_view where id = ?").use { stmt ->
                        stmt.setObject(1, id)
                        stmt.executeQuery().use { rs ->
                            rs.next()
                            @Suppress("UNCHECKED_CAST")
                            (rs.getArray(1).array as Array<String>).toList()
                        }
                    }
                    assertEquals(
                        listOf("raceOffice", "referee", "timing", "boards", "speaker", "livestream", "helpers", "material"),
                        apps,
                    )
                }
            }
        } finally {
            postgres.stop()
        }
    }
}
