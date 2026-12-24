package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.auth.control.PrivilegeRepo
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.role.control.RoleHasPrivilegeRepo
import de.lambda9.ready2race.backend.app.role.control.RoleRepo
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleHasPrivilegeRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleRecord
import de.lambda9.tailwind.jooq.Jooq
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.appuser.control.AppUserHasRoleRepo
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.database.MATERIAL_PROVIDER_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserHasRoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserRecord
import de.lambda9.ready2race.backend.security.PasswordUtilities
import de.lambda9.ready2race.testing.TEST_PASSWORD
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

/**
 * Ein Anbieter-Konto wie über die Anbieter-Zuordnung angelegt (USER + Materialanbieter-Rolle, ADR-0110);
 * liefert die Sitzung für den Kopf `X-Api-Session`.
 */
suspend fun TestApplicationComprehensionScope<JEnv>.loginAsProvider(providerId: UUID): String {
    val now = LocalDateTime.now()
    val userId = UUID.randomUUID()
    val email = "anbieter-$userId@example.org"
    !AppUserRepo.create(
        AppUserRecord(
            id = userId,
            email = email,
            firstname = "Anbieter",
            lastname = "Test",
            password = !PasswordUtilities.hash(TEST_PASSWORD),
            language = EmailLanguage.DE.name,
            materialProvider = providerId,
            createdAt = now,
            createdBy = SYSTEM_USER,
            updatedAt = now,
            updatedBy = SYSTEM_USER,
        )
    )
    !AppUserHasRoleRepo.create(AppUserHasRoleRecord(appUser = userId, role = USER_ROLE))
    !AppUserHasRoleRepo.create(AppUserHasRoleRecord(appUser = userId, role = MATERIAL_PROVIDER_ROLE))

    val response = client.post("/api/login") {
        contentType(ContentType.Application.Json)
        setBody("""{"email":"$email","password":"$TEST_PASSWORD"}""")
    }
    assertEquals(HttpStatusCode.OK, response.status, "Anmeldung als Anbieter")
    return assertNotNull(response.headers["X-Api-Session"])
}

/** Status und Rumpf eines Aufrufs mit Sitzung und optionalem JSON-Rumpf. */
suspend fun TestApplicationComprehensionScope<JEnv>.call(
    session: String,
    method: HttpMethod,
    path: String,
    body: String? = null,
): Pair<HttpStatusCode, String> {
    val response = client.request(path) {
        this.method = method
        header("X-Api-Session", session)
        if (body != null) {
            contentType(ContentType.Application.Json)
            setBody(body)
        }
    }
    return response.status to response.bodyAsText()
}

/** Ein Konto, dessen Rolle nur bei einem zweiten, neu angelegten Ausrichter gilt; dazu dessen Kennung. */
suspend fun TestApplicationComprehensionScope<JEnv>.loginAtNewOrganizer(privileges: List<Privilege>): Pair<String, UUID> {
    val now = LocalDateTime.now()
    val organizer = UUID.randomUUID()
    !Jooq.query {
        execute(
            "insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Fremder Ausrichter', ?, now(), now())",
            organizer, "fremd-${organizer.toString().take(8)}",
        )
    }
    val roleId = UUID.randomUUID()
    !RoleRepo.create(
        RoleRecord(
            id = roleId, name = "Fremde Rolle $roleId", description = null, static = false, organizer = organizer,
            createdAt = now, createdBy = SYSTEM_USER, updatedAt = now, updatedBy = SYSTEM_USER,
        )
    )
    val wanted = (!PrivilegeRepo.all()).filter { record ->
        privileges.any { it.action.name == record.action && it.resource.name == record.resource && it.scope.name == record.scope }
    }
    !RoleHasPrivilegeRepo.create(wanted.map { RoleHasPrivilegeRecord(role = roleId, privilege = it.id) })
    val userId = UUID.randomUUID()
    val email = "fremd-$userId@example.org"
    !AppUserRepo.create(
        AppUserRecord(
            id = userId, email = email, firstname = "Fremd", lastname = "Test",
            password = !PasswordUtilities.hash(TEST_PASSWORD), language = EmailLanguage.DE.name,
            createdAt = now, createdBy = SYSTEM_USER, updatedAt = now, updatedBy = SYSTEM_USER,
        )
    )
    !AppUserHasRoleRepo.create(AppUserHasRoleRecord(appUser = userId, role = USER_ROLE))
    !AppUserHasRoleRepo.create(AppUserHasRoleRecord(appUser = userId, role = roleId, organizer = organizer))
    val response = client.post("/api/login") {
        contentType(ContentType.Application.Json)
        setBody("""{"email":"$email","password":"$TEST_PASSWORD"}""")
    }
    assertEquals(HttpStatusCode.OK, response.status)
    return assertNotNull(response.headers["X-Api-Session"]) to organizer
}


/** Ein Konto, dessen Rolle nur bei einem zweiten Ausrichter gilt. */
suspend fun TestApplicationComprehensionScope<JEnv>.loginAtForeignOrganizer(privileges: List<Privilege>): String =
    loginAtNewOrganizer(privileges).first
