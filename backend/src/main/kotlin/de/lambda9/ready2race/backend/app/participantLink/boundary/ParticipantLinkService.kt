package de.lambda9.ready2race.backend.app.participantLink.boundary

import de.lambda9.ready2race.backend.afterNow
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.club.control.ClubRepo
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplatePlaceholder
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.participantLink.control.ParticipantAccountInvitationRepo
import de.lambda9.ready2race.backend.app.participantLink.control.ParticipantAccountLinkRepo
import de.lambda9.ready2race.backend.app.participantLink.entity.*
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantAccountInvitationRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantAccountLinkRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_ACCOUNT_LINK
import de.lambda9.ready2race.backend.security.RandomUtilities
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID
import kotlin.time.Duration.Companion.days

/**
 * Die freiwillige Verbindung einer Person (Eintrag ihres Vereins) mit einem Konto (ADR-0129).
 *
 * - Verbinden kann nur das Konto selbst: Es öffnet den Einladungslink angemeldet und bestätigt. Der Link
 *   allein verbindet nichts. Die Selbstregistrierung verbindet ausdrücklich, weil Konto und Person dort im
 *   selben Schritt von der Person selbst entstehen.
 * - Der Verein lädt ein und löst, sieht aber nur den Zustand ([ParticipantLinkState]), nie das Konto. Der
 *   Einladungsweg schaut nie nach, ob es zur Adresse ein Konto gibt.
 * - Die Verbindung öffnet „Mein Event“ der Person ohne Code (`MyEventService.getMyEventLinked`), sonst nichts.
 */
object ParticipantLinkService {

    private val invitationLifeTime = 7.days

    /** Die Person im Stammverein [clubId]; Gastvereine verbinden nicht. */
    private fun homeParticipant(clubId: UUID, participantId: UUID): App<ParticipantLinkError, ParticipantRecord> =
        KIO.comprehension {
            val participant = !ParticipantRepo.get(participantId).orDie()
                .onNullFail { ParticipantLinkError.ParticipantNotFound }
            if (participant.club == clubId) KIO.ok(participant) else KIO.fail(ParticipantLinkError.ParticipantNotFound)
        }

    fun status(
        clubId: UUID,
        participantId: UUID,
    ): App<ParticipantLinkError, ApiResponse.Dto<ParticipantLinkStatusDto>> = KIO.comprehension {
        !homeParticipant(clubId, participantId)
        val active = !ParticipantAccountLinkRepo.active(participantId).orDie()
        val invitation = if (active == null) !ParticipantAccountInvitationRepo.validFor(participantId).orDie() else null
        val released = if (active == null && invitation == null) !ParticipantAccountLinkRepo.lastReleased(participantId).orDie() else null
        val dto = when {
            active != null -> ParticipantLinkStatusDto(ParticipantLinkState.LINKED, active.createdAt, null, null)
            invitation != null -> ParticipantLinkStatusDto(
                ParticipantLinkState.INVITED, invitation.createdAt, invitation.email, invitation.expiresAt,
            )
            released != null -> ParticipantLinkStatusDto(ParticipantLinkState.RELEASED, released.releasedAt, null, null)
            else -> ParticipantLinkStatusDto(ParticipantLinkState.NONE, null, null, null)
        }
        KIO.ok(ApiResponse.Dto(dto))
    }

    /**
     * Lädt die Person an die Adresse ein, die der Verein an ihr eingetragen hat; ein zweiter Aufruf ersetzt
     * Token und Ablauf („Erneut senden“). Bewusst ohne jede Abfrage nach Konten: Antwort und Laufzeit sind
     * dieselben, ob es zur Adresse ein Konto gibt oder nicht.
     */
    fun invite(
        clubId: UUID,
        participantId: UUID,
        request: ParticipantLinkInviteRequest,
        userId: UUID,
    ): App<ParticipantLinkError, ApiResponse.NoData> = KIO.comprehension {
        val participant = !homeParticipant(clubId, participantId)
        val email = participant.email?.trim()?.takeIf { it.isNotEmpty() }
            ?: return@comprehension KIO.fail(ParticipantLinkError.EmailMissing)
        val active = !ParticipantAccountLinkRepo.active(participantId).orDie()
        if (active != null) {
            return@comprehension KIO.fail(ParticipantLinkError.AlreadyLinked)
        }

        val token = RandomUtilities.token()
        val now = LocalDateTime.now()
        !ParticipantAccountInvitationRepo.upsert(
            ParticipantAccountInvitationRecord(
                participant = participantId,
                token = token,
                email = email,
                expiresAt = invitationLifeTime.afterNow(),
                createdAt = now,
                createdBy = userId,
            )
        ).orDie()

        val clubName = !ClubRepo.getName(clubId).orDie()
        val (template, sender) = !EmailService.accountMail(EmailTemplateKey.PARTICIPANT_ACCOUNT_LINK, request.language)
        val content = template.toContent(
            EmailTemplatePlaceholder.RECIPIENT to "${participant.firstname} ${participant.lastname}",
            EmailTemplatePlaceholder.CLUB to (clubName ?: ""),
            EmailTemplatePlaceholder.LINK to request.callbackUrl + token,
        )
        !EmailService.enqueue(recipient = email, content = content, sender = sender)
        noData
    }

    /** Was hinter dem Link steht: Person und Verein. Nur angemeldet; Unbekanntes und Abgelaufenes gleich. */
    fun preview(token: String): App<ParticipantLinkError, ApiResponse.Dto<ParticipantLinkInvitationDto>> =
        KIO.comprehension {
            val invitation = !ParticipantAccountInvitationRepo.validByToken(token).orDie()
                .onNullFail { ParticipantLinkError.NotFound }
            val participant = !ParticipantRepo.get(invitation.participant).orDie()
                .onNullFail { ParticipantLinkError.NotFound }
            val clubName = !ClubRepo.getName(participant.club).orDie()
            KIO.ok(
                ApiResponse.Dto(
                    ParticipantLinkInvitationDto(
                        firstname = participant.firstname,
                        lastname = participant.lastname,
                        clubName = clubName ?: "",
                        expiresAt = invitation.expiresAt,
                    )
                )
            )
        }

    /** Das angemeldete Konto bestätigt die Einladung: erst jetzt entsteht die Verbindung. */
    fun confirm(token: String, appUser: UUID): App<ParticipantLinkError, ApiResponse.NoData> = KIO.comprehension {
        val invitation = !ParticipantAccountInvitationRepo.validByToken(token).orDie()
            .onNullFail { ParticipantLinkError.NotFound }
        val participant = !ParticipantRepo.get(invitation.participant).orDie()
            .onNullFail { ParticipantLinkError.NotFound }
        !link(participant, appUser, ParticipantLinkOrigin.INVITATION)
        !ParticipantAccountInvitationRepo.delete(participant.id).orDie()
        noData
    }

    /**
     * Verbindet [participant] mit [appUser]. Vorab geprüft, damit der Normalfall eine klare Antwort bekommt;
     * die Teil-Unique-Indizes fangen den Wettlauf zweier Bestätigungen (409 statt 500).
     */
    fun link(
        participant: ParticipantRecord,
        appUser: UUID,
        origin: ParticipantLinkOrigin,
    ): App<ParticipantLinkError, Unit> = KIO.comprehension {
        val active = !ParticipantAccountLinkRepo.active(participant.id).orDie()
        if (active != null) {
            return@comprehension KIO.fail(ParticipantLinkError.AlreadyLinked)
        }
        val linkedInClub = !ParticipantAccountLinkRepo.activeInClub(appUser, participant.club).orDie()
        if (linkedInClub) {
            return@comprehension KIO.fail(ParticipantLinkError.AccountAlreadyLinkedInClub)
        }
        val result = !ParticipantAccountLinkRepo.create(
            ParticipantAccountLinkRecord(
                id = UUID.randomUUID(),
                participant = participant.id,
                club = participant.club,
                appUser = appUser,
                origin = origin.name,
                createdAt = LocalDateTime.now(),
                createdBy = appUser,
            )
        ).orDie()
        when (result) {
            ParticipantAccountLinkRepo.Insert.OK -> KIO.unit
            ParticipantAccountLinkRepo.Insert.PARTICIPANT_TAKEN -> KIO.fail(ParticipantLinkError.AlreadyLinked)
            ParticipantAccountLinkRepo.Insert.ACCOUNT_TAKEN_IN_CLUB -> KIO.fail(ParticipantLinkError.AccountAlreadyLinkedInClub)
        }
    }

    /** Der Verein löst die Verbindung und zieht eine offene Einladung zurück; ohne beides ändert sich nichts. */
    fun releaseByClub(clubId: UUID, participantId: UUID, userId: UUID): App<ParticipantLinkError, ApiResponse.NoData> =
        KIO.comprehension {
            !homeParticipant(clubId, participantId)
            !ParticipantAccountLinkRepo.release(participantId, userId).orDie()
            !ParticipantAccountInvitationRepo.delete(participantId).orDie()
            noData
        }

    /** Das Konto löst eine eigene Verbindung. */
    fun releaseOwn(participantId: UUID, appUser: UUID): App<ParticipantLinkError, ApiResponse.NoData> =
        KIO.comprehension {
            val released = !ParticipantAccountLinkRepo.release(participantId, appUser, appUser).orDie()
            if (released == 0) KIO.fail(ParticipantLinkError.NotFound) else noData
        }

    /** „Meine Personen“: Person, Verein, seit wann, und wo „Mein Event“ etwas zeigt. */
    fun ownLinks(appUser: UUID): App<Nothing, ApiResponse.ListDto<OwnParticipantLinkDto>> = KIO.comprehension {
        val rows = !ParticipantAccountLinkRepo.ownLinks(appUser).orDie()
        val ids = rows.map { it[PARTICIPANT.ID]!! }
        val events = !ParticipantAccountLinkRepo.publishedEventsOf(ids).orDie()
        KIO.ok(
            ApiResponse.ListDto(
                rows.map { row ->
                    val id = row[PARTICIPANT.ID]!!
                    OwnParticipantLinkDto(
                        participantId = id,
                        firstname = row[PARTICIPANT.FIRSTNAME]!!,
                        lastname = row[PARTICIPANT.LASTNAME]!!,
                        clubId = row[CLUB.ID]!!,
                        clubName = row[CLUB.NAME]!!,
                        linkedAt = row[PARTICIPANT_ACCOUNT_LINK.CREATED_AT]!!,
                        events = events.filter { it.participant == id }
                            .map { OwnParticipantLinkEventDto(it.eventId, it.name, it.firstDay, it.lastDay) },
                    )
                }
            )
        )
    }

    fun deleteExpiredInvitations(): App<Nothing, Int> = ParticipantAccountInvitationRepo.deleteExpired().orDie()
}
