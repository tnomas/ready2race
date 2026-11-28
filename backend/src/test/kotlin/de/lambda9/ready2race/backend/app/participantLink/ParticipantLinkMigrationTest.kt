package de.lambda9.ready2race.backend.app.participantLink

import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Die Migration V202611281400 gegen einen Bestand von vor C4 (ADR-0129): Was die Selbstregistrierung
 * hinterlassen hat (Person mit der E-Mail des Kontos, vom Konto selbst angelegt), wird zur Verbindung -
 * aber nur eindeutig. Eigener Container wie in den übrigen Migrationstests.
 */
class ParticipantLinkMigrationTest {

    @Test
    fun `Selbstregistrierte Personen werden verbunden, Mehrdeutiges nicht`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            fun flyway() = Flyway.configure()
                .dataSource(postgres.jdbcUrl, postgres.username, postgres.password)
                .defaultSchema("ready2race")
            flyway().target("202611281310").skipDefaultCallbacks(true).load().migrate()

            val clubA = UUID.randomUUID()
            val clubB = UUID.randomUUID()
            val selfRegistered = UUID.randomUUID()
            val twinUser = UUID.randomUUID()
            val repUser = UUID.randomUUID()
            val ids = mutableMapOf<String, UUID>()
            DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use { conn ->
                conn.club(clubA)
                conn.club(clubB)
                conn.user(selfRegistered, "Selbst@Example.org")
                conn.user(twinUser, "zwilling@example.org")
                conn.user(repUser, "vertretung@example.org")
                // eindeutig: Konto legte sich selbst an (andere Schreibweise der Adresse)
                ids["eindeutig"] = conn.person(clubA, selfRegistered, "selbst@example.org")
                // dasselbe Konto in einem zweiten Verein: je Verein eindeutig
                ids["zweiterVerein"] = conn.person(clubB, selfRegistered, "selbst@example.org")
                // mehrdeutig: zwei Personen mit der Adresse des Kontos im selben Verein
                ids["zwilling1"] = conn.person(clubA, twinUser, "zwilling@example.org")
                ids["zwilling2"] = conn.person(clubA, twinUser, "zwilling@example.org")
                // gleiche Adresse, aber von einem anderen Konto angelegt: keine Spur der Selbstregistrierung
                ids["fremdAngelegt"] = conn.person(clubB, repUser, "zwilling@example.org")
                // ohne Adresse
                ids["ohneMail"] = conn.person(clubB, repUser, null)
            }

            flyway().load().migrate()

            DriverManager.getConnection(postgres.jdbcUrl, postgres.username, postgres.password).use { conn ->
                val links = conn.prepareStatement(
                    "select participant, app_user, club, origin from ready2race.participant_account_link"
                ).use { stmt ->
                    stmt.executeQuery().use { rs ->
                        buildList {
                            while (rs.next()) add(
                                listOf(rs.getObject(1), rs.getObject(2), rs.getObject(3), rs.getString(4))
                            )
                        }
                    }
                }
                assertEquals(
                    setOf(
                        listOf(ids["eindeutig"], selfRegistered, clubA, "MIGRATION"),
                        listOf(ids["zweiterVerein"], selfRegistered, clubB, "MIGRATION"),
                    ),
                    links.toSet(),
                )
            }
        } finally {
            postgres.stop()
        }
    }

    private fun Connection.club(id: UUID) =
        prepareStatement("insert into ready2race.club (id, name, created_at, updated_at) values (?, ?, now(), now())").use {
            it.setObject(1, id)
            it.setString(2, "Verein $id")
            it.executeUpdate()
        }

    private fun Connection.user(id: UUID, email: String) =
        prepareStatement(
            "insert into ready2race.app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Vor', 'Nach', 'de', now(), now())"
        ).use {
            it.setObject(1, id)
            it.setString(2, email)
            it.executeUpdate()
        }

    private fun Connection.person(club: UUID, createdBy: UUID, email: String?): UUID {
        val id = UUID.randomUUID()
        prepareStatement(
            "insert into ready2race.participant (id, club, firstname, lastname, year, gender, external, created_at, created_by, updated_at, email) values (?, ?, 'Vor', 'Nach', 2000, 'F', false, now(), ?, now(), ?)"
        ).use {
            it.setObject(1, id)
            it.setObject(2, club)
            it.setObject(3, createdBy)
            it.setString(4, email)
            it.executeUpdate()
        }
        return id
    }
}
