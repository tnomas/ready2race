package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.entity.Grant
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import org.flywaydb.core.Flyway
import org.testcontainers.containers.PostgreSQLContainer
import java.sql.Connection
import java.sql.DriverManager
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/**
 * Die Migrationen V202611142300/2310 gegen einen Bestand von vor den Geltungsbereichen
 * (Festlegung 11: niemand verliert ein Recht).
 *
 * Bestand: alle Jobs als Rollen mit ihren Privilegien, je Job ein Konto, eigene Rollen als Kopie
 * von Admin (Plattform-Rechte), von Schiedsrichter und mit nur READ EVENT, ein Vereinsvertreter,
 * ein Materialanbieter, offene Einladungen. Beleg: Für jedes Konto gilt jedes Privileg von vorher
 * nach der Migration in jedem Kontext einer Ein-Ausrichter-Installation (Ausrichter selbst und jede
 * seiner Veranstaltungen) mit demselben Scope - geprüft mit derselben Funktion, die jede Anfrage
 * prüft ([Access.applies]).
 */
class AssignmentScopeMigrationTest {

    /** Migrationen nach B2, die nur Spalten anlegen, die afterMigrate.sql liest (ADR-0122). */
    private val LATER_COLUMNS_READ_BY_VIEWS = listOf(
        "V202611210752__ergebnis_freigabe.sql",
        "V202611221100__event_apps.sql",
        "V202612212300__testveranstaltung.sql",
        "V202612221400__material_wer_gehandelt_hat.sql",
    )

    private val eventId = UUID.randomUUID()
    private val clubId = UUID.randomUUID()
    private val providerId = UUID.randomUUID()

    private val adminCopy = UUID.randomUUID()
    private val judgeCopy = UUID.randomUUID()
    private val readEventOnly = UUID.randomUUID()

    @Test
    fun `jedes Konto behaelt jedes Recht in jedem Kontext`() {
        val postgres = PostgreSQLContainer("postgres:17")
        postgres.start()
        try {
            flyway(postgres).target("202611142110").skipDefaultCallbacks(true).load().migrate()
            val users = connect(postgres).use { seedLegacyState(it) }
            val before = connect(postgres).use { conn -> users.associateWith { flatPrivileges(conn, it) } }

            // Nur bis B2: Spätere Stufen (B3a: Rechte je App) geben Rollen bewusst Rechte dazu, die
            // flache Liste bliebe sonst nicht gleich. Deren Bestand prüft AppRightsMigrationTest.
            flyway(postgres).target("202611142310").skipDefaultCallbacks(true).load().migrate()
            // afterMigrate.sql beschreibt die Views von heute und liest Spalten späterer Migrationen.
            // Die schema-erweiternden davon (nur neue Spalten, keine Rechte) vorziehen, dann die Views
            // anlegen - die Rechte bleiben auf dem Stand B2.
            connect(postgres).use { conn ->
                LATER_COLUMNS_READ_BY_VIEWS.forEach { file ->
                    val sql = javaClass.getResource("/db/migration/$file")!!.readText()
                    conn.createStatement().use { it.execute("set search_path to ready2race; $sql") }
                }
            }
            flyway(postgres).target("202611142310").load().migrate()

            connect(postgres).use { conn ->
                val event = RequestContext.Event(eventId, FIRST_ORGANIZER, published = true, invitedProviders = setOf(providerId))
                val contexts = listOf(RequestContext.Organizer(FIRST_ORGANIZER), event)

                users.forEach { user ->
                    val grants = Grant.parse(queryString(conn, "select grants::text from ready2race.app_user_with_privileges where id = ?", user))
                    val provider = if (user == users.last()) providerId else null
                    // Die flache Liste der Nutzer-Auskunft bleibt dieselbe.
                    assertEquals(before[user], flatPrivileges(conn, user), "flache Liste von $user")
                    contexts.forEach { context ->
                        val after = grants.filter { Access.applies(it, context, provider) }
                        // Ein Privileg von vorher bleibt, wenn im Kontext dieselbe Aktion auf derselben
                        // Ressource mit mindestens demselben Scope gilt (GLOBAL deckt OWN).
                        val missing = before[user]!!.filter { held ->
                            val (action, resource, scope) = held.split(" ")
                            after.none {
                                it.action == action && it.resource == resource &&
                                    Privilege.Scope.valueOf(it.scope).level >= Privilege.Scope.valueOf(scope).level
                            }
                        }
                        assertTrue(missing.isEmpty(), "Konto $user verliert in $context: $missing")
                    }
                }

                // Wer wohin gewandert ist.
                fun contextOf(role: UUID) = queryString(
                    conn,
                    "select coalesce(organizer::text, event::text, 'PLATTFORM') from ready2race.app_user_has_role where role = ?",
                    role,
                )
                assertEquals("PLATTFORM", contextOf(Job.Admin.roleId))
                assertEquals("PLATTFORM", contextOf(Job.Superadmin.roleId))
                assertEquals("PLATTFORM", contextOf(adminCopy))
                assertEquals("PLATTFORM", contextOf(Job.ClubRepresentative.roleId))
                assertEquals("PLATTFORM", contextOf(Job.MaterialProvider.roleId))
                listOf(
                    Job.CompetitionManagement, Job.RegistrationOffice, Job.Finance, Job.Judge, Job.Timekeeper,
                    Job.Announcer, Job.StreamDirector, Job.HelperCheckIn,
                ).forEach { job -> assertEquals(FIRST_ORGANIZER.toString(), contextOf(job.roleId), job.key) }
                assertEquals(FIRST_ORGANIZER.toString(), contextOf(judgeCopy))
                assertEquals(FIRST_ORGANIZER.toString(), contextOf(readEventOnly))
                assertEquals(
                    0,
                    count(conn, "select count(*) from ready2race.app_user_has_role where role = ? and organizer is not null", Job.User.roleId),
                )

                // Offene Einladungen wandern mit; ihre Adresse bleibt belegt.
                assertEquals(
                    FIRST_ORGANIZER.toString(),
                    queryString(conn, "select organizer::text from ready2race.app_user_invitation_has_role where role = ?", Job.Timekeeper.roleId),
                )
                assertEquals(
                    "PLATTFORM",
                    queryString(conn, "select coalesce(organizer::text, 'PLATTFORM') from ready2race.app_user_invitation_has_role where role = ?", Job.Admin.roleId),
                )
                assertEquals(1, count(conn, "select count(*) from ready2race.email_address where email = 'eingeladen@example.org'"))

                // Dieselbe Rolle jetzt in zwei Kontexten, dieselbe im selben Kontext nicht zweimal.
                exec(conn, "insert into ready2race.app_user_has_role (app_user, role, event) values (?, ?, ?)", users.first(), Job.Judge.roleId, eventId)
                val duplicate = runCatching {
                    exec(conn, "insert into ready2race.app_user_has_role (app_user, role) values (?, ?)", users.first(), Job.User.roleId)
                }
                assertTrue(duplicate.isFailure, "USER ohne Kontext darf nicht doppelt stehen")
            }
        } finally {
            postgres.stop()
        }
    }

    /** Legt den Bestand an und liefert die Konten (das letzte ist der Materialanbieter). */
    private fun seedLegacyState(conn: Connection): List<UUID> {
        exec(conn, "insert into ready2race.event (id, name, published, created_at, updated_at) values (?, 'Altregatta', true, now(), now())", eventId)
        exec(conn, "insert into ready2race.club (id, name, created_at, updated_at) values (?, 'Altverein', now(), now())", clubId)
        exec(conn, "insert into ready2race.material_provider (id, name, created_at, updated_at) values (?, 'Bootsverleih', now(), now())", providerId)
        exec(conn, "insert into ready2race.event_has_material_provider (event, material_provider, created_at, updated_at) values (?, ?, now(), now())", eventId, providerId)

        val privilegeIds = Privilege.entries.associateWith { UUID.randomUUID() }
        privilegeIds.forEach { (p, id) ->
            exec(conn, "insert into ready2race.privilege (id, action, resource, scope) values (?, ?, ?, ?)", id, p.action.name, p.resource.name, p.scope.name)
        }
        fun role(id: UUID, name: String, static: Boolean, privileges: List<Privilege>, organizer: UUID? = null) {
            exec(conn, "insert into ready2race.role (id, name, static, organizer, created_at, updated_at) values (?, ?, ?, ?, now(), now())", id, name, static, organizer)
            privileges.forEach { exec(conn, "insert into ready2race.role_has_privilege (role, privilege) values (?, ?)", id, privilegeIds[it]) }
        }
        Job.entries.forEach { role(it.roleId, it.defaultName, true, it.privileges) }
        role(adminCopy, "Admin-Kopie", false, Job.Admin.privileges, FIRST_ORGANIZER)
        role(judgeCopy, "Schiedsrichter-Kopie", false, Job.Judge.privileges, FIRST_ORGANIZER)
        role(readEventOnly, "Beobachter", false, listOf(Privilege.ReadEventGlobal), FIRST_ORGANIZER)

        fun user(roles: List<UUID>, club: UUID? = null, provider: UUID? = null): UUID {
            val id = UUID.randomUUID()
            exec(
                conn,
                "insert into ready2race.app_user (id, email, password, firstname, lastname, language, club, material_provider, created_at, updated_at) values (?, ?, 'x', 'A', 'B', 'de', ?, ?, now(), now())",
                id, "$id@example.org", club, provider,
            )
            (roles + Job.User.roleId).distinct().forEach {
                exec(conn, "insert into ready2race.app_user_has_role (app_user, role) values (?, ?)", id, it)
            }
            return id
        }

        val users = Job.entries.filter { it != Job.User && it != Job.ClubRepresentative && it != Job.MaterialProvider }
            .map { user(listOf(it.roleId)) } +
            user(listOf(adminCopy)) +
            user(listOf(judgeCopy, Job.Announcer.roleId)) +
            user(listOf(readEventOnly)) +
            user(listOf(Job.ClubRepresentative.roleId), club = clubId) +
            user(listOf(Job.MaterialProvider.roleId), provider = providerId)

        val invitation = UUID.randomUUID()
        exec(
            conn,
            "insert into ready2race.app_user_invitation (id, token, email, firstname, lastname, language, expires_at, created_at) values (?, 'tttttttttttttttttttttttttttttt', 'eingeladen@example.org', 'E', 'I', 'de', now() + interval '1 day', now())",
            invitation,
        )
        listOf(Job.Timekeeper.roleId, Job.Admin.roleId).forEach {
            exec(conn, "insert into ready2race.app_user_invitation_has_role (app_user_invitation, role) values (?, ?)", invitation, it)
        }
        return users
    }

    private fun flatPrivileges(conn: Connection, user: UUID): Set<String> =
        conn.prepareStatement(
            "select distinct p.action || ' ' || p.resource || ' ' || p.scope from ready2race.app_user_has_role r " +
                "join ready2race.role_has_privilege rhp on rhp.role = r.role join ready2race.privilege p on p.id = rhp.privilege where r.app_user = ?"
        ).use { stmt ->
            stmt.setObject(1, user)
            stmt.executeQuery().use { rs -> generateSequence { if (rs.next()) rs.getString(1) else null }.toSet() }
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

    private fun queryString(conn: Connection, sql: String, vararg args: Any?): String? =
        conn.prepareStatement(sql).use { stmt ->
            args.forEachIndexed { index, value -> stmt.setObject(index + 1, value) }
            stmt.executeQuery().use { rs -> if (rs.next()) rs.getString(1) else null }
        }

    private fun count(conn: Connection, sql: String, vararg args: Any?): Int =
        conn.prepareStatement(sql).use { stmt ->
            args.forEachIndexed { index, value -> stmt.setObject(index + 1, value) }
            stmt.executeQuery().use { rs -> if (rs.next()) rs.getInt(1) else 0 }
        }
}
