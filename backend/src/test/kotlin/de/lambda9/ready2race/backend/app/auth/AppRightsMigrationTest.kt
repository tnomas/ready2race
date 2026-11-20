package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.testing.RouteRights
import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Die Migration V202611202100 (B3a, ADR-0117) gegen einen Bestand von vor den Rechten je App:
 * niemand verliert ein Recht, und die Weitungen sind genau die beschlossenen.
 *
 * Bestand: Privilegien-Zeilen nur der alten Privilegien (die neuen gab es nicht), alle Jobs als
 * statische Rollen mit ihren alten Rechten, eigene Rollen mit nur UPDATE EVENT, nur READ EVENT, nur
 * READ EVENT OWN und eine Kopie der Wettkampfleitung ohne UPDATE BOARD. Gemessen an [RouteRights]:
 * Jede Route, die eine Rolle vorher erreichte, erreicht sie nachher.
 */
class AppRightsMigrationTest {

    private val newPrivileges = setOf(
        Privilege.UpdateCompetitionGlobal, Privilege.UpdateExecutionGlobal, Privilege.UpdateTimingGlobal,
        Privilege.UpdateTaskGlobal, Privilege.ReadTemplateGlobal, Privilege.UpdateTemplateGlobal,
    )

    /** Was die Migration einer Rolle mit UPDATE EVENT (voll) gibt. */
    private val fromUpdateEvent = newPrivileges + setOf(
        Privilege.UpdateRegistrationGlobal, Privilege.UpdateInvoiceGlobal, Privilege.UpdateResultGlobal,
        Privilege.UpdateLiveDashboardGlobal, Privilege.UpdateBoardGlobal, Privilege.UpdateStreamGlobal,
    )

    private val onlyUpdateEvent = UUID.randomUUID()
    private val onlyReadEvent = UUID.randomUUID()
    private val onlyReadEventOwn = UUID.randomUUID()
    private val managementWithoutBoard = UUID.randomUUID()

    /** Die Jobs vor B3a (die drei Jobs aus B3b gab es noch nicht). */
    private val legacyJobs = Job.entries - setOf(Job.OrganizerManagement, Job.Displays, Job.HelperCoordination)

    /** Die Rechte der Jobs vor B3a. */
    private fun legacy(job: Job): Set<Privilege> {
        val old = job.privileges.toSet() - newPrivileges
        return when (job) {
            Job.CompetitionManagement -> old - Privilege.UpdateInvoiceGlobal
            // Bis B3b trug der Sprecher UPDATE BOARD (ADR-0119).
            Job.Announcer -> old + Privilege.UpdateBoardGlobal
            else -> old
        }
    }

    @Test
    fun `keine Bestandsrolle erreicht eine Route weniger, Weitungen genau wie beschlossen`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            flyway(postgres).target("202611142310").skipDefaultCallbacks(true).load().migrate()
            val roles = connect(postgres).use { seed(it) }
            val before = connect(postgres).use { conn -> roles.associateWith { privilegesOf(conn, it) } }

            flyway(postgres).target("202611202100").skipDefaultCallbacks(true).load().migrate()

            connect(postgres).use { conn ->
                val after = roles.associateWith { privilegesOf(conn, it) }

                roles.forEach { role ->
                    val old = before.getValue(role)
                    val new = after.getValue(role)
                    // 1. Nichts geht verloren, auf Ebene der Privilegien und der Routen.
                    assertTrue(new.containsAll(old), "Rolle $role verliert ${old - new}")
                    val lost = RouteRights.entries.filter { it.reachesBefore(old) && !it.reachesAfter(new) }.map { it.route }
                    assertEquals(emptyList(), lost, "Rolle $role erreicht nachher nicht mehr")

                    // 2. Genau die beschlossenen Zusatzrechte.
                    val expected = buildSet {
                        if (Privilege.UpdateEventGlobal in old) addAll(fromUpdateEvent)
                        if (Privilege.ReadEventGlobal in old) add(Privilege.ReadTemplateGlobal)
                    } - old
                    assertEquals(expected, new - old, "Zusatzrechte der Rolle $role")
                }

                // 3. Die statischen Rollen tragen danach genau ihren Job (sonst nähme JobSeeder.syncExact
                // beim Start etwas weg oder gäbe etwas dazu).
                // Stand B3a: Der Sprecher trug noch UPDATE BOARD, der Zeitnahme fehlte UPDATE TIMING (B3b, ADR-0119).
                legacyJobs.forEach { job ->
                    val b3a = when (job) {
                        Job.Announcer -> job.privileges.toSet() + Privilege.UpdateBoardGlobal
                        Job.Timekeeper -> job.privileges.toSet() - Privilege.UpdateTimingGlobal
                        else -> job.privileges.toSet()
                    }
                    assertEquals(b3a, after.getValue(job.roleId), "Job ${job.key}")
                }

                // 4. Keine doppelten Privilegien-Zeilen; erneutes Ausführen ändert nichts.
                assertEquals(0, count(conn, "select count(*) from (select 1 from ready2race.privilege group by action, resource, scope having count(*) > 1) d"))
                val rows = count(conn, "select count(*) from ready2race.role_has_privilege")
                val privilegeRows = count(conn, "select count(*) from ready2race.privilege")
                val sql = javaClass.getResource("/db/migration/V202611202100__rechte_je_app.sql")!!.readText()
                conn.createStatement().use { it.execute(sql) }
                assertEquals(rows, count(conn, "select count(*) from ready2race.role_has_privilege"))
                assertEquals(privilegeRows, count(conn, "select count(*) from ready2race.privilege"))
            }
        } finally {
            postgres.stop()
        }
    }

    private fun seed(conn: Connection): List<UUID> {
        val ids = (Privilege.entries - newPrivileges).associateWith { UUID.randomUUID() }
        ids.forEach { (p, id) ->
            exec(conn, "insert into ready2race.privilege (id, action, resource, scope) values (?, ?, ?, ?)", id, p.action.name, p.resource.name, p.scope.name)
        }
        fun role(id: UUID, name: String, static: Boolean, privileges: Collection<Privilege>) {
            exec(conn, "insert into ready2race.role (id, name, static, organizer, created_at, updated_at) values (?, ?, ?, ?, now(), now())", id, name, static, if (static) null else FIRST_ORGANIZER)
            privileges.forEach { exec(conn, "insert into ready2race.role_has_privilege (role, privilege) values (?, ?)", id, ids.getValue(it)) }
        }
        legacyJobs.forEach { role(it.roleId, it.defaultName, true, legacy(it)) }
        role(onlyUpdateEvent, "Nur Veranstaltung ändern", false, listOf(Privilege.UpdateEventGlobal))
        role(onlyReadEvent, "Beobachter", false, listOf(Privilege.ReadEventGlobal))
        role(onlyReadEventOwn, "Verein lesend", false, listOf(Privilege.ReadEventOwn))
        role(managementWithoutBoard, "Leitung ohne Anzeigen", false, legacy(Job.CompetitionManagement) - Privilege.UpdateBoardGlobal)
        return legacyJobs.map { it.roleId } + listOf(onlyUpdateEvent, onlyReadEvent, onlyReadEventOwn, managementWithoutBoard)
    }

    private fun privilegesOf(conn: Connection, role: UUID): Set<Privilege> =
        conn.prepareStatement(
            "select p.action, p.resource, p.scope from ready2race.role_has_privilege rhp join ready2race.privilege p on p.id = rhp.privilege where rhp.role = ?"
        ).use { stmt ->
            stmt.setObject(1, role)
            stmt.executeQuery().use { rs ->
                generateSequence { if (rs.next()) Triple(rs.getString(1), rs.getString(2), rs.getString(3)) else null }
                    .map { (a, r, s) -> Privilege.entries.single { it.action.name == a && it.resource.name == r && it.scope.name == s } }
                    .toSet()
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
