package de.lambda9.ready2race.backend.app.material.boundary

import de.lambda9.ready2race.backend.afterNow
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplatePlaceholder
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialProviderClaimRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderByOrganizerRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderClaimDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderClaimSendRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderMergePreviewDto
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.EventHasMaterialProviderRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialProviderClaimRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialProviderRecord
import de.lambda9.ready2race.backend.security.RandomUtilities
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID
import kotlin.time.Duration.Companion.days

/**
 * Neuer Anbieter durch den Ausrichter (ADR-0142, Stufe 4): Der Ausrichter legt an seiner Veranstaltung einen
 * Anbieter an, den es auf der Plattform noch nicht gibt, und vertritt ihn, bis der Kontakt ihn mit seinem
 * Konto übernommen hat. Bis dahin sehen den Anbieter nur dieser Ausrichter und die Betreiber.
 *
 * Die Übernahme folgt dem Muster der Verbindung Person-Konto (ADR-0129): ein Link mit Ablauf an die
 * Kontaktadresse, und erst das angemeldete Konto bestätigt. Der Weg fragt nie nach Konten - Antwort und
 * Laufzeit sind dieselben, ob es zur Adresse ein Konto gibt oder nicht.
 *
 * Die Mail mit dem Link ist eine Konto-Mail, keine Mail der Veranstaltung: Der Anbieter gehört der Plattform
 * und bleibt, wenn die Veranstaltung endet. Sie geht deshalb unmittelbar über [EmailService.enqueue]
 * (`EventMailGateTest`), mit Vorlage und Absender des Ausrichters.
 */
object MaterialProviderClaimService {

    /** So lange gilt der Link; die Mailvorlage nennt dieselbe Frist. */
    private val claimLifeTime = 14.days

    fun createByOrganizer(
        eventId: UUID,
        request: MaterialProviderByOrganizerRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.Created> = KIO.comprehension {
        val event = !EventRepo.get(eventId).orDie().onNullFail { MaterialError.EventNotFound }
        val organizer = event.organizer!!
        val name = request.name.trim()
        // Einen Anbieter, den der Ausrichter sieht, lädt er ein, statt ihn ein zweites Mal anzulegen.
        val nameTaken = !MaterialProviderRepo.existsByName(name, organizer = organizer).orDie()
        !KIO.failOn(nameTaken) { MaterialError.ProviderNameTaken }

        val now = LocalDateTime.now()
        val providerId = !MaterialProviderRepo.create(
            MaterialProviderRecord(
                id = UUID.randomUUID(),
                name = name,
                contactName = request.contactName?.trim()?.takeIf { it.isNotEmpty() },
                contactEmail = request.contactEmail.trim(),
                contactPhone = request.contactPhone?.trim()?.takeIf { it.isNotEmpty() },
                createdByOrganizer = organizer,
                createdAt = now,
                createdBy = userId,
                updatedAt = now,
                updatedBy = userId,
            )
        ).orDie()

        // Der Ausrichter vertritt den Anbieter: Die Einladung gilt sofort, er legt Angebote selbst an.
        !EventHasMaterialProviderRepo.create(
            EventHasMaterialProviderRecord(
                event = eventId,
                materialProvider = providerId,
                requestsClosed = false,
                status = MaterialInvitationStatus.ACCEPTED.name,
                message = request.message?.trim()?.takeIf { it.isNotEmpty() },
                respondedAt = now,
                respondedBy = userId,
                createdAt = now,
                createdBy = userId,
                updatedAt = now,
                updatedBy = userId,
            )
        ).orDie()

        // Aus einer Testveranstaltung geht nichts nach draußen (ADR-0135); den Link schickt der Ausrichter
        // später von einer echten Veranstaltung.
        if (event.test != true) {
            !sendClaim(providerId, name, request.contactName, request.contactEmail.trim(), organizer, event.name, request.callbackUrl, request.language, userId)
        }
        KIO.ok(ApiResponse.Created(providerId))
    }

    /** „Link erneut senden“: nur für den eigenen, noch nicht übernommenen Anbieter an dieser Veranstaltung. */
    fun resend(
        eventId: UUID,
        providerId: UUID,
        request: MaterialProviderClaimSendRequest,
        userId: UUID,
    ): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        val (event, provider) = !represented(eventId, providerId)
        !KIO.failOn(event.test == true) { MaterialError.ProviderClaimInTestEvent }
        val corrected = request.contactEmail?.trim()?.takeIf { it.isNotEmpty() }
        val email = corrected
            ?: provider.contactEmail?.trim()?.takeIf { it.isNotEmpty() }
            ?: return@comprehension KIO.fail(MaterialError.ProviderContactMissing)
        if (corrected != null && corrected != provider.contactEmail) {
            !MaterialProviderRepo.update(providerId) {
                contactEmail = corrected
                updatedAt = LocalDateTime.now()
                updatedBy = userId
            }.orDie()
        }

        !sendClaim(providerId, provider.name, provider.contactName, email, event.organizer!!, event.name, request.callbackUrl, request.language, userId)
        noData
    }

    /** „Link zurückziehen“: Der verschickte Link gilt nicht mehr, der Ausrichter vertritt den Anbieter weiter. */
    fun withdraw(eventId: UUID, providerId: UUID): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        !represented(eventId, providerId)
        !MaterialProviderClaimRepo.delete(providerId).orDie()
        noData
    }

    /** Veranstaltung und Anbieter, sofern ihr Ausrichter ihn angelegt hat und noch vertritt. */
    private fun represented(eventId: UUID, providerId: UUID): App<MaterialError, Pair<EventRecord, MaterialProviderRecord>> =
        KIO.comprehension {
            val event = !EventRepo.get(eventId).orDie().onNullFail { MaterialError.EventNotFound }
            !EventHasMaterialProviderRepo.get(eventId, providerId).orDie().onNullFail { MaterialError.NotInvited }
            val provider = !MaterialProviderRepo.get(providerId).orDie().onNullFail { MaterialError.ProviderNotFound }
            !KIO.failOn(provider.createdByOrganizer != event.organizer || provider.confirmedAt != null) { MaterialError.ProviderClaimed }
            KIO.ok(event to provider)
        }

    /** Stündlich: abgelaufene Links samt Adresse wegräumen. */
    fun deleteExpired(): App<Nothing, Int> = MaterialProviderClaimRepo.deleteExpired().orDie()

    private fun sendClaim(
        providerId: UUID,
        providerName: String,
        contactName: String?,
        email: String,
        organizer: UUID,
        eventName: String,
        callbackUrl: String,
        language: EmailLanguage,
        userId: UUID,
    ): App<Nothing, Unit> = KIO.comprehension {
        val token = RandomUtilities.token()
        !MaterialProviderClaimRepo.upsert(
            MaterialProviderClaimRecord(
                materialProvider = providerId,
                token = token,
                email = email,
                expiresAt = claimLifeTime.afterNow(),
                createdAt = LocalDateTime.now(),
                createdBy = userId,
            )
        ).orDie()

        val organizerName = (!OrganizerRepo.get(organizer).orDie())?.name ?: "-"
        val (template, sender) = !EmailService.accountMail(EmailTemplateKey.MATERIAL_PROVIDER_CLAIM, language, organizer)
        val content = template.toContent(
            EmailTemplatePlaceholder.RECIPIENT to (contactName?.trim()?.takeIf { it.isNotEmpty() } ?: providerName),
            EmailTemplatePlaceholder.SENDER to organizerName,
            EmailTemplatePlaceholder.PROVIDER to providerName,
            EmailTemplatePlaceholder.EVENT to eventName,
            EmailTemplatePlaceholder.LINK to callbackUrl + token,
        )
        !EmailService.enqueue(recipient = email, content = content, sender = sender)
        KIO.unit
    }

    /** Was hinter dem Link steht. Nur angemeldet; Unbekanntes und Abgelaufenes antworten gleich. */
    fun preview(token: String): App<MaterialError, ApiResponse.Dto<MaterialProviderClaimDto>> = KIO.comprehension {
        val claim = !MaterialProviderClaimRepo.validByToken(token).orDie().onNullFail { MaterialError.ProviderClaimNotFound }
        val provider = !MaterialProviderRepo.get(claim.materialProvider).orDie().onNullFail { MaterialError.ProviderClaimNotFound }
        val organizer = provider.createdByOrganizer?.let { !OrganizerRepo.get(it).orDie() }
        KIO.ok(ApiResponse.Dto(MaterialProviderClaimDto(provider.name, organizer?.name, claim.expiresAt)))
    }

    /**
     * Das angemeldete Konto übernimmt den Anbieter: Es wird ihm zugeordnet und bekommt die systemverwaltete
     * Rolle „Materialanbieter“ (ADR-0110), der Anbieter gilt als bestätigt und ist ab jetzt für alle
     * Ausrichter sichtbar. Der Link ist danach verbraucht.
     */
    fun confirm(token: String, appUser: UUID): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        !KIO.failOn(appUser == SYSTEM_USER) { MaterialError.ProviderClaimNotFound }
        val claim = !MaterialProviderClaimRepo.validByToken(token).orDie().onNullFail { MaterialError.ProviderClaimNotFound }
        val provider = !MaterialProviderRepo.get(claim.materialProvider).orDie().onNullFail { MaterialError.ProviderClaimNotFound }
        val account = !AppUserRepo.get(appUser).orDie().onNullFail { MaterialError.ProviderClaimNotFound }
        // Ein Konto gehört zu höchstens einem Anbieter; wer schon einen führt, lässt den Betreiber zusammenführen.
        !KIO.failOn(account.materialProvider != null && account.materialProvider != provider.id) { MaterialError.AccountHasProvider }
        // Der Link gilt einmal: Von zwei gleichzeitigen Bestätigungen löscht ihn nur eine.
        val consumed = !MaterialProviderClaimRepo.consume(token).orDie()
        !KIO.failOn(consumed != 1) { MaterialError.ProviderClaimNotFound }
        !confirmProvider(provider.id, appUser)
        !AppUserService.attachClaimedMaterialProvider(appUser, provider.id)
        noData
    }

    /**
     * Macht einen vom Ausrichter angelegten Anbieter für alle sichtbar; bei jedem anderen ändert sich nichts.
     * Der Name muss dann unter den sichtbaren eindeutig sein, ein offener Übernahme-Link erlischt.
     */
    fun confirmProvider(providerId: UUID, userId: UUID): App<MaterialError, Unit> = KIO.comprehension {
        val provider = !MaterialProviderRepo.get(providerId).orDie().onNullFail { MaterialError.ProviderNotFound }
        if (provider.createdByOrganizer != null && provider.confirmedAt == null) {
            val nameTaken = !MaterialProviderRepo.existsByName(provider.name, excludingId = providerId).orDie()
            !KIO.failOn(nameTaken) { MaterialError.ProviderNameTaken }
            !MaterialProviderRepo.update(providerId) {
                confirmedAt = LocalDateTime.now()
                updatedAt = LocalDateTime.now()
                updatedBy = userId
            }.orDie()
            !MaterialProviderClaimRepo.delete(providerId).orDie()
        }
        KIO.unit
    }

    private fun MaterialProviderRecord.unconfirmed() = createdByOrganizer != null && confirmedAt == null

    /**
     * Gilt das Ziel nach dem Zusammenführen als bestätigt? Ja, sobald die Quelle mehr mitbringt als denselben
     * vertretenden Ausrichter: ein Konto, einen Anbieter des Betreibers oder den eines anderen Ausrichters -
     * sonst hinge dessen Veranstaltung an einem Anbieter, den er nicht sehen darf.
     */
    private fun confirmsTarget(source: MaterialProviderRecord, target: MaterialProviderRecord, sourceHasAccounts: Boolean): Boolean =
        target.unconfirmed() &&
            (sourceHasAccounts || !source.unconfirmed() || source.createdByOrganizer != target.createdByOrganizer)

    /** Was beim Zusammenführen wandert und was es verhindert ([MaterialProviderMergePreviewDto]). */
    fun mergePreview(source: UUID, target: UUID): App<MaterialError, ApiResponse.Dto<MaterialProviderMergePreviewDto>> = KIO.comprehension {
        !KIO.failOn(source == target) { MaterialError.MergeSameProvider }
        val from = !MaterialProviderRepo.get(source).orDie().onNullFail { MaterialError.ProviderNotFound }
        val into = !MaterialProviderRepo.get(target).orDie().onNullFail { MaterialError.ProviderNotFound }
        val counts = !MaterialProviderRepo.mergeCounts(source).orDie()
        val openClaim = !MaterialProviderClaimRepo.hasOpen(source).orDie()
        val sharedEvents = !MaterialProviderRepo.sharedEvents(source, target).orDie()
        val clashingItems = !MaterialProviderRepo.clashingItems(source, target).orDie()
        KIO.ok(
            ApiResponse.Dto(
                MaterialProviderMergePreviewDto(
                    sourceName = from.name,
                    targetName = into.name,
                    items = counts.items,
                    accounts = counts.accounts,
                    events = counts.events,
                    offers = counts.offers,
                    requests = counts.requests,
                    materialTypes = counts.materialTypes,
                    openClaim = openClaim,
                    confirmsTarget = confirmsTarget(from, into, counts.accounts > 0),
                    sharedEvents = sharedEvents,
                    clashingItems = clashingItems,
                )
            )
        )
    }

    /**
     * Betreiber führen zwei Anbieter zusammen: [source] geht in [target] auf - Stücke, Konten, Einladungen
     * samt Angeboten und Anfragen, eigene Materialarten. Was sich nicht eindeutig zusammenlegen lässt,
     * bricht mit 409 ab, statt still einen Stand zu verwerfen: beide an derselben Veranstaltung eingeladen,
     * oder Stücke gleicher Art und Nummer bei beiden.
     */
    fun merge(source: UUID, target: UUID, userId: UUID): App<MaterialError, ApiResponse.NoData> = KIO.comprehension {
        !KIO.failOn(source == target) { MaterialError.MergeSameProvider }
        !MaterialProviderRepo.lockForMerge(source, target).orDie()
        val from = !MaterialProviderRepo.get(source).orDie().onNullFail { MaterialError.ProviderNotFound }
        val into = !MaterialProviderRepo.get(target).orDie().onNullFail { MaterialError.ProviderNotFound }
        val shared = !MaterialProviderRepo.sharedEvents(source, target).orDie()
        !KIO.failOn(shared.isNotEmpty()) { MaterialError.MergeSharedEvent }
        val clashing = !MaterialProviderRepo.clashingItems(source, target).orDie()
        !KIO.failOn(clashing.isNotEmpty()) { MaterialError.MergeItemClash }

        val events = !EventHasMaterialProviderRepo.eventIdsForProvider(source).orDie()
        val sourceHasAccounts = !MaterialProviderRepo.hasUsers(source).orDie()
        !MaterialProviderRepo.moveEverything(source, target).orDie()
        // Erst die Quelle löschen: Trägt sie denselben Namen, stünde sie der Bestätigung des Ziels im Weg.
        !MaterialProviderRepo.delete(source).orDie()
        !MaterialProviderRepo.update(target) {
            contactName = contactName ?: from.contactName
            contactEmail = contactEmail ?: from.contactEmail
            contactPhone = contactPhone ?: from.contactPhone
            note = mergedNote(into.note, from)
            updatedAt = LocalDateTime.now()
            updatedBy = userId
        }.orDie()
        if (confirmsTarget(from, into, sourceHasAccounts)) {
            !confirmProvider(target, userId)
        }
        // Der Name des Anbieters steht an Angeboten und Zuteilungen der Anzeigen.
        events.forEach { EventChangeMarker.bump(it) }
        noData
    }

    /** Name, Kontakt und Notiz des aufgegangenen Anbieters stehen danach in der Notiz des Ziels. */
    internal fun mergedNote(note: String?, from: MaterialProviderRecord): String =
        listOfNotNull(
            note?.takeIf { it.isNotBlank() },
            "Zusammengeführt mit: " + listOfNotNull(from.name, from.contactName, from.contactEmail, from.contactPhone, from.note)
                .filter { it.isNotBlank() }
                .joinToString(" · "),
        ).joinToString("\n")
}
