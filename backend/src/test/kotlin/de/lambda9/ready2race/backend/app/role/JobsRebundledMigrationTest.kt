package de.lambda9.ready2race.backend.app.role

import de.lambda9.ready2race.backend.database.ANNOUNCER_ROLE
import de.lambda9.ready2race.backend.database.DISPLAYS_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.TIMEKEEPER_ROLE
import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.io.File
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Die Migration V202611202210 (B3b, ADR-0119): Jede Zuweisung und Einladung des Sprechers bekommt den
 * Job Anzeigen im selben Kontext; bestehende Kopien bekommen ihre Grundlinie aus der statischen Rolle.
 * Wiederholt ausgeführt ändert das Skript nichts.
 */
class JobsRebundledMigrationTest {

    private val user = UUID.randomUUID()
    private val event = UUID.randomUUID()
    private val invitation = UUID.randomUUID()
    private val timekeeperCopy = UUID.randomUUID()

    @Test
    fun `Sprecher bekommen Anzeigen im selben Kontext, Kopien ihre Grundlinie`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            flyway(postgres).target("202611202100").skipDefaultCallbacks(true).load().migrate()
            connect(postgres).use { seed(it) }

            flyway(postgres).target("202611202210").skipDefaultCallbacks(true).load().migrate()

            connect(postgres).use { conn ->
                assertState(conn)
                // Zweimal ausgeführt: nichts kommt dazu.
                val sql = File("src/main/resources/db/migration/V202611202210__jobs_neu_gebuendelt.sql").readText()
                conn.createStatement().use { it.execute(sql) }
                assertState(conn)
            }
        } finally {
            postgres.stop()
        }
    }

    private fun assertState(conn: Connection) {
        // Zuweisungen: an der Veranstaltung und beim Ausrichter je einmal Anzeigen dazu.
        assertEquals(
            listOf("event:$event", "organizer:$FIRST_ORGANIZER"),
            contexts(conn, "select organizer, event from ready2race.app_user_has_role where app_user = '$user' and role = '$DISPLAYS_ROLE'"),
        )
        assertEquals(1, count(conn, "select count(*) from ready2race.app_user_has_role where app_user = '$user' and role = '$ANNOUNCER_ROLE' and event = '$event'"))
        assertEquals(
            listOf("event:$event"),
            contexts(conn, "select organizer, event from ready2race.app_user_invitation_has_role where app_user_invitation = '$invitation' and role = '$DISPLAYS_ROLE'"),
        )
        // Die neuen statischen Rollen stehen (Privilegien sät der Start).
        assertEquals(3, count(conn, "select count(*) from ready2race.role where static and job in ('ORGANIZER_MANAGEMENT', 'DISPLAYS', 'HELPER_COORDINATION')"))
        // Grundlinie der Kopie = Privilegien der statischen Zeitnahme vor B3b.
        assertEquals(2, count(conn, "select count(*) from ready2race.role_job_baseline where role = '$timekeeperCopy'"))
        assertEquals(0, count(conn, "select count(*) from ready2race.role_job_baseline where role = '$TIMEKEEPER_ROLE'"))
    }

    private fun seed(conn: Connection) {
        fun privilege(action: String, resource: String): UUID {
            val id = UUID.randomUUID()
            exec(conn, "insert into ready2race.privilege (id, action, resource, scope) values (?, ?, ?, 'GLOBAL')", id, action, resource)
            return id
        }
        val readEvent = privilege("READ", "EVENT")
        val appTiming = privilege("UPDATE", "APP_TIMING")
        val readBoard = privilege("READ", "BOARD")
        exec(conn, "insert into ready2race.role (id, name, static, job, level, created_at, updated_at) values (?, 'Announcer', true, 'ANNOUNCER', 'EVENT', now(), now())", ANNOUNCER_ROLE)
        exec(conn, "insert into ready2race.role_has_privilege (role, privilege) values (?, ?)", ANNOUNCER_ROLE, readBoard)
        exec(conn, "insert into ready2race.role (id, name, static, job, level, created_at, updated_at) values (?, 'Timekeeper', true, 'TIMEKEEPER', 'EVENT', now(), now())", TIMEKEEPER_ROLE)
        listOf(readEvent, appTiming).forEach { exec(conn, "insert into ready2race.role_has_privilege (role, privilege) values (?, ?)", TIMEKEEPER_ROLE, it) }
        exec(conn, "insert into ready2race.role (id, name, static, job, level, organizer, created_at, updated_at) values (?, 'Zeitnahme ohne Lesen', false, 'TIMEKEEPER', 'EVENT', ?, now(), now())", timekeeperCopy, FIRST_ORGANIZER)
        exec(conn, "insert into ready2race.role_has_privilege (role, privilege) values (?, ?)", timekeeperCopy, appTiming)

        exec(conn, "insert into ready2race.event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, true, now(), now())", event, FIRST_ORGANIZER)
        exec(conn, "insert into ready2race.app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Spre', 'Cher', 'de', now(), now())", user, "$user@example.org")
        exec(conn, "insert into ready2race.app_user_has_role (app_user, role, event) values (?, ?, ?)", user, ANNOUNCER_ROLE, event)
        exec(conn, "insert into ready2race.app_user_has_role (app_user, role, organizer) values (?, ?, ?)", user, ANNOUNCER_ROLE, FIRST_ORGANIZER)
        exec(
            conn,
            "insert into ready2race.app_user_invitation (id, token, email, firstname, lastname, language, expires_at, created_at) values (?, ?, ?, 'Neu', 'Sprecher', 'de', now() + interval '1 day', now())",
            invitation, "x".repeat(30), "$invitation@example.org",
        )
        exec(conn, "insert into ready2race.app_user_invitation_has_role (app_user_invitation, role, event) values (?, ?, ?)", invitation, ANNOUNCER_ROLE, event)
    }

    private fun contexts(conn: Connection, sql: String): List<String> =
        conn.createStatement().use { stmt ->
            stmt.executeQuery(sql).use { rs ->
                generateSequence {
                    if (rs.next()) rs.getString(2)?.let { "event:$it" } ?: "organizer:${rs.getString(1)}" else null
                }.toList().sorted()
            }
        }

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

    private fun count(conn: Connection, sql: String): Int =
        conn.createStatement().use { stmt -> stmt.executeQuery(sql).use { rs -> if (rs.next()) rs.getInt(1) else 0 } }
}
