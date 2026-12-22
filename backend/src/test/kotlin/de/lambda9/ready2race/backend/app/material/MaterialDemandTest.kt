package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionProperties.control.CompetitionPropertiesHasMaterialTypeRepo
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialPartiesService
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialOfferRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialRequestRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionPropertiesHasMaterialTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDate
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Bedarf des Ausrichters und Zusage des Anbieters (ADR-0142, Stufe 2): Ein Bedarf ist ein Angebot im
 * Zustand PROPOSED. Vereine sehen und fragen nur an, was der Anbieter zugesagt hat; wer was ändern
 * darf, hängt am Zustand; die Mails gehen an die Gegenseite und bleiben in einer Testveranstaltung liegen.
 */
class MaterialDemandTest {

    private data class Scenario(
        val seeded: SeededTeamEvent,
        val teamId: UUID,
        val providerId: UUID,
        val contact: String,
        val organizerUser: UUID,
        val providerUser: UUID,
        val type: UUID,
    )

    private fun TestComprehensionScope<JEnv>.setup(): Scenario {
        val seeded = seedOpenTeamEvent()
        val teamId = UUID.randomUUID()
        !EventRegistrationService.upsertRegistrationForEvent(
            seeded.eventId,
            upsertDto(seeded, listOf(teamDto(teamId, seeded.namedParticipantId, listOf(seeded.participant1, seeded.participant2)))),
            seeded.user,
        )
        val contact = "anbieter-${UUID.randomUUID()}@bootshaus.example"
        val organizerUser = !createTestUser()
        val providerUser = !createTestUser()
        val providerId = (
            !MaterialService.addProvider(MaterialProviderRequest("Bootshaus ${UUID.randomUUID()}", null, contact, null, null), organizerUser)
                as ApiResponse.Created
            ).id
        !Jooq.query { update(APP_USER).set(APP_USER.MATERIAL_PROVIDER, providerId).where(APP_USER.ID.eq(providerUser)).execute() }
        val type = (
            !MaterialService.addType(MaterialTypeRequest("C4x+ ${UUID.randomUUID()}", MaterialCategory.BOAT, null), organizerUser)
                as ApiResponse.Created
            ).id
        !CompetitionPropertiesHasMaterialTypeRepo.create(
            listOf(CompetitionPropertiesHasMaterialTypeRecord(competitionProperties = seeded.propertiesId, materialType = type, count = 1))
        )
        !inviteAccepted(seeded.eventId, providerId, organizerUser)
        return Scenario(seeded, teamId, providerId, contact, organizerUser, providerUser, type)
    }

    private fun TestComprehensionScope<JEnv>.demand(s: Scenario, count: Int = 8, note: String? = "Für die Vierer"): UUID =
        (!MaterialPartiesService.addDemand(s.seeded.eventId, s.providerId, MaterialOfferDemandRequest(s.type, count, note), s.organizerUser)).id

    private fun TestComprehensionScope<JEnv>.mailsTo(recipient: String): Int =
        !Jooq.query { fetchCount(EMAIL, EMAIL.RECIPIENT.eq(recipient)) }

    private fun TestComprehensionScope<JEnv>.emailOf(userId: UUID): String =
        !Jooq.query { select(APP_USER.EMAIL).from(APP_USER).where(APP_USER.ID.eq(userId)).fetchOne()!!.value1()!! }

    private fun TestComprehensionScope<JEnv>.offeredToClubs(s: Scenario): String =
        (!EventRegistrationService.getEventRegistrationTemplate(s.seeded.eventId, s.seeded.clubId) as ApiResponse.Dto<*>).dto.toString()

    @Test
    fun `ein Bedarf wartet auf die Zusage und ist fuer Vereine kein Angebot`() = testComprehension {
        val s = setup()
        val before = EventChangeMarker.current(s.seeded.eventId)
        val offerId = demand(s)

        val offer = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(MaterialOfferStatus.PROPOSED, offer.status)
        assertEquals(MaterialOfferOrigin.ORGANIZER, offer.origin)
        assertEquals(8, offer.requestedCount)
        assertEquals("Für die Vierer", offer.organizerNote)
        // Ein Bedarf ändert keine Anzeige.
        assertEquals(before, EventChangeMarker.current(s.seeded.eventId))

        // Der Meldeassistent zeigt ihn nicht, und anfragen lässt er sich nicht.
        assertFalse(offeredToClubs(s).contains(offerId.toString()), "der Bedarf steht nicht im Meldeassistenten")
        assertKIOFails(MaterialError.OfferNotFound) {
            MaterialService.setRequestsForRegistration(
                s.seeded.eventId, s.teamId, Privilege.Scope.OWN to s.seeded.clubId, listOf(offerId), s.organizerUser,
            )
        }
        assertTrue((!MaterialService.capacityLevels(s.seeded.eventId)).isEmpty(), "ohne Zusage keine Auslastung")
        // Das Dashboard des Anbieters rechnet nur mit zugesagten Angeboten, die Zähler nennen den Bedarf.
        assertTrue((!MaterialService.getOverview(s.seeded.eventId, s.providerId)).dto.offers.isEmpty())
        assertEquals(1, (!EventHasMaterialProviderRepo.listForEvent(s.seeded.eventId)).single().openDemands)
        assertEquals(
            1,
            (!EventHasMaterialProviderRepo.listForProvider(s.providerId, LocalDate.now())).single().openDemands,
        )

        // Kontaktadresse und Konto des Anbieters haben Post, der Ausrichter nicht.
        assertEquals(1, mailsTo(s.contact))
        assertEquals(1, mailsTo(emailOf(s.providerUser)))
        assertEquals(0, mailsTo(emailOf(s.organizerUser)))
    }

    @Test
    fun `die Zusage macht aus dem Bedarf ein Angebot mit den Zahlen des Anbieters`() = testComprehension {
        val s = setup()
        val offerId = demand(s)
        val before = EventChangeMarker.current(s.seeded.eventId)

        !MaterialPartiesService.decideOffer(
            s.seeded.eventId, s.providerId, offerId,
            MaterialOfferDecisionRequest(accept = true, plannedCount = 6, priceText = "55 € pro Tag", changeoverMinutes = 20, note = "Zwei sind in der Werft"),
            s.providerUser,
        )

        val offer = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(MaterialOfferStatus.ACTIVE, offer.status)
        assertEquals(6, offer.plannedCount)
        assertEquals(8, offer.requestedCount, "der Wunsch bleibt stehen")
        assertEquals("55 € pro Tag", offer.priceText)
        assertEquals(20, offer.changeoverMinutes)
        assertEquals("Zwei sind in der Werft", offer.providerNote)
        assertEquals(MaterialOfferOrigin.ORGANIZER, offer.origin)
        assertTrue(EventChangeMarker.current(s.seeded.eventId) > before, "die Zusage ändert, was Vereine sehen")

        // Jetzt steht es im Meldeassistenten und lässt sich anfragen.
        assertTrue(offeredToClubs(s).contains(offerId.toString()))
        !MaterialService.setRequestsForRegistration(
            s.seeded.eventId, s.teamId, Privilege.Scope.OWN to s.seeded.clubId, listOf(offerId), s.organizerUser,
        )
        assertEquals(offerId, (!MaterialRequestRepo.forRegistration(s.teamId)).single().materialOffer)

        // Wer den Bedarf gemeldet hat, bekommt die Antwort.
        assertEquals(1, mailsTo(emailOf(s.organizerUser)))

        // Ab der Zusage gehört das Angebot dem Anbieter: Der Ausrichter ändert es nicht mehr,
        // entschieden wird nur einmal.
        assertKIOFails(MaterialError.DemandNotChangeable) {
            MaterialPartiesService.updateDemand(s.seeded.eventId, s.providerId, offerId, MaterialOfferDemandRequest(s.type, 9, null), s.organizerUser)
        }
        // Zurückziehen ginge nur, solange kein Verein angefragt hat (siehe MaterialInvitationTest).
        assertKIOFails(MaterialError.DemandHasRequests) {
            MaterialPartiesService.deleteDemand(s.seeded.eventId, s.providerId, offerId)
        }
        assertKIOFails(MaterialError.OfferNotProposed) {
            MaterialPartiesService.decideOffer(
                s.seeded.eventId, s.providerId, offerId, MaterialOfferDecisionRequest(false, null, null, null, null), s.providerUser,
            )
        }
        // Der Anbieter pflegt es wie jedes eigene Angebot weiter.
        !MaterialService.updateOffer(s.seeded.eventId, s.providerId, offerId, MaterialOfferRequest(s.type, "60 €", 7, 20), s.providerUser)
    }

    @Test
    fun `ohne eigene Zahlen gilt bei der Zusage der Wunsch`() = testComprehension {
        val s = setup()
        val offerId = demand(s, count = 4)
        !MaterialPartiesService.decideOffer(
            s.seeded.eventId, s.providerId, offerId, MaterialOfferDecisionRequest(true, null, null, null, null), s.providerUser,
        )
        val offer = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(4, offer.plannedCount)
        assertEquals(MaterialOfferDemandRequest.DEFAULT_CHANGEOVER_MINUTES, offer.changeoverMinutes)
        assertNull(offer.priceText)
    }

    @Test
    fun `ein abgelehnter Bedarf bleibt mit Notiz stehen und laesst sich neu stellen`() = testComprehension {
        val s = setup()
        val offerId = demand(s)
        val before = EventChangeMarker.current(s.seeded.eventId)
        !MaterialPartiesService.decideOffer(
            s.seeded.eventId, s.providerId, offerId,
            MaterialOfferDecisionRequest(accept = false, plannedCount = null, priceText = null, changeoverMinutes = null, note = "Alle Vierer sind verliehen"),
            s.providerUser,
        )

        val declined = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(MaterialOfferStatus.DECLINED, declined.status)
        assertEquals("Alle Vierer sind verliehen", declined.providerNote)
        assertEquals(before, EventChangeMarker.current(s.seeded.eventId), "eine Ablehnung ändert keine Anzeige")
        assertFalse(offeredToClubs(s).contains(offerId.toString()))
        assertEquals(0, (!EventHasMaterialProviderRepo.listForEvent(s.seeded.eventId)).single().openDemands)
        assertEquals(1, mailsTo(emailOf(s.organizerUser)))

        // Neu stellen: derselbe Bedarf wartet wieder, die Notiz fällt weg, der Anbieter bekommt erneut Post.
        val mailsBefore = mailsTo(s.contact)
        !MaterialPartiesService.updateDemand(s.seeded.eventId, s.providerId, offerId, MaterialOfferDemandRequest(s.type, 4, "Dann vier?"), s.organizerUser)
        val again = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(MaterialOfferStatus.PROPOSED, again.status)
        assertEquals(4, again.requestedCount)
        assertNull(again.providerNote)
        assertNull(again.decidedAt)
        assertEquals(mailsBefore + 1, mailsTo(s.contact))
    }

    @Test
    fun `den wartenden Bedarf aendert und loescht nur der Ausrichter`() = testComprehension {
        val s = setup()
        val offerId = demand(s)

        // Der Anbieter beantwortet ihn über die Entscheidung, statt ihn wie ein eigenes Angebot zu behandeln.
        assertKIOFails(MaterialError.OfferNotActive) {
            MaterialService.updateOffer(s.seeded.eventId, s.providerId, offerId, MaterialOfferRequest(s.type, null, 3, 30), s.providerUser)
        }
        assertKIOFails(MaterialError.OfferNotActive) {
            MaterialService.deleteOffer(s.seeded.eventId, s.providerId, offerId)
        }
        // Je Anbieter und Art gibt es ein Angebot: Ein zweiter Bedarf derselben Art scheitert.
        assertKIOFails(MaterialError.OfferTypeTaken) {
            MaterialPartiesService.addDemand(s.seeded.eventId, s.providerId, MaterialOfferDemandRequest(s.type, 2, null), s.organizerUser)
        }

        // Ändern ohne neue Mail (der Anbieter wurde schon gefragt), dann zurückziehen.
        val mails = mailsTo(s.contact)
        !MaterialPartiesService.updateDemand(s.seeded.eventId, s.providerId, offerId, MaterialOfferDemandRequest(s.type, 5, null), s.organizerUser)
        assertEquals(mails, mailsTo(s.contact))
        assertEquals(5, (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single().requestedCount)
        !MaterialPartiesService.deleteDemand(s.seeded.eventId, s.providerId, offerId)
        assertTrue((!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).isEmpty())
    }

    @Test
    fun `ein eigenes Angebot des Anbieters ist kein Bedarf`() = testComprehension {
        val s = setup()
        val own = (
            !MaterialService.addOffer(s.seeded.eventId, s.providerId, MaterialOfferRequest(s.type, "45 €", 5, 30), s.providerUser)
                as ApiResponse.Created
            ).id
        val offer = (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single()
        assertEquals(MaterialOfferStatus.ACTIVE, offer.status)
        assertEquals(MaterialOfferOrigin.PROVIDER, offer.origin)
        assertNull(offer.requestedCount)

        assertKIOFails(MaterialError.DemandNotChangeable) {
            MaterialPartiesService.deleteDemand(s.seeded.eventId, s.providerId, own)
        }
        assertKIOFails(MaterialError.OfferNotProposed) {
            MaterialPartiesService.decideOffer(
                s.seeded.eventId, s.providerId, own, MaterialOfferDecisionRequest(true, null, null, null, null), s.providerUser,
            )
        }
    }

    @Test
    fun `Bedarf nur an einen eingeladenen Anbieter und nur fuer dessen Angebot`() = testComprehension {
        val s = setup()
        val other = (!MaterialService.addProvider(provider("Nicht eingeladen ${UUID.randomUUID()}"), s.organizerUser) as ApiResponse.Created).id
        assertKIOFails(MaterialError.NotInvited) {
            MaterialPartiesService.addDemand(s.seeded.eventId, other, MaterialOfferDemandRequest(s.type, 2, null), s.organizerUser)
        }
        assertKIOFails(MaterialError.TypeNotFound) {
            MaterialPartiesService.addDemand(s.seeded.eventId, s.providerId, MaterialOfferDemandRequest(UUID.randomUUID(), 2, null), s.organizerUser)
        }
        // Ein Angebot wird nur über seinen Anbieter und seine Veranstaltung angesprochen.
        val offerId = demand(s)
        !inviteAccepted(s.seeded.eventId, other, s.organizerUser)
        assertKIOFails(MaterialError.OfferNotFound) {
            MaterialPartiesService.decideOffer(
                s.seeded.eventId, other, offerId, MaterialOfferDecisionRequest(true, null, null, null, null), s.providerUser,
            )
        }
    }

    @Test
    fun `in einer Testveranstaltung bleibt die Post liegen`() = testComprehension {
        val s = setup()
        !Jooq.query { update(EVENT).set(EVENT.PUBLISHED, false).set(EVENT.TEST, true).where(EVENT.ID.eq(s.seeded.eventId)).execute() }

        val offerId = demand(s)
        !MaterialPartiesService.decideOffer(
            s.seeded.eventId, s.providerId, offerId, MaterialOfferDecisionRequest(true, null, null, null, null), s.providerUser,
        )

        assertEquals(0, mailsTo(s.contact))
        assertEquals(0, mailsTo(emailOf(s.providerUser)))
        assertEquals(0, mailsTo(emailOf(s.organizerUser)))
        // Der Vorgang selbst läuft wie sonst.
        assertEquals(MaterialOfferStatus.ACTIVE, (!MaterialOfferRepo.listForEventAndProvider(s.seeded.eventId, s.providerId)).single().status)
    }

    @Test
    fun `die Mail nennt Anzahl, Art und Notiz`() {
        assertEquals("8 × C4x+", MaterialPartiesService.demandLine(8, "C4x+"))
        assertEquals("6 × C4x+ (8)", MaterialPartiesService.demandLine(6, "C4x+", requested = 8))
        assertEquals("8 × C4x+", MaterialPartiesService.demandLine(8, "C4x+", requested = 8))
        assertEquals("8 × C4x+\nFür die Vierer", MaterialPartiesService.details("8 × C4x+", null, "Für die Vierer", " "))
        assertEquals("-", MaterialPartiesService.details(null))
    }
}
