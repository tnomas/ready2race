package de.lambda9.ready2race.backend.app.material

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
