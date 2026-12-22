package de.lambda9.ready2race.backend.app.material.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplatePlaceholder
import de.lambda9.ready2race.backend.app.email.entity.MailSender
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialOfferRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialRecipientRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialRecipientRepo.Recipient
import de.lambda9.ready2race.backend.app.material.control.MaterialTypeRepo
import de.lambda9.ready2race.backend.app.material.control.toRecord
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialOfferRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.core.extensions.kio.traverse
import java.time.LocalDateTime
import java.util.UUID

/**
 * Was zwischen Ausrichter und Anbieter hin- und hergeht (ADR-0142): der Bedarf des Ausrichters, die
 * Zusage oder Ablehnung des Anbieters, und die Mails dazu. Ein Bedarf ist ein Angebot im Zustand
 * `PROPOSED`; alles andere an Angeboten bleibt in [MaterialService].
 */
object MaterialPartiesService {

    private fun offerOf(eventId: UUID, providerId: UUID, offerId: UUID): App<MaterialError, MaterialOfferRecord> =
        KIO.comprehension {
            val offer = !MaterialOfferRepo.get(offerId).orDie().onNullFail { MaterialError.OfferNotFound }
            !KIO.failOn(offer.event != eventId || offer.materialProvider != providerId) { MaterialError.OfferNotFound }
            KIO.ok(offer)
        }

    /** Der Ausrichter ändert und löscht nur seinen eigenen Bedarf, solange er wartet oder abgelehnt ist. */
    private fun demandOf(eventId: UUID, providerId: UUID, offerId: UUID): App<MaterialError, MaterialOfferRecord> =
        KIO.comprehension {
            val offer = !offerOf(eventId, providerId, offerId)
            !KIO.failOn(
                offer.origin != MaterialOfferOrigin.ORGANIZER.name || offer.status == MaterialOfferStatus.ACTIVE.name
            ) { MaterialError.DemandNotChangeable }
            KIO.ok(offer)
        }

    // -------------------------------------------------------------------
    // Bedarf des Ausrichters
    // -------------------------------------------------------------------

    fun addDemand(
        eventId: UUID,
        providerId: UUID,
        request: MaterialOfferDemandRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.Created> = KIO.comprehension {
        val invited = !EventHasMaterialProviderRepo.exists(eventId, providerId).orDie()
        !KIO.failOn(!invited) { MaterialError.NotInvited }
        // Sonst schlägt erst der Fremdschlüssel zu - als 500 statt als 404.
        !MaterialTypeRepo.get(request.materialType).orDie().onNullFail { MaterialError.TypeNotFound }

        val typeTaken = !MaterialOfferRepo.existsByType(eventId, providerId, request.materialType).orDie()
        !KIO.failOn(typeTaken) { MaterialError.OfferTypeTaken }

        val record = request.toRecord(eventId, providerId, userId)
        val id = !MaterialOfferRepo.create(record).orDie()
        // Ein Bedarf ändert keine Anzeige: Vereine sehen ihn erst nach der Zusage. Kein Marker.
        !notifyProviderOfDemand(eventId, providerId, record)
        KIO.ok(ApiResponse.Created(id))
    }

    /**
     * Ändert einen wartenden Bedarf oder stellt einen abgelehnten neu: Danach wartet er wieder auf die
     * Zusage, die Notiz des Anbieters aus der Ablehnung fällt weg, und der Anbieter bekommt erneut Post.
     */
    fun updateDemand(
        eventId: UUID,
        providerId: UUID,
        offerId: UUID,
        request: MaterialOfferDemandRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        val offer = !demandOf(eventId, providerId, offerId)
        !MaterialTypeRepo.get(request.materialType).orDie().onNullFail { MaterialError.TypeNotFound }

        val typeTaken = !MaterialOfferRepo.existsByType(eventId, providerId, request.materialType, excludingId = offerId).orDie()
        !KIO.failOn(typeTaken) { MaterialError.OfferTypeTaken }

        val wasDeclined = offer.status == MaterialOfferStatus.DECLINED.name
        val updated = !MaterialOfferRepo.update(offerId) {
            materialType = request.materialType
            plannedCount = request.count
            requestedCount = request.count
            organizerNote = request.note?.trim()?.takeIf { it.isNotEmpty() }
            status = MaterialOfferStatus.PROPOSED.name
            providerNote = null
            decidedAt = null
            decidedBy = null
            updatedAt = LocalDateTime.now()
            updatedBy = userId
        }.orDie().onNullFail { MaterialError.OfferNotFound }

        if (wasDeclined) {
            !notifyProviderOfDemand(eventId, providerId, updated)
        }
        noData
    }

    fun deleteDemand(
        eventId: UUID,
        providerId: UUID,
        offerId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        !demandOf(eventId, providerId, offerId)
        !MaterialOfferRepo.delete(offerId).orDie()
        noData
    }

    // -------------------------------------------------------------------
    // Entscheidung des Anbieters
    // -------------------------------------------------------------------

    /**
     * Zusage oder Ablehnung eines Bedarfs. Mit der Zusage wird dieselbe Zeile zum aktiven Angebot -
     * mit den Zahlen des Anbieters, wo er sie nennt, sonst mit den gewünschten. Erst dann sehen und
     * fragen Vereine es an, deshalb bumpt nur die Zusage den Änderungsmarker.
     */
    fun decideOffer(
        eventId: UUID,
        providerId: UUID,
        offerId: UUID,
        request: MaterialOfferDecisionRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        val offer = !offerOf(eventId, providerId, offerId)
        !KIO.failOn(offer.status != MaterialOfferStatus.PROPOSED.name) { MaterialError.OfferNotProposed }

        val now = LocalDateTime.now()
        val note = request.note?.trim()?.takeIf { it.isNotEmpty() }
        val decided = !MaterialOfferRepo.update(offerId) {
            if (request.accept) {
                status = MaterialOfferStatus.ACTIVE.name
                request.plannedCount?.let { plannedCount = it }
                request.changeoverMinutes?.let { changeoverMinutes = it }
                priceText = request.priceText?.trim()?.takeIf { it.isNotEmpty() }
            } else {
                status = MaterialOfferStatus.DECLINED.name
            }
            providerNote = note
            decidedAt = now
            decidedBy = userId
            updatedAt = now
            updatedBy = userId
        }.orDie().onNullFail { MaterialError.OfferNotFound }

        if (request.accept) {
            EventChangeMarker.bump(eventId)
        }
        !notifyOrganizerOfDecision(eventId, providerId, decided)
        noData
    }

    // -------------------------------------------------------------------
    // Mails
    // -------------------------------------------------------------------

    /** „8 × C4x+“ - sprachneutral, wie die Zeile der Rückzugs-Mail. */
    internal fun demandLine(count: Int, type: String, requested: Int? = null): String =
        if (requested != null && requested != count) "$count × $type ($requested)" else "$count × $type"

    internal fun details(vararg lines: String?): String =
        lines.filterNotNull().filter { it.isNotBlank() }.joinToString("\n").ifBlank { "-" }

    /** Kontaktadresse und Konten des Anbieters; die Kontaktadresse in der Sprache ihres Kontos, wenn es eines gibt. */
    internal fun providerRecipients(providerId: UUID): App<Nothing, List<Recipient>> = KIO.comprehension {
        val provider = !MaterialProviderRepo.get(providerId).orDie()
        val accounts = !MaterialRecipientRepo.accountsOfProvider(providerId).orDie()
        val contact = provider?.contactEmail?.trim()?.takeIf { it.isNotEmpty() }
        val contactRecipient = if (contact == null) null else {
            val account = !AppUserRepo.getByEmail(contact).orDie()
            Recipient(contact, account?.language)
        }
        KIO.ok(listOfNotNull(contactRecipient) + accounts)
    }

    /** Wer die Veranstaltung einrichtet, und zusätzlich [asker]: wer eingeladen bzw. den Bedarf gemeldet hat. */
    internal fun organizerRecipients(eventId: UUID, asker: UUID?): App<Nothing, List<Recipient>> = KIO.comprehension {
        val managers = !MaterialRecipientRepo.eventManagers(eventId).orDie()
        val own = !MaterialRecipientRepo.account(asker).orDie()
        KIO.ok(listOfNotNull(own) + managers)
    }

    /**
     * Reiht je Empfänger eine Mail ein, in dessen Sprache und mit Vorlage und Absender des Ausrichters
     * der Veranstaltung. Nur über [EmailService.enqueueForEvent]: In einer Testveranstaltung bleibt sie liegen.
     */
    internal fun send(
        eventId: UUID,
        key: EmailTemplateKey,
        recipients: List<Recipient>,
        replacements: (organizerName: String, eventName: String) -> List<Pair<EmailTemplatePlaceholder, String>>,
    ): App<Nothing, Unit> = KIO.comprehension {
        val event = !EventRepo.get(eventId).orDie()
        val organizer = event?.organizer
        val organizerRecord = if (organizer == null) null else !OrganizerRepo.get(organizer).orDie()
        val organizerName = organizerRecord?.name ?: "-"
        val values = replacements(organizerName, event?.name ?: "-").toTypedArray()

        !recipients.distinctBy { it.email.lowercase() }.traverse { recipient ->
            KIO.comprehension {
                val template = !EmailService.getTemplate(key, EmailLanguage.fromStored(recipient.language), organizer)
                EmailService.enqueueForEvent(
                    eventId = eventId,
                    recipient = recipient.email,
                    content = template.toContent(*values),
                    sender = organizer?.let { MailSender.Organizer(it) } ?: MailSender.OfRequest,
                )
            }
        }
        KIO.unit
    }

    private fun notifyProviderOfDemand(eventId: UUID, providerId: UUID, offer: MaterialOfferRecord): App<Nothing, Unit> =
        KIO.comprehension {
            val provider = !MaterialProviderRepo.get(providerId).orDie()
            val type = !MaterialTypeRepo.get(offer.materialType).orDie()
            val recipients = !providerRecipients(providerId)
            send(eventId, EmailTemplateKey.MATERIAL_DEMAND, recipients) { organizerName, eventName ->
                listOf(
                    EmailTemplatePlaceholder.SENDER to organizerName,
                    EmailTemplatePlaceholder.PROVIDER to (provider?.name ?: "-"),
                    EmailTemplatePlaceholder.EVENT to eventName,
                    EmailTemplatePlaceholder.DETAILS to details(
                        demandLine(offer.requestedCount ?: offer.plannedCount ?: 0, type?.name ?: "?"),
                        offer.organizerNote,
                    ),
                )
            }
        }

    private fun notifyOrganizerOfDecision(eventId: UUID, providerId: UUID, offer: MaterialOfferRecord): App<Nothing, Unit> =
        KIO.comprehension {
            val provider = !MaterialProviderRepo.get(providerId).orDie()
            val type = !MaterialTypeRepo.get(offer.materialType).orDie()
            val recipients = !organizerRecipients(eventId, offer.createdBy)
            val accepted = offer.status == MaterialOfferStatus.ACTIVE.name
            send(
                eventId,
                if (accepted) EmailTemplateKey.MATERIAL_DEMAND_ACCEPTED else EmailTemplateKey.MATERIAL_DEMAND_DECLINED,
                recipients,
            ) { _, eventName ->
                listOf(
                    EmailTemplatePlaceholder.PROVIDER to (provider?.name ?: "-"),
                    EmailTemplatePlaceholder.EVENT to eventName,
                    EmailTemplatePlaceholder.DETAILS to details(
                        if (accepted) demandLine(offer.plannedCount ?: 0, type?.name ?: "?", offer.requestedCount)
                        else demandLine(offer.requestedCount ?: offer.plannedCount ?: 0, type?.name ?: "?"),
                        offer.priceText.takeIf { accepted },
                        offer.providerNote,
                    ),
                )
            }
        }
}
