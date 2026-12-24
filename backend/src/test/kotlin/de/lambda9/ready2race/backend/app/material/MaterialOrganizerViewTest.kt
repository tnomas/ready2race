package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageSeverity
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderEventDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.file.File
import de.lambda9.ready2race.testing.loginWith
import de.lambda9.ready2race.testing.testApplicationComprehension
import io.ktor.http.*
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Die lesende Sicht des Ausrichters auf die Materialvermietung seiner Veranstaltung (ADR-0142, Stufe 1):
 * READ EVENT voll im Kontext liest Angebote, Übersicht und Schäden samt Fotos; schreiben darf er dort
 * nichts, und die Schadensakte des Anbieters außerhalb der Veranstaltung bleibt ihm verschlossen.
 */
class MaterialOrganizerViewTest {

    private val now: LocalDateTime = LocalDateTime.now()
    private val jpeg = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0xE0.toByte(), 0, 0x10)

    @Test
    fun `wer die Veranstaltung liest, sieht Uebersicht, Angebote und Schaeden mit Fotos`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val providerId = (!MaterialService.addProvider(provider("Bootshaus"), userId) as ApiResponse.Created).id
        val other = (!MaterialService.addProvider(provider("Nicht eingeladen"), userId) as ApiResponse.Created).id
        val type = (!MaterialService.addType(MaterialTypeRequest("C4x+", MaterialCategory.BOAT, null), userId) as ApiResponse.Created).id
        !inviteAccepted(seeded.eventId, providerId, userId)
        val item = (
            !MaterialService.addItem(providerId, MaterialItemRequest(type, 8, "Boot 8", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        val teamId = UUID.randomUUID()
        !EventRegistrationService.upsertRegistrationForEvent(
            seeded.eventId,
            upsertDto(seeded, listOf(teamDto(teamId, seeded.namedParticipantId, listOf(seeded.participant1, seeded.participant2)))),
            seeded.user,
        )
        val damage = (
            !MaterialService.addDamage(
                providerId,
                MaterialDamageRequest(item, now, "Leck", MaterialDamageSeverity.MAJOR, MaterialDamageStatus.REPORTED, teamId, now, null, null),
                userId,
            ) as ApiResponse.Created
            ).id
        !MaterialService.addPhotos(providerId, damage, listOf(File("leck.jpg", jpeg)))
        val photo = (!MaterialService.getDamage(providerId, damage)).dto.photos.single().id

        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        val base = "/api/event/${seeded.eventId}/materialProvider/$providerId"

        assertEquals(HttpStatusCode.OK, call(reader, HttpMethod.Get, "$base/overview").first)
        assertEquals(HttpStatusCode.OK, call(reader, HttpMethod.Get, "$base/offer").first)
        val (status, body) = call(reader, HttpMethod.Get, "$base/damage")
        assertEquals(HttpStatusCode.OK, status, body)
        assertTrue(body.contains("Leck") && body.contains(photo.toString()), "Schaden mit Foto: $body")
        assertEquals(HttpStatusCode.OK, call(reader, HttpMethod.Get, "$base/damagePhoto/$photo").first)

        // Ein Schaden desselben Anbieters ohne Bezug zur Veranstaltung: Der Anbieter sieht ihn hier (offen), der
        // Ausrichter weder in der Liste noch über das Foto.
        val elsewhere = (
            !MaterialService.addDamage(
                providerId,
                MaterialDamageRequest(item, now, "Kratzer vom Training", MaterialDamageSeverity.MINOR, MaterialDamageStatus.REPORTED, null, null, null, null),
                userId,
            ) as ApiResponse.Created
            ).id
        !MaterialService.addPhotos(providerId, elsewhere, listOf(File("kratzer.jpg", jpeg)))
        val elsewherePhoto = (!MaterialService.getDamage(providerId, elsewhere)).dto.photos.single().id
        assertFalse(call(reader, HttpMethod.Get, "$base/damage").second.contains("Kratzer"))
        assertEquals(HttpStatusCode.NotFound, call(reader, HttpMethod.Get, "$base/damagePhoto/$elsewherePhoto").first)
        val account = loginAsProvider(providerId)
        assertTrue(call(account, HttpMethod.Get, "$base/damage").second.contains("Kratzer"))
        assertEquals(HttpStatusCode.OK, call(account, HttpMethod.Get, "$base/damagePhoto/$elsewherePhoto").first)

        // Die Flotte sieht der Ausrichter erst mit der Annahme: Einladen kann er jeden Anbieter.
        assertTrue(call(reader, HttpMethod.Get, "$base/overview").second.contains("Boot 8"))
        for (status in listOf(MaterialInvitationStatus.INVITED, MaterialInvitationStatus.DECLINED)) {
            !EventHasMaterialProviderRepo.update(seeded.eventId, providerId) { this.status = status.name }
            assertFalse(call(reader, HttpMethod.Get, "$base/overview").second.contains("Boot 8"), "$status")
        }
        !EventHasMaterialProviderRepo.update(seeded.eventId, providerId) { this.status = MaterialInvitationStatus.ACCEPTED.name }

        // Lesen heißt nicht schreiben, und die Akte außerhalb der Veranstaltung gehört dem Anbieter.
        assertEquals(
            HttpStatusCode.Forbidden,
            call(reader, HttpMethod.Put, "$base/requestsClosed", """{"requestsClosed":true}""").first,
        )
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Get, "/api/materialProvider/$providerId/damage").first)
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Get, "/api/materialProvider/$providerId/photo/$photo").first)

        // Ein Anbieter, den die Veranstaltung nicht eingeladen hat, bleibt verschlossen - seine offenen
        // Schäden zählte das Kriterium sonst mit.
        val foreignBase = "/api/event/${seeded.eventId}/materialProvider/$other"
        assertEquals(HttpStatusCode.Conflict, call(reader, HttpMethod.Get, "$foreignBase/damage").first)
        assertEquals(HttpStatusCode.Conflict, call(reader, HttpMethod.Get, "$foreignBase/overview").first)
        // Das Foto eines anderen Anbieters ist über den Pfad des eingeladenen nicht zu holen.
        val otherItem = (
            !MaterialService.addItem(other, MaterialItemRequest(type, 9, "Boot 9", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        val otherDamage = (
            !MaterialService.addDamage(
                other,
                MaterialDamageRequest(otherItem, now, "Riss", MaterialDamageSeverity.MINOR, MaterialDamageStatus.REPORTED, null, null, null, null),
                userId,
            ) as ApiResponse.Created
            ).id
        !MaterialService.addPhotos(other, otherDamage, listOf(File("riss.jpg", jpeg)))
        val otherPhoto = (!MaterialService.getDamage(other, otherDamage)).dto.photos.single().id
        assertEquals(HttpStatusCode.NotFound, call(reader, HttpMethod.Get, "$base/damagePhoto/$otherPhoto").first)
    }

    @Test
    fun `ein Anbieter liest an der Veranstaltung nur den eigenen Anbieter`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val own = (!MaterialService.addProvider(provider("Eigener"), userId) as ApiResponse.Created).id
        val foreign = (!MaterialService.addProvider(provider("Fremder"), userId) as ApiResponse.Created).id
        listOf(own, foreign).forEach { !inviteAccepted(seeded.eventId, it, userId) }

        val session = loginAsProvider(own)
        val e = seeded.eventId
        assertEquals(HttpStatusCode.OK, call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$own/overview").first)
        assertEquals(HttpStatusCode.OK, call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$own/damage").first)
        assertEquals(HttpStatusCode.Forbidden, call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$foreign/overview").first)
        assertEquals(HttpStatusCode.Forbidden, call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$foreign/damage").first)
        assertEquals(HttpStatusCode.Forbidden, call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$foreign/offer").first)
        // Die Anbieterliste der Veranstaltung zeigt ihm nur die eigene Zeile, dem Ausrichter alle.
        val (listStatus, list) = call(session, HttpMethod.Get, "/api/event/$e/materialProvider")
        assertEquals(HttpStatusCode.OK, listStatus, list)
        assertTrue(list.contains("Eigener") && !list.contains("Fremder"), "nur die eigene Zeile: $list")
        val all = call(loginWith(listOf(Privilege.ReadEventGlobal)), HttpMethod.Get, "/api/event/$e/materialProvider").second
        assertTrue(all.contains("Eigener") && all.contains("Fremder"), "der Ausrichter sieht alle: $all")
        assertEquals(
            HttpStatusCode.Forbidden,
            call(session, HttpMethod.Get, "/api/event/$e/materialProvider/$foreign/damagePhoto/${UUID.randomUUID()}").first,
        )
    }

    /**
     * Die Einladung über die Routen (ADR-0142, Stufe 3): Der Ausrichter lädt ein (mit oder ohne Rumpf),
     * nur der eingeladene Anbieter antwortet, vor der Annahme gibt es kein Angebot, und mit der
     * Ablehnung endet sein Zugriff an der Veranstaltung.
     */
    @Test
    fun `der Ausrichter laedt ein, nur der eingeladene Anbieter antwortet`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val own = (!MaterialService.addProvider(provider("Eingeladen"), userId) as ApiResponse.Created).id
        val second = (!MaterialService.addProvider(provider("Sagt ab"), userId) as ApiResponse.Created).id
        val type = (!MaterialService.addType(MaterialTypeRequest("C4x+", MaterialCategory.BOAT, null), userId) as ApiResponse.Created).id

        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val provider = loginAsProvider(own)
        val decliner = loginAsProvider(second)
        val base = "/api/event/${seeded.eventId}/materialProvider/$own"
        val offer = """{"materialType":"$type","plannedCount":2,"changeoverMinutes":30}"""

        // Vor der Einladung wirkt der Anbieter an der Veranstaltung nicht.
        assertEquals(HttpStatusCode.Forbidden, call(provider, HttpMethod.Put, "$base/invitation", """{"accept":true}""").first)

        val (invited, invitedBody) = call(organizer, HttpMethod.Put, base, """{"message":"Bitte Vierer"}""")
        assertEquals(HttpStatusCode.NoContent, invited, invitedBody)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "/api/event/${seeded.eventId}/materialProvider/$second").first)

        val listed = call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider").second
        assertTrue(listed.contains("\"status\":\"INVITED\"") && listed.contains("\"message\":\"Bitte Vierer\""), listed)

        // Eingeladen: Der Anbieter liest seine Zeile, kann aber noch nichts anbieten; antworten darf nur er.
        assertTrue(call(provider, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider").second.contains(own.toString()))
        val (early, earlyBody) = call(provider, HttpMethod.Post, "$base/offer", offer)
        assertEquals(HttpStatusCode.Conflict, early, earlyBody)
        assertTrue(earlyBody.contains("MATERIAL_INVITATION_NOT_ACCEPTED"), earlyBody)
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Put, "$base/invitation", """{"accept":true}""").first)
        assertEquals(HttpStatusCode.Forbidden, call(decliner, HttpMethod.Put, "$base/invitation", """{"accept":true}""").first)

        assertEquals(HttpStatusCode.NoContent, call(provider, HttpMethod.Put, "$base/invitation", """{"accept":true,"note":"Gern"}""").first)
        assertEquals(HttpStatusCode.Created, call(provider, HttpMethod.Post, "$base/offer", offer).first)
        val (again, againBody) = call(provider, HttpMethod.Put, "$base/invitation", """{"accept":false}""")
        assertEquals(HttpStatusCode.Conflict, again, againBody)
        assertTrue(againBody.contains("MATERIAL_INVITATION_ANSWERED"), againBody)

        // Ablehnen: Danach ist die Veranstaltung für diesen Anbieter zu, der Ausrichter sieht den Grund.
        val declinePath = "/api/event/${seeded.eventId}/materialProvider/$second"
        assertEquals(HttpStatusCode.NoContent, call(decliner, HttpMethod.Put, "$declinePath/invitation", """{"accept":false,"note":"Ausgebucht"}""").first)
        assertEquals(HttpStatusCode.Forbidden, call(decliner, HttpMethod.Get, "$declinePath/overview").first)
        assertEquals(HttpStatusCode.Forbidden, call(decliner, HttpMethod.Put, "$declinePath/invitation", """{"accept":true}""").first)
        val after = call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider").second
        assertTrue(after.contains("\"status\":\"DECLINED\"") && after.contains("\"responseNote\":\"Ausgebucht\""), after)
        assertTrue(!call(decliner, HttpMethod.Get, "/api/materialProvider/$second/event").second.contains(seeded.eventId.toString()))
    }

    @Test
    fun `Bedarf meldet, wer die Veranstaltung einrichtet - zugesagt wird nur am eigenen Anbieter`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val own = (!MaterialService.addProvider(provider("Eigener"), userId) as ApiResponse.Created).id
        val foreign = (!MaterialService.addProvider(provider("Fremder"), userId) as ApiResponse.Created).id
        listOf(own, foreign).forEach { !inviteAccepted(seeded.eventId, it, userId) }
        val type = (!MaterialService.addType(MaterialTypeRequest("C4x+", MaterialCategory.BOAT, null), userId) as ApiResponse.Created).id

        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        val provider = loginAsProvider(own)
        val base = "/api/event/${seeded.eventId}/materialProvider/$own"
        val demand = """{"materialType":"$type","count":3,"note":"Für Samstag"}"""
        val accept = """{"accept":true,"plannedCount":2}"""

        // Lesen oder Anbieter sein reicht nicht, um Bedarf zu melden.
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Post, "$base/demand", demand).first)
        assertEquals(HttpStatusCode.Forbidden, call(provider, HttpMethod.Post, "$base/demand", demand).first)
        val (created, body) = call(organizer, HttpMethod.Post, "$base/demand", demand)
        assertEquals(HttpStatusCode.Created, created, body)
        val offerId = body.trim().trim('"')
        assertEquals(HttpStatusCode.UnprocessableEntity, call(organizer, HttpMethod.Post, "$base/demand", """{"materialType":"$type","count":0}""").first)

        // Der Ausrichter sagt nicht für den Anbieter zu; der Anbieter nicht über einen fremden Anbieter.
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Put, "$base/offer/$offerId/decision", accept).first)
        assertEquals(
            HttpStatusCode.Forbidden,
            call(provider, HttpMethod.Put, "/api/event/${seeded.eventId}/materialProvider/$foreign/offer/$offerId/decision", accept).first,
        )
        // Der Anbieter ändert und löscht den Bedarf nicht über die Routen des Ausrichters.
        assertEquals(HttpStatusCode.Forbidden, call(provider, HttpMethod.Put, "$base/demand/$offerId", demand).first)
        assertEquals(HttpStatusCode.Forbidden, call(provider, HttpMethod.Delete, "$base/demand/$offerId").first)

        val (decided, decidedBody) = call(provider, HttpMethod.Put, "$base/offer/$offerId/decision", accept)
        assertEquals(HttpStatusCode.NoContent, decided, decidedBody)
        val offers = call(organizer, HttpMethod.Get, "$base/offer").second
        assertTrue(offers.contains("\"status\":\"ACTIVE\"") && offers.contains("\"requestedCount\":3"), offers)
        // Ändern kann der Ausrichter den zugesagten Bedarf nicht mehr; zurückziehen schon, solange kein
        // Verein angefragt hat (MaterialInvitationTest).
        assertEquals(HttpStatusCode.Conflict, call(organizer, HttpMethod.Put, "$base/demand/$offerId", demand).first)

        // Ein Angebot einer anderen Veranstaltung ist über diese nicht zu erreichen.
        val elsewhere = seedOpenTeamEvent()
        assertEquals(
            HttpStatusCode.NotFound,
            call(provider, HttpMethod.Put, "/api/event/${elsewhere.eventId}/materialProvider/$own/offer/$offerId/decision", accept).first,
        )
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Delete, "$base/demand/$offerId").first)
    }

    @Test
    fun `die Veranstaltungsliste des Anbieters nennt die naechste zuerst`() {
        val today = LocalDate.of(2026, 12, 22)
        fun event(name: String, from: LocalDate?, to: LocalDate? = from) =
            MaterialProviderEventDto(UUID.randomUUID(), name, false, from, to, 0, 0, MaterialInvitationStatus.ACCEPTED, today.atStartOfDay(), null, null)

        val sorted = listOf(
            event("Ohne Tage", null),
            event("Vorjahr", today.minusDays(300)),
            event("Sommer", today.plusDays(200)),
            event("Gestern", today.minusDays(1)),
            event("Läuft", today.minusDays(1), today.plusDays(1)),
            event("Frühjahr", today.plusDays(90)),
        ).sortedWith(EventHasMaterialProviderRepo.providerEventOrder(today)).map { it.eventName }

        assertEquals(listOf("Läuft", "Frühjahr", "Sommer", "Gestern", "Vorjahr", "Ohne Tage"), sorted)
    }
}
