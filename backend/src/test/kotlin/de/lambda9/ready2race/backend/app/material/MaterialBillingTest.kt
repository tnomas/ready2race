package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionProperties.control.CompetitionPropertiesHasMaterialTypeRepo
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.control.MaterialRequestRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentEntry
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentsRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialBilling
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOverviewRequestDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.csv.CSV
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionPropertiesHasMaterialTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DAY
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.loginWith
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.http.*
import java.math.BigDecimal
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Die Abrechnung als Export (ADR-0142, Stufe 4): bestätigte Anfragen je Verein mit Summe, wo das Angebot
 * einen Betrag je Tag trägt. Kein Rechnungslauf; lesen dürfen der Anbieter und der Ausrichter.
 */
class MaterialBillingTest {

    private val offerA = UUID.randomUUID()
    private val offerB = UUID.randomUUID()
    private val item1 = UUID.randomUUID()
    private val item2 = UUID.randomUUID()
    private val clubX = UUID.randomUUID()
    private val clubY = UUID.randomUUID()

    private fun offer(id: UUID, type: String, pricePerDay: BigDecimal?) = MaterialOfferDto(
        id = id, event = UUID.randomUUID(), materialProvider = UUID.randomUUID(), materialType = UUID.randomUUID(),
        materialTypeName = type, category = MaterialCategory.BOAT, priceText = "nach Absprache", pricePerDay = pricePerDay,
        plannedCount = 5, changeoverMinutes = 30, status = MaterialOfferStatus.ACTIVE, origin = MaterialOfferOrigin.PROVIDER,
        requestedCount = null, organizerNote = null, providerNote = null, decidedAt = null,
    )

    private fun request(
        offer: UUID, club: UUID, clubName: String, number: Int, count: Int = 1,
        status: MaterialRequestStatus = MaterialRequestStatus.CONFIRMED, assigned: List<Pair<UUID, UUID?>> = emptyList(),
    ) = MaterialOverviewRequestDto(
        id = UUID.randomUUID(), materialOffer = offer, materialType = UUID.randomUUID(), materialTypeName = if (offer == offerA) "C4x+" else "Skull-Paar",
        category = MaterialCategory.BOAT, count = count, status = status, decisionNote = null,
        requestedAt = LocalDateTime.now(), decidedAt = null, decidedBy = null, assignedBy = null,
        competitionRegistration = UUID.randomUUID(), competition = UUID.randomUUID(), competitionIdentifier = "12", competitionName = "JM4x",
        teamName = "Boot $number", teamNumber = number, startNumber = null, clubId = club, clubName = clubName, clubContactEmail = null,
        assignments = assigned.map { MaterialAssignmentDto(UUID.randomUUID(), it.first, it.second) },
    )

    @Test
    fun `je bestaetigter Anfrage eine Zeile, je Verein eine Summe, am Ende die Gesamtsumme`() {
        val lines = MaterialBilling.lines(
            requests = listOf(
                request(offerA, clubY, "Ruderclub Süd", 2, assigned = listOf(item2 to null)),
                request(offerA, clubX, "Akademischer RV", 1, assigned = listOf(item1 to null, item2 to UUID.randomUUID())),
                request(offerB, clubX, "Akademischer RV", 1, count = 4),
                request(offerA, clubX, "Akademischer RV", 3, status = MaterialRequestStatus.WAITLISTED),
            ),
            offers = mapOf(offerA to offer(offerA, "C4x+", BigDecimal("45.50")), offerB to offer(offerB, "Skull-Paar", null)),
            itemLabels = mapOf(item1 to "Nr. 1 Boot 1", item2 to "Nr. 2 Boot 2"),
            days = 2,
        )
        assertEquals(
            listOf(
                MaterialBilling.Kind.REQUEST, MaterialBilling.Kind.REQUEST, MaterialBilling.Kind.CLUB_TOTAL,
                MaterialBilling.Kind.REQUEST, MaterialBilling.Kind.CLUB_TOTAL, MaterialBilling.Kind.TOTAL,
            ),
            lines.map { it.kind },
        )
        // Akademischer RV: das Boot mit Betrag (45,50 × 1 × 2 Tage) und die Skulls ohne Betrag.
        val boat = lines[0]
        assertEquals("C4x+", boat.materialType)
        assertEquals(BigDecimal("91.00"), boat.total)
        // Abgerechnet wird das Stück der Grundzuteilung, nicht der Ersatz je Lauf.
        assertEquals("Nr. 1 Boot 1", boat.items)
        assertNull(lines[1].total)
        assertEquals(BigDecimal("91.00"), lines[2].total)
        assertEquals(1, lines[2].withoutAmount)
        // Ruderclub Süd und die Gesamtsumme.
        assertEquals(BigDecimal("91.00"), lines[4].total)
        assertEquals(0, lines[4].withoutAmount)
        assertEquals(BigDecimal("182.00"), lines[5].total)
        assertEquals(1, lines[5].withoutAmount)

        val csv = String(MaterialService.buildBillingCsv(lines), Charsets.UTF_8)
        assertTrue(csv.startsWith("\uFEFF\"Verein\";\"Team\";\"Meldungsnr.\";\"Wettkampf\";\"Materialart\";\"Anzahl\";\"Stück\";\"Preisangabe\";\"Betrag je Tag\";\"Tage\";\"Summe\";\"Hinweis\""), csv)
        assertTrue(csv.contains("\"Akademischer RV\";\"Boot 1\";\"1\";\"12 JM4x\";\"C4x+\";\"1\";\"Nr. 1 Boot 1\";\"nach Absprache\";\"45,50\";\"2\";\"91,00\";\"\""), csv)
        assertTrue(csv.contains("\"Summe Akademischer RV\";\"\";\"\";\"\";\"\";\"5\";\"\";\"\";\"\";\"\";\"91,00\";\"1 Zeile ohne Betrag\""), csv)
        assertTrue(csv.contains("\"Gesamt\""), csv)
    }

    @Test
    fun `ohne Tage oder ohne bestaetigte Anfragen rechnet der Export nichts`() {
        val offers = mapOf(offerA to offer(offerA, "C4x+", BigDecimal("45")))
        val noDays = MaterialBilling.lines(listOf(request(offerA, clubX, "Akademischer RV", 1)), offers, emptyMap(), days = 0)
        assertNull(noDays.first().total)
        assertNull(noDays.last().total)
        assertTrue(MaterialBilling.lines(listOf(request(offerA, clubX, "A", 1, status = MaterialRequestStatus.REQUESTED)), offers, emptyMap(), 2).isEmpty())
        assertEquals(BigDecimal("270.00"), MaterialBilling.totalOf(BigDecimal("45"), 3, 2))
    }

    @Test
    fun `Texte, die eine Tabellenkalkulation als Formel laese, werden entschaerft - Zahlen bleiben Zahlen`() {
        val lines = MaterialBilling.lines(
            requests = listOf(request(offerA, clubX, "=HYPERLINK(\"http://boese.example\")", 1, assigned = listOf(item1 to null))),
            offers = mapOf(offerA to offer(offerA, "@SUM(A1)", BigDecimal("45.50"))),
            itemLabels = mapOf(item1 to "-1+1"),
            days = 2,
        )
        val csv = String(MaterialService.buildBillingCsv(lines), Charsets.UTF_8)
        assertTrue(csv.contains("\"'=HYPERLINK("), csv)
        assertTrue(csv.contains("\"'-1+1\""), csv)
        assertTrue(csv.contains("\"45,50\";\"2\";\"91,00\""), csv)

        assertEquals("'+49 461 123", CSV.spreadsheetSafe("+49 461 123"))
        assertEquals("'@verein", CSV.spreadsheetSafe("@verein"))
        assertEquals("'\t=1", CSV.spreadsheetSafe("\t=1"))
        assertEquals("-12,50", CSV.spreadsheetSafe("-12,50"))
        assertEquals("Ruderclub = gut", CSV.spreadsheetSafe("Ruderclub = gut"))
        assertEquals("", CSV.spreadsheetSafe(""))
    }

    private data class Scenario(val eventId: UUID, val providerId: UUID, val club: UUID)

    private fun TestApplicationComprehensionScope<JEnv>.setup(): Scenario {
        val seeded = seedOpenTeamEvent()
        val teamId = UUID.randomUUID()
        !EventRegistrationService.upsertRegistrationForEvent(
            seeded.eventId,
            upsertDto(seeded, listOf(teamDto(teamId, seeded.namedParticipantId, listOf(seeded.participant1, seeded.participant2)))),
            seeded.user,
        )
        val userId = !createTestUser()
        val providerId = (
            !MaterialService.addProvider(MaterialProviderRequest("Ruderwerkstatt ${UUID.randomUUID()}", null, null, null, null), userId)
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
        val offerId = (
            !MaterialService.addOffer(seeded.eventId, providerId, MaterialOfferRequest(type, "45 € pro Tag", 5, 30, BigDecimal("45.00")), userId)
            ).id
        val itemId = (
            !MaterialService.addItem(providerId, MaterialItemRequest(type, 7, "Möwe", null, MaterialItemStatus.ACTIVE), userId)
                as ApiResponse.Created
            ).id
        !MaterialService.setRequestsForRegistration(seeded.eventId, teamId, Privilege.Scope.OWN to seeded.clubId, listOf(offerId), userId)
        val requestId = (!MaterialRequestRepo.forRegistration(teamId)).single().id
        !MaterialService.decideRequest(seeded.eventId, providerId, requestId, MaterialDecisionRequest(MaterialRequestStatus.CONFIRMED, null), userId)
        !MaterialService.setAssignments(
            seeded.eventId, providerId, requestId, MaterialAssignmentsRequest(listOf(MaterialAssignmentEntry(itemId, null))), userId,
        )
        return Scenario(seeded.eventId, providerId, seeded.clubId)
    }

    @Test
    fun `Anbieter und Ausrichter laden den Export, Fremde nicht`() = testApplicationComprehension {
        val s = setup()
        val days = !Jooq.query { fetchCount(EVENT_DAY, EVENT_DAY.EVENT.eq(s.eventId)) }
        val path = "/api/event/${s.eventId}/materialProvider/${s.providerId}/billing/csv"
        val provider = loginAsProvider(s.providerId)
        val organizer = loginWith(listOf(Privilege.ReadEventGlobal))
        val planner = loginWith(listOf(Privilege.UpdateCompetitionGlobal))
        val otherProvider = (
            !MaterialService.addProvider(MaterialProviderRequest("Anderer ${UUID.randomUUID()}", null, null, null, null), !createTestUser())
                as ApiResponse.Created
            ).id
        !inviteAccepted(s.eventId, otherProvider, !createTestUser())
        val other = loginAsProvider(otherProvider)

        val (status, csv) = call(provider, HttpMethod.Get, path)
        assertEquals(HttpStatusCode.OK, status, csv)
        assertTrue(csv.contains("\"Möwe\"") || csv.contains("\"Nr. 7 Möwe\""), csv)
        assertTrue(csv.contains("\"45 € pro Tag\";\"45,00\";\"$days\""), csv)
        if (days > 0) assertTrue(csv.contains("\"${45 * days},00\""), csv)
        assertTrue(csv.contains("\"Gesamt\""), csv)

        assertEquals(HttpStatusCode.OK, call(organizer, HttpMethod.Get, path).first)
        assertEquals(HttpStatusCode.Forbidden, call(planner, HttpMethod.Get, path).first)
        assertEquals(HttpStatusCode.Forbidden, call(other, HttpMethod.Get, path).first)
        // Ein nicht eingeladener Anbieter hat an der Veranstaltung keine Abrechnung.
        val stranger = (
            !MaterialService.addProvider(MaterialProviderRequest("Fern ${UUID.randomUUID()}", null, null, null, null), !createTestUser())
                as ApiResponse.Created
            ).id
        val (notInvited, body) = call(organizer, HttpMethod.Get, "/api/event/${s.eventId}/materialProvider/$stranger/billing/csv")
        assertEquals(HttpStatusCode.Conflict, notInvited, body)
    }
}
