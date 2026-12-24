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
import de.lambda9.ready2race.backend.app.club.control.ClubRepo
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialRecipientRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialRequestRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialRequestRecord
import de.lambda9.ready2race.backend.app.material.control.MaterialRecipientRepo.Recipient
import de.lambda9.ready2race.backend.app.material.control.MaterialTypeRepo
import de.lambda9.ready2race.backend.app.material.control.toRecord
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationResponseRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.tables.records.EventHasMaterialProviderRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialOfferRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.ready2race.backend.kio.onFalseFail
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

    /** Der Ausrichter ändert nur seinen eigenen Bedarf, solange er wartet oder abgelehnt ist. */
    private fun demandOf(eventId: UUID, providerId: UUID, offerId: UUID): App<MaterialError, MaterialOfferRecord> =
        KIO.comprehension {
            val offer = !offerOf(eventId, providerId, offerId)
            !KIO.failOn(
                offer.origin != MaterialOfferOrigin.ORGANIZER.name || offer.status == MaterialOfferStatus.ACTIVE.name
            ) { MaterialError.DemandNotChangeable }
            KIO.ok(offer)
        }

    /** An einen Anbieter, der abgelehnt hat (oder nicht eingeladen ist), geht kein Bedarf. */
    private fun requireOpenInvitation(eventId: UUID, providerId: UUID): App<MaterialError, Unit> = KIO.comprehension {
        val invitation = !EventHasMaterialProviderRepo.get(eventId, providerId).orDie().onNullFail { MaterialError.NotInvited }
        !KIO.failOn(invitation.status == MaterialInvitationStatus.DECLINED.name) { MaterialError.InvitationNotAccepted }
        KIO.unit
    }

    // -------------------------------------------------------------------
    // Einladung
    // -------------------------------------------------------------------

    /**
     * Der Ausrichter lädt den Anbieter ein: Die Einladung wartet auf seine Antwort, er bekommt Post.
     * Ein zweites Einladen ändert nichts, solange die Einladung wartet oder angenommen ist; nach einer
     * Ablehnung fragt es neu (wieder `INVITED`, neuer Text, neue Mail).
     */
    fun invite(
        eventId: UUID,
        providerId: UUID,
        message: String?,
        userId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        !EventRepo.exists(eventId).orDie().onFalseFail { MaterialError.EventNotFound }
        // Sonst schlägt erst der Fremdschlüssel zu - als 500 statt als 404.
        val invitee = !MaterialProviderRepo.get(providerId).orDie().onNullFail { MaterialError.ProviderNotFound }
        // Einen noch nicht übernommenen Anbieter eines anderen Ausrichters gibt es für diesen nicht (ADR-0142).
        val organizer = !MaterialProviderRepo.organizerOfEvent(eventId).orDie()
        !KIO.failOn(
            invitee.createdByOrganizer != null && invitee.confirmedAt == null && invitee.createdByOrganizer != organizer
        ) { MaterialError.ProviderNotFound }

        // Vertritt der Ausrichter den Anbieter selbst, gibt es niemanden, der antworten könnte: Die Einladung
        // gilt sofort, und es geht keine Mail hinaus (den Kontakt erreicht der Übernahme-Link).
        val represented = invitee.createdByOrganizer != null && invitee.confirmedAt == null

        val text = message?.trim()?.takeIf { it.isNotEmpty() }
        val now = LocalDateTime.now()
        val existing = !EventHasMaterialProviderRepo.get(eventId, providerId).orDie()
        when {
            existing == null -> !EventHasMaterialProviderRepo.create(
                EventHasMaterialProviderRecord(
                    event = eventId,
                    materialProvider = providerId,
                    requestsClosed = false,
                    status = (if (represented) MaterialInvitationStatus.ACCEPTED else MaterialInvitationStatus.INVITED).name,
                    message = text,
                    respondedAt = now.takeIf { represented },
                    respondedBy = userId.takeIf { represented },
                    createdAt = now,
                    createdBy = userId,
                    updatedAt = now,
                    updatedBy = userId,
                )
            ).orDie()

            existing.status == MaterialInvitationStatus.DECLINED.name -> !EventHasMaterialProviderRepo.update(eventId, providerId) {
                status = MaterialInvitationStatus.INVITED.name
                this.message = text
                respondedAt = null
                respondedBy = null
                responseNote = null
                // Die Einladung gilt ab jetzt: "eingeladen am" und der Empfänger der Antwort.
                createdAt = now
                createdBy = userId
                updatedAt = now
                updatedBy = userId
            }.orDie()

            else -> return@comprehension noData
        }

        if (represented) return@comprehension noData
        val recipients = !providerRecipients(providerId)
        !send(eventId, EmailTemplateKey.MATERIAL_INVITATION, recipients) { organizerName, eventName ->
            listOf(
                EmailTemplatePlaceholder.SENDER to organizerName,
                EmailTemplatePlaceholder.PROVIDER to invitee.name,
                EmailTemplatePlaceholder.EVENT to eventName,
                EmailTemplatePlaceholder.DETAILS to details(text),
            )
        }
        noData
    }

    /**
     * Der Anbieter nimmt die Einladung an oder lehnt sie ab. Beantwortet wird nur, was wartet. Mit der
     * Ablehnung sind auch seine wartenden Bedarfe abgelehnt; der Ausrichter kann später erneut einladen.
     */
    fun answerInvitation(
        eventId: UUID,
        providerId: UUID,
        request: MaterialInvitationResponseRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        val invitation = !EventHasMaterialProviderRepo.get(eventId, providerId).orDie().onNullFail { MaterialError.NotInvited }
        !KIO.failOn(invitation.status != MaterialInvitationStatus.INVITED.name) { MaterialError.InvitationAnswered }

        val now = LocalDateTime.now()
        val note = request.note?.trim()?.takeIf { it.isNotEmpty() }
        !EventHasMaterialProviderRepo.update(eventId, providerId) {
            status = (if (request.accept) MaterialInvitationStatus.ACCEPTED else MaterialInvitationStatus.DECLINED).name
            respondedAt = now
            respondedBy = userId
            responseNote = note
            updatedAt = now
            updatedBy = userId
        }.orDie()

        if (request.accept) {
            // Mit der Annahme werden Angebote sichtbar, die schon aktiv sind (Kopie in eine Testveranstaltung).
            EventChangeMarker.bump(eventId)
        } else {
            !MaterialOfferRepo.declineProposed(eventId, providerId, note, userId, now).orDie()
        }

        val provider = !MaterialProviderRepo.get(providerId).orDie()
        val recipients = !organizerRecipients(eventId, invitation.createdBy)
        !send(
            eventId,
            if (request.accept) EmailTemplateKey.MATERIAL_INVITATION_ACCEPTED else EmailTemplateKey.MATERIAL_INVITATION_DECLINED,
            recipients,
        ) { _, eventName ->
            listOf(
                EmailTemplatePlaceholder.PROVIDER to (provider?.name ?: "-"),
                EmailTemplatePlaceholder.EVENT to eventName,
                EmailTemplatePlaceholder.DETAILS to details(note),
            )
        }
        noData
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
        !requireOpenInvitation(eventId, providerId)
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
        !requireOpenInvitation(eventId, providerId)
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

    /**
     * Der Ausrichter zieht seinen Bedarf zurück. Wartend oder abgelehnt: ohne Weiteres. Zugesagt (ein
     * aktives Angebot aus seinem Bedarf): nur, solange kein Verein darauf angefragt hat - zurückgezogene
     * Anfragen zählen nicht und fallen mit dem Angebot weg. Der Anbieter bekommt dann Post, und weil
     * Vereine das Angebot schon sehen konnten, bumpt der Änderungsmarker.
     */
    fun deleteDemand(
        eventId: UUID,
        providerId: UUID,
        offerId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        val offer = !offerOf(eventId, providerId, offerId)
        !KIO.failOn(offer.origin != MaterialOfferOrigin.ORGANIZER.name) { MaterialError.DemandNotChangeable }

        val confirmed = offer.status == MaterialOfferStatus.ACTIVE.name
        if (confirmed) {
            val requested = !MaterialOfferRepo.hasLiveRequests(offerId).orDie()
            !KIO.failOn(requested) { MaterialError.DemandHasRequests }
        }
        !MaterialOfferRepo.delete(offerId).orDie()

        if (confirmed) {
            EventChangeMarker.bump(eventId)
            !notifyProviderOfWithdrawnDemand(eventId, providerId, offer)
        }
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
        !MaterialService.requireAccepted(eventId, providerId)
        !KIO.failOn(offer.status != MaterialOfferStatus.PROPOSED.name) { MaterialError.OfferNotProposed }

        val now = LocalDateTime.now()
        val note = request.note?.trim()?.takeIf { it.isNotEmpty() }
        val decided = !MaterialOfferRepo.update(offerId) {
            if (request.accept) {
                status = MaterialOfferStatus.ACTIVE.name
                request.plannedCount?.let { plannedCount = it }
                request.changeoverMinutes?.let { changeoverMinutes = it }
                priceText = request.priceText?.trim()?.takeIf { it.isNotEmpty() }
                pricePerDay = request.pricePerDay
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
    ): App<Nothing, Unit> = sendLocalized(eventId, key, recipients) { organizerName, eventName, _ ->
        replacements(organizerName, eventName)
    }

    /** Wie [send]; die Ersetzungen kennen die Sprache des Empfängers (für Wörter, die übersetzt werden müssen). */
    internal fun sendLocalized(
        eventId: UUID,
        key: EmailTemplateKey,
        recipients: List<Recipient>,
        replacements: (organizerName: String, eventName: String, language: EmailLanguage) -> List<Pair<EmailTemplatePlaceholder, String>>,
    ): App<Nothing, Unit> = KIO.comprehension {
        val event = !EventRepo.get(eventId).orDie()
        val organizer = event?.organizer
        val organizerRecord = if (organizer == null) null else !OrganizerRepo.get(organizer).orDie()
        val organizerName = organizerRecord?.name ?: "-"

        !recipients.distinctBy { it.email.lowercase() }.traverse { recipient ->
            KIO.comprehension {
                val language = EmailLanguage.fromStored(recipient.language)
                val values = replacements(organizerName, event?.name ?: "-", language).toTypedArray()
                val template = !EmailService.getTemplate(key, language, organizer)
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

    /** Status einer Anfrage in der Sprache des Empfängers - für die Mail an den Anbieter. */
    internal fun requestStatusLabel(status: MaterialRequestStatus, language: EmailLanguage): String = when (language) {
        EmailLanguage.DE -> when (status) {
            MaterialRequestStatus.CONFIRMED -> "bestätigt"
            MaterialRequestStatus.WAITLISTED -> "auf die Warteliste gesetzt"
            MaterialRequestStatus.DECLINED -> "abgelehnt"
            MaterialRequestStatus.REQUESTED -> "wieder offen"
            MaterialRequestStatus.WITHDRAWN -> "zurückgezogen"
        }
        EmailLanguage.EN -> when (status) {
            MaterialRequestStatus.CONFIRMED -> "confirmed"
            MaterialRequestStatus.WAITLISTED -> "put on the waiting list"
            MaterialRequestStatus.DECLINED -> "declined"
            MaterialRequestStatus.REQUESTED -> "open again"
            MaterialRequestStatus.WITHDRAWN -> "withdrawn"
        }
        EmailLanguage.DA -> when (status) {
            MaterialRequestStatus.CONFIRMED -> "bekræftet"
            MaterialRequestStatus.WAITLISTED -> "sat på venteliste"
            MaterialRequestStatus.DECLINED -> "afvist"
            MaterialRequestStatus.REQUESTED -> "åben igen"
            MaterialRequestStatus.WITHDRAWN -> "trukket tilbage"
        }
    }

    /**
     * Der Ausrichter hat an seiner Veranstaltung für den Anbieter über eine Anfrage entschieden (ADR-0142):
     * Der Anbieter erfährt es per Mail, mit Team, Art, Entscheidung und Notiz.
     */
    internal fun notifyProviderOfDecisionByOrganizer(
        eventId: UUID,
        providerId: UUID,
        request: MaterialRequestRecord,
        decision: MaterialDecisionRequest,
    ): App<Nothing, Unit> = KIO.comprehension {
        val provider = !MaterialProviderRepo.get(providerId).orDie()
        val offer = !MaterialOfferRepo.get(request.materialOffer).orDie()
        val type = if (offer == null) null else !MaterialTypeRepo.get(offer.materialType).orDie()
        val ref = !MaterialRequestRepo.registrationRef(request.competitionRegistration).orDie()
        val club = if (ref == null) null else !ClubRepo.getName(ref.club).orDie()
        val competition = if (ref == null) null else !CompetitionRepo.getById(ref.competition).orDie()
        val line = MaterialService.withdrawalLine(
            competition = listOfNotNull(competition?.identifier, competition?.name).joinToString(" ").ifBlank { "?" },
            team = club ?: "?",
            count = request.count,
            type = type?.name ?: "?",
        )
        val recipients = !providerRecipients(providerId)
        sendLocalized(eventId, EmailTemplateKey.MATERIAL_REQUEST_DECIDED_BY_ORGANIZER, recipients) { organizerName, eventName, language ->
            listOf(
                EmailTemplatePlaceholder.SENDER to organizerName,
                EmailTemplatePlaceholder.PROVIDER to (provider?.name ?: "-"),
                EmailTemplatePlaceholder.EVENT to eventName,
                EmailTemplatePlaceholder.DETAILS to details(
                    "$line: ${requestStatusLabel(decision.status, language)}",
                    decision.decisionNote,
                ),
            )
        }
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

    private fun notifyProviderOfWithdrawnDemand(eventId: UUID, providerId: UUID, offer: MaterialOfferRecord): App<Nothing, Unit> =
        KIO.comprehension {
            val provider = !MaterialProviderRepo.get(providerId).orDie()
            val type = !MaterialTypeRepo.get(offer.materialType).orDie()
            val recipients = !providerRecipients(providerId)
            send(eventId, EmailTemplateKey.MATERIAL_DEMAND_WITHDRAWN, recipients) { organizerName, eventName ->
                listOf(
                    EmailTemplatePlaceholder.SENDER to organizerName,
                    EmailTemplatePlaceholder.PROVIDER to (provider?.name ?: "-"),
                    EmailTemplatePlaceholder.EVENT to eventName,
                    EmailTemplatePlaceholder.DETAILS to details(
                        demandLine(offer.plannedCount ?: 0, type?.name ?: "?", offer.requestedCount),
                        offer.priceText,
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
