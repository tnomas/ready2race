package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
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
import de.lambda9.ready2race.backend.app.material.entity.MaterialDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationResponseRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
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
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Die Einladung mit Zustand (ADR-0142, Stufe 3): Der Ausrichter lädt ein, der Anbieter nimmt an oder
 * lehnt ab. Angebote, Zusagen, Entscheidungen und Zuteilungen gibt es erst nach der Annahme, Vereine
 * sehen nur Angebote angenommener Einladungen, und der Zugriff des Anbieters (OWN) endet mit der
 * Ablehnung. Dazu: Der Ausrichter zieht einen zugesagten Bedarf zurück, solange kein Verein angefragt hat.
 */
class MaterialInvitationTest {

    private data class Scenario(
        val seeded: SeededTeamEvent,
        val teamId: UUID,
        val providerId: UUID,
        val contact: String,
        val organizerUser: UUID,
        val providerUser: UUID,
        val type: UUID,
    ) {
        val eventId get() = seeded.eventId
    }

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
        return Scenario(seeded, teamId, providerId, contact, organizerUser, providerUser, type)
    }

    private fun TestComprehensionScope<JEnv>.invite(s: Scenario, message: String? = "Wir brauchen Vierer.") {
        !MaterialPartiesService.invite(s.eventId, s.providerId, message, s.organizerUser)
    }

    private fun TestComprehensionScope<JEnv>.answer(s: Scenario, accept: Boolean, note: String? = null) {
        !MaterialPartiesService.answerInvitation(s.eventId, s.providerId, MaterialInvitationResponseRequest(accept, note), s.providerUser)
    }

    private fun TestComprehensionScope<JEnv>.invitation(s: Scenario) =
        (!EventHasMaterialProviderRepo.listForEvent(s.eventId)).single { it.materialProvider == s.providerId }

    private fun TestComprehensionScope<JEnv>.mailsTo(recipient: String): Int =
        !Jooq.query { fetchCount(EMAIL, EMAIL.RECIPIENT.eq(recipient)) }

    private fun TestComprehensionScope<JEnv>.emailOf(userId: UUID): String =
        !Jooq.query { select(APP_USER.EMAIL).from(APP_USER).where(APP_USER.ID.eq(userId)).fetchOne()!!.value1()!! }

    private fun TestComprehensionScope<JEnv>.offeredToClubs(s: Scenario): String =
        (!EventRegistrationService.getEventRegistrationTemplate(s.eventId, s.seeded.clubId) as ApiResponse.Dto<*>).dto.toString()

    private val acceptAsWished = MaterialOfferDecisionRequest(true, null, null, null, null)

    @Test
    fun `die Einladung wartet auf die Antwort und der Anbieter bekommt Post`() = testComprehension {
        val s = setup()
        invite(s)

        val row = invitation(s)
        assertEquals(MaterialInvitationStatus.INVITED, row.status)
        assertEquals("Wir brauchen Vierer.", row.message)
        assertNull(row.respondedAt)
        assertEquals(1, mailsTo(s.contact))
        assertEquals(1, mailsTo(emailOf(s.providerUser)))
        assertEquals(0, mailsTo(emailOf(s.organizerUser)))

        // Die Liste des Anbieters nennt die Einladung, mit Text.
        val listed = (!EventHasMaterialProviderRepo.listForProvider(s.providerId, LocalDate.now())).single()
        assertEquals(MaterialInvitationStatus.INVITED, listed.invitationStatus)
        assertEquals("Wir brauchen Vierer.", listed.message)

        // Ein zweites Einladen ändert nichts und verschickt nichts.
        invite(s, "Noch einmal")
        assertEquals("Wir brauchen Vierer.", invitation(s).message)
        assertEquals(1, mailsTo(s.contact))
    }

    @Test
    fun `vor der Annahme gibt es keine Angebote, Zusagen, Entscheidungen oder Zuteilungen`() = testComprehension {
        val s = setup()
        invite(s)

        assertKIOFails(MaterialError.InvitationNotAccepted) {
            MaterialService.addOffer(s.eventId, s.providerId, MaterialOfferRequest(s.type, "45 €", 5, 30), s.providerUser)
        }
        assertKIOFails(MaterialError.InvitationNotAccepted) {
            MaterialService.setRequestsClosed(s.eventId, s.providerId, true, s.providerUser)
        }
        // Den Bedarf darf der Ausrichter schon melden; zusagen lässt er sich erst nach der Annahme.
        val demandId = (!MaterialPartiesService.addDemand(s.eventId, s.providerId, MaterialOfferDemandRequest(s.type, 8, null), s.organizerUser)).id
        assertKIOFails(MaterialError.InvitationNotAccepted) {
            MaterialPartiesService.decideOffer(s.eventId, s.providerId, demandId, acceptAsWished, s.providerUser)
        }
        assertKIOFails(MaterialError.InvitationNotAccepted) {
            MaterialService.decideRequest(
                s.eventId, s.providerId, UUID.randomUUID(), MaterialDecisionRequest(MaterialRequestStatus.CONFIRMED, null), s.providerUser,
            )
        }

        answer(s, accept = true, note = "Gern")
        val row = invitation(s)
        assertEquals(MaterialInvitationStatus.ACCEPTED, row.status)
        assertEquals("Gern", row.responseNote)
        assertNotNull(row.respondedAt)
        // Wer eingeladen hat, bekommt die Antwort.
        assertEquals(1, mailsTo(emailOf(s.organizerUser)))

        !MaterialPartiesService.decideOffer(s.eventId, s.providerId, demandId, acceptAsWished, s.providerUser)
        assertTrue(offeredToClubs(s).contains(demandId.toString()))

        // Beantwortet wird nur einmal.
        assertKIOFails(MaterialError.InvitationAnswered) {
            MaterialPartiesService.answerInvitation(s.eventId, s.providerId, MaterialInvitationResponseRequest(false, null), s.providerUser)
        }
    }

    @Test
    fun `Vereine sehen und fragen nur Angebote angenommener Einladungen an`() = testComprehension {
        val s = setup()
        !inviteAccepted(s.eventId, s.providerId, s.organizerUser)
        val offerId = (
            !MaterialService.addOffer(s.eventId, s.providerId, MaterialOfferRequest(s.type, "45 €", 5, 30), s.providerUser) as ApiResponse.Created
            ).id
        assertTrue(offeredToClubs(s).contains(offerId.toString()))

        // Ein aktives Angebot an einer wartenden Einladung gibt es nach einer Kopie in eine Testveranstaltung.
        !EventHasMaterialProviderRepo.update(s.eventId, s.providerId) { status = MaterialInvitationStatus.INVITED.name }
        assertFalse(offeredToClubs(s).contains(offerId.toString()), "ohne Annahme steht nichts im Meldeassistenten")
        assertKIOFails(MaterialError.OfferNotFound) {
            MaterialService.setRequestsForRegistration(s.eventId, s.teamId, Privilege.Scope.OWN to s.seeded.clubId, listOf(offerId), s.organizerUser)
        }

        // Mit der Annahme wird es sichtbar: Der Änderungsmarker meldet es den Anzeigen.
        val before = EventChangeMarker.current(s.eventId)
        answer(s, accept = true)
        assertTrue(EventChangeMarker.current(s.eventId) > before)
        assertTrue(offeredToClubs(s).contains(offerId.toString()))
    }

    @Test
    fun `die Ablehnung bleibt mit Notiz stehen, nimmt wartende Bedarfe mit und beendet den Zugriff`() = testComprehension {
        val s = setup()
        invite(s)
        val demandId = (!MaterialPartiesService.addDemand(s.eventId, s.providerId, MaterialOfferDemandRequest(s.type, 8, null), s.organizerUser)).id
        assertTrue(s.providerId in (!RequestContextResolver.loadEvent(s.eventId))!!.invitedProviders, "eingeladen: OWN wirkt, sonst könnte er nicht antworten")

        answer(s, accept = false, note = "Ausgebucht")

        val row = invitation(s)
        assertEquals(MaterialInvitationStatus.DECLINED, row.status)
        assertEquals("Ausgebucht", row.responseNote)
        assertEquals(0, row.openDemands)
        val demand = (!MaterialOfferRepo.listForEventAndProvider(s.eventId, s.providerId)).single { it.id == demandId }
        assertEquals(MaterialOfferStatus.DECLINED, demand.status)
        assertEquals("Ausgebucht", demand.providerNote)
        assertEquals(1, mailsTo(emailOf(s.organizerUser)))

        // Der Anbieter wirkt an der Veranstaltung nicht mehr, und sie steht nicht mehr in seiner Liste.
        assertFalse(s.providerId in (!RequestContextResolver.loadEvent(s.eventId))!!.invitedProviders)
        assertTrue((!EventHasMaterialProviderRepo.listForProvider(s.providerId, LocalDate.now())).isEmpty())

        // An einen Anbieter, der abgelehnt hat, geht kein Bedarf.
        assertKIOFails(MaterialError.InvitationNotAccepted) {
            MaterialPartiesService.updateDemand(s.eventId, s.providerId, demandId, MaterialOfferDemandRequest(s.type, 4, null), s.organizerUser)
        }

        // Erneut einladen fragt neu: wieder wartend, neuer Text, neue Mail, die alte Antwort ist weg.
        val mails = mailsTo(s.contact)
        invite(s, "Und im Herbst?")
        val again = invitation(s)
        assertEquals(MaterialInvitationStatus.INVITED, again.status)
        assertEquals("Und im Herbst?", again.message)
        assertNull(again.responseNote)
        assertNull(again.respondedAt)
        assertEquals(mails + 1, mailsTo(s.contact))
        assertTrue(s.providerId in (!RequestContextResolver.loadEvent(s.eventId))!!.invitedProviders)
    }

    @Test
    fun `der Ausrichter zieht einen zugesagten Bedarf zurueck, solange kein Verein angefragt hat`() = testComprehension {
        val s = setup()
        !inviteAccepted(s.eventId, s.providerId, s.organizerUser)
        val demandId = (!MaterialPartiesService.addDemand(s.eventId, s.providerId, MaterialOfferDemandRequest(s.type, 8, null), s.organizerUser)).id
        !MaterialPartiesService.decideOffer(s.eventId, s.providerId, demandId, acceptAsWished, s.providerUser)

        // Ein Verein fragt an: Jetzt bleibt das Angebot stehen.
        !MaterialService.setRequestsForRegistration(s.eventId, s.teamId, Privilege.Scope.OWN to s.seeded.clubId, listOf(demandId), s.organizerUser)
        assertKIOFails(MaterialError.DemandHasRequests) {
            MaterialPartiesService.deleteDemand(s.eventId, s.providerId, demandId)
        }

        // Zieht der Verein zurück, zählt seine Anfrage nicht mehr.
        !MaterialService.setRequestsForRegistration(s.eventId, s.teamId, Privilege.Scope.OWN to s.seeded.clubId, emptyList(), s.organizerUser)
        assertEquals(MaterialRequestStatus.WITHDRAWN.name, (!MaterialRequestRepo.forRegistration(s.teamId)).single().status)

        val before = EventChangeMarker.current(s.eventId)
        val mails = mailsTo(s.contact)
        !MaterialPartiesService.deleteDemand(s.eventId, s.providerId, demandId)

        assertTrue((!MaterialOfferRepo.listForEventAndProvider(s.eventId, s.providerId)).isEmpty())
        assertTrue((!MaterialRequestRepo.forRegistration(s.teamId)).isEmpty(), "die zurückgezogene Anfrage fällt mit dem Angebot weg")
        assertFalse(offeredToClubs(s).contains(demandId.toString()))
        assertTrue(EventChangeMarker.current(s.eventId) > before, "Vereine sahen das Angebot schon")
        assertEquals(mails + 1, mailsTo(s.contact), "der Anbieter erfährt es")
    }

    @Test
    fun `ein eigenes Angebot des Anbieters zieht der Ausrichter nicht zurueck`() = testComprehension {
        val s = setup()
        !inviteAccepted(s.eventId, s.providerId, s.organizerUser)
        val own = (
            !MaterialService.addOffer(s.eventId, s.providerId, MaterialOfferRequest(s.type, "45 €", 5, 30), s.providerUser) as ApiResponse.Created
            ).id
        assertKIOFails(MaterialError.DemandNotChangeable) {
            MaterialPartiesService.deleteDemand(s.eventId, s.providerId, own)
        }
    }

    @Test
    fun `in einer Testveranstaltung bleibt die Post der Einladung liegen`() = testComprehension {
        val s = setup()
        !Jooq.query { update(EVENT).set(EVENT.PUBLISHED, false).set(EVENT.TEST, true).where(EVENT.ID.eq(s.eventId)).execute() }

        invite(s)
        answer(s, accept = true)

        assertEquals(0, mailsTo(s.contact))
        assertEquals(0, mailsTo(emailOf(s.providerUser)))
        assertEquals(0, mailsTo(emailOf(s.organizerUser)))
        assertEquals(MaterialInvitationStatus.ACCEPTED, invitation(s).status)
    }

    @Test
    fun `eingeladen wird nur ein Anbieter, den es gibt, und beantwortet nur eine Einladung, die es gibt`() = testComprehension {
        val s = setup()
        assertKIOFails(MaterialError.ProviderNotFound) {
            MaterialPartiesService.invite(s.eventId, UUID.randomUUID(), null, s.organizerUser)
        }
        assertKIOFails(MaterialError.NotInvited) {
            MaterialPartiesService.answerInvitation(s.eventId, s.providerId, MaterialInvitationResponseRequest(true, null), s.providerUser)
        }
    }
}
