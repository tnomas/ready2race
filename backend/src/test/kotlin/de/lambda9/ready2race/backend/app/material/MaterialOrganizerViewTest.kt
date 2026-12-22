package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageSeverity
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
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
        !MaterialService.inviteProvider(seeded.eventId, providerId, userId)
        val item = (
            !MaterialService.addItem(providerId, MaterialItemRequest(type, 8, "Boot 8", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        val damage = (
            !MaterialService.addDamage(
                providerId,
                MaterialDamageRequest(item, now, "Leck", MaterialDamageSeverity.MAJOR, MaterialDamageStatus.REPORTED, null, now, null, null),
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
        listOf(own, foreign).forEach { !MaterialService.inviteProvider(seeded.eventId, it, userId) }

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

    @Test
    fun `Bedarf meldet, wer die Veranstaltung einrichtet - zugesagt wird nur am eigenen Anbieter`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val own = (!MaterialService.addProvider(provider("Eigener"), userId) as ApiResponse.Created).id
        val foreign = (!MaterialService.addProvider(provider("Fremder"), userId) as ApiResponse.Created).id
        listOf(own, foreign).forEach { !MaterialService.inviteProvider(seeded.eventId, it, userId) }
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
        assertEquals(HttpStatusCode.Conflict, call(organizer, HttpMethod.Delete, "$base/demand/$offerId").first)

        // Ein Angebot einer anderen Veranstaltung ist über diese nicht zu erreichen.
        val elsewhere = seedOpenTeamEvent()
        assertEquals(
            HttpStatusCode.NotFound,
            call(provider, HttpMethod.Put, "/api/event/${elsewhere.eventId}/materialProvider/$own/offer/$offerId/decision", accept).first,
        )
    }

    @Test
    fun `die Veranstaltungsliste des Anbieters nennt die naechste zuerst`() {
        val today = LocalDate.of(2026, 12, 22)
        fun event(name: String, from: LocalDate?, to: LocalDate? = from) =
            MaterialProviderEventDto(UUID.randomUUID(), name, false, from, to, 0, 0)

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
