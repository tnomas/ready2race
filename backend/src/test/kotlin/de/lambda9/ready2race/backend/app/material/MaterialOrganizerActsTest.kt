package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.appuser.control.AppUserHasRoleRepo
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.auth.control.PrivilegeRepo
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionProperties.control.CompetitionPropertiesHasMaterialTypeRepo
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.control.MaterialRequestRepo
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentEntry
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentsRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageSeverity
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.app.role.control.RoleHasPrivilegeRepo
import de.lambda9.ready2race.backend.app.role.control.RoleRepo
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserHasRoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionPropertiesHasMaterialTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleHasPrivilegeRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_HAS_MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.security.PasswordUtilities
import de.lambda9.ready2race.testing.TEST_PASSWORD
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.loginWith
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.http.*
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * Der Ausrichter entscheidet und teilt an seiner Veranstaltung zu (ADR-0142, Stufe 4): Anfragen entscheiden,
 * Stücke zuteilen und die Vergabe schließen darf neben dem Anbieter, wer die Veranstaltung einrichtet (UPDATE
 * EVENT im Kontext). Wer gehandelt hat, steht an der Anfrage; der Anbieter bekommt Post. Flotte und
 * Schadensakte bleiben beim Anbieter, und ein fremder Ausrichter erreicht nichts.
 */
class MaterialOrganizerActsTest {

    private data class Scenario(
        val eventId: UUID,
        val providerId: UUID,
        val contact: String,
        val requestId: UUID,
        val itemId: UUID,
        val type: UUID,
    ) {
        val base get() = "/api/event/$eventId/materialProvider/$providerId"
    }

    private fun TestApplicationComprehensionScope<JEnv>.setup(): Scenario {
        val seeded = seedOpenTeamEvent()
        val teamId = UUID.randomUUID()
        !EventRegistrationService.upsertRegistrationForEvent(
            seeded.eventId,
            upsertDto(seeded, listOf(teamDto(teamId, seeded.namedParticipantId, listOf(seeded.participant1, seeded.participant2)))),
            seeded.user,
        )
        val userId = !createTestUser()
        val contact = "anbieter-${UUID.randomUUID()}@bootshaus.example"
        val providerId = (
            !MaterialService.addProvider(MaterialProviderRequest("Bootshaus ${UUID.randomUUID()}", null, contact, null, null), userId)
                as ApiResponse.Created
            ).id
        val type = (
            !MaterialService.addType(MaterialTypeRequest("C4x+ ${UUID.randomUUID()}", MaterialCategory.BOAT, null), userId)
                as ApiResponse.Created
            ).id
        !CompetitionPropertiesHasMaterialTypeRepo.create(
            listOf(CompetitionPropertiesHasMaterialTypeRecord(competitionProperties = seeded.propertiesId, materialType = type, count = 1))
        )
        !inviteAccepted(seeded.eventId, providerId, userId)
        val offerId = (!MaterialService.addOffer(seeded.eventId, providerId, MaterialOfferRequest(type, "45 €", 5, 30), userId)).id
        val itemId = (
            !MaterialService.addItem(providerId, MaterialItemRequest(type, 1, "Boot 1", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        !MaterialService.setRequestsForRegistration(seeded.eventId, teamId, Privilege.Scope.OWN to seeded.clubId, listOf(offerId), userId)
        val requestId = (!MaterialRequestRepo.forRegistration(teamId)).single().id
        return Scenario(seeded.eventId, providerId, contact, requestId, itemId, type)
    }

    private fun TestApplicationComprehensionScope<JEnv>.mailsTo(recipient: String): Int =
        !Jooq.query { fetchCount(EMAIL, EMAIL.RECIPIENT.eq(recipient)) }

    /** Ein Konto, dessen Rolle nur bei einem zweiten Ausrichter gilt. */
    private suspend fun TestApplicationComprehensionScope<JEnv>.loginAtForeignOrganizer(privileges: List<Privilege>): String {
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
        return assertNotNull(response.headers["X-Api-Session"])
    }

    @Test
    fun `der Ausrichter entscheidet, teilt zu und schliesst die Vergabe - und es steht dabei, wer es war`() = testApplicationComprehension {
        val s = setup()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val provider = loginAsProvider(s.providerId)
        val before = mailsTo(s.contact)

        val (decided, decidedBody) = call(organizer, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", """{"status":"CONFIRMED","decisionNote":"Anbieter nicht erreichbar"}""")
        assertEquals(HttpStatusCode.NoContent, decided, decidedBody)
        val (assigned, assignedBody) = call(organizer, HttpMethod.Put, "${s.base}/request/${s.requestId}/assignments", """{"assignments":[{"materialItem":"${s.itemId}"}]}""")
        assertEquals(HttpStatusCode.NoContent, assigned, assignedBody)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "${s.base}/requestsClosed", """{"requestsClosed":true}""").first)

        val overview = call(organizer, HttpMethod.Get, "${s.base}/overview").second
        assertTrue(overview.contains("\"decidedBy\":\"ORGANIZER\""), overview)
        assertTrue(overview.contains("\"assignedBy\":\"ORGANIZER\""), overview)
        assertTrue(overview.contains("\"requestsClosedBy\":\"ORGANIZER\""), overview)

        // Der Anbieter erfährt die Entscheidung per Mail - die Zuteilung und das Schließen nicht eigens.
        assertEquals(before + 1, mailsTo(s.contact))
        val mail = !Jooq.query {
            select(EMAIL.BODY).from(EMAIL).where(EMAIL.RECIPIENT.eq(s.contact)).orderBy(EMAIL.CREATED_AT.desc()).limit(1).fetchOne()!!.value1()!!
        }
        assertTrue(mail.contains("bestätigt") && mail.contains("Anbieter nicht erreichbar"), mail)

        // Entscheidet danach der Anbieter selbst, steht er an der Anfrage, und es geht keine Mail an ihn.
        assertEquals(
            HttpStatusCode.NoContent,
            call(provider, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", """{"status":"WAITLISTED"}""").first,
        )
        assertTrue(call(provider, HttpMethod.Get, "${s.base}/overview").second.contains("\"decidedBy\":\"PROVIDER\""))
        assertEquals(before + 1, mailsTo(s.contact))
    }

    @Test
    fun `lesen reicht nicht, Flotte und Schadensakte bleiben beim Anbieter, Fremde erreichen nichts`() = testApplicationComprehension {
        val s = setup()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        val decision = """{"status":"CONFIRMED"}"""

        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", decision).first)
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Put, "${s.base}/requestsClosed", """{"requestsClosed":true}""").first)

        // Flotte und Schadensakte pflegt weiter nur der Anbieter.
        val item = """{"materialType":"${s.type}","number":7,"label":"Boot 7","status":"ACTIVE"}"""
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "/api/materialProvider/${s.providerId}/item", item).first)
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Get, "/api/materialProvider/${s.providerId}/damage").first)

        // Ein anderer Anbieter entscheidet nicht über diesen, ein fremder Ausrichter nicht an dieser Veranstaltung.
        val otherProvider = (
            !MaterialService.addProvider(MaterialProviderRequest("Anderer ${UUID.randomUUID()}", null, null, null, null), !createTestUser())
                as ApiResponse.Created
            ).id
        !inviteAccepted(s.eventId, otherProvider, !createTestUser())
        val other = loginAsProvider(otherProvider)
        assertEquals(HttpStatusCode.Forbidden, call(other, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", decision).first)
        val foreign = loginAtForeignOrganizer(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val (foreignStatus, _) = call(foreign, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", decision)
        assertTrue(foreignStatus == HttpStatusCode.Forbidden || foreignStatus == HttpStatusCode.NotFound, "fremder Ausrichter: $foreignStatus")
        assertEquals(HttpStatusCode.Forbidden, call(foreign, HttpMethod.Get, "${s.base}/overview").first)

        // Ohne angenommene Einladung entscheidet auch der Ausrichter nicht.
        !Jooq.query {
            update(EVENT_HAS_MATERIAL_PROVIDER).set(EVENT_HAS_MATERIAL_PROVIDER.STATUS, "INVITED")
                .where(EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(s.eventId)).and(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(s.providerId)).execute()
        }
        val (early, earlyBody) = call(organizer, HttpMethod.Put, "${s.base}/request/${s.requestId}/decision", decision)
        assertEquals(HttpStatusCode.Conflict, early, earlyBody)
        assertTrue(earlyBody.contains("MATERIAL_INVITATION_NOT_ACCEPTED"), earlyBody)
    }

    @Test
    fun `offene Schaeden an der Veranstaltung zaehlen nur, was mit ihr zu tun hat`() = testApplicationComprehension {
        val s = setup()
        val userId = !createTestUser()
        val damage = { item: UUID ->
            MaterialDamageRequest(
                materialItem = item, reportedAt = LocalDateTime.now(), description = "Riss im Rumpf",
                severity = MaterialDamageSeverity.MAJOR, status = MaterialDamageStatus.REPORTED,
                causedByRegistration = null, outOfServiceFrom = null, outOfServiceUntil = null, repairedAt = null,
            )
        }
        // Ein Stück, das an dieser Veranstaltung nicht zugeteilt ist: Sein Schaden gehört in die Akte
        // des Anbieters, nicht an die Veranstaltung.
        val elsewhere = (
            !MaterialService.addItem(s.providerId, MaterialItemRequest(s.type, 2, "Boot 2", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        !MaterialService.addDamage(s.providerId, damage(elsewhere), userId)
        val openHere = { (!EventHasMaterialProviderRepo.listForEvent(s.eventId)).single { it.materialProvider == s.providerId }.openDamages }
        assertEquals(0, openHere())

        // Das hier zugeteilte Stück zählt.
        !MaterialService.decideRequest(s.eventId, s.providerId, s.requestId, MaterialDecisionRequest(MaterialRequestStatus.CONFIRMED, null), userId)
        !MaterialService.setAssignments(
            s.eventId, s.providerId, s.requestId,
            MaterialAssignmentsRequest(listOf(MaterialAssignmentEntry(s.itemId, null))), userId,
        )
        !MaterialService.addDamage(s.providerId, damage(s.itemId), userId)
        assertEquals(1, openHere())
    }
}
