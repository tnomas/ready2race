package de.lambda9.ready2race.backend.app.participantLink.entity

import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.UUID

/** Herkunft einer Verbindung; steht so in `participant_account_link.origin`. */
enum class ParticipantLinkOrigin { INVITATION, SELF_REGISTRATION, MIGRATION }

/** Was der Verein an der Person sieht (ADR-0129) - nie Daten des Kontos. */
enum class ParticipantLinkState { NONE, INVITED, LINKED, RELEASED }

data class ParticipantLinkStatusDto(
    val state: ParticipantLinkState,
    /** Seit wann der Zustand gilt (eingeladen, verbunden, gelöst); bei NONE leer. */
    val since: LocalDateTime?,
    /** Nur bei INVITED: die Adresse, die der Verein an der Person eingetragen hatte, und der Ablauf. */
    val invitedEmail: String?,
    val expiresAt: LocalDateTime?,
)

data class ParticipantLinkInviteRequest(
    val callbackUrl: String,
    val language: EmailLanguage,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = ParticipantLinkInviteRequest(
            callbackUrl = "https://ready2race.info/personLink/",
            language = EmailLanguage.DE,
        )
    }
}

/** Vorschau hinter dem Einladungslink: wen das Konto mit sich verbände. */
data class ParticipantLinkInvitationDto(
    val firstname: String,
    val lastname: String,
    val clubName: String,
    val expiresAt: LocalDateTime,
)

data class OwnParticipantLinkEventDto(
    val eventId: UUID,
    val name: String,
    /**
     * Erster und letzter Veranstaltungstag, damit „Mein Event“ die laufende Veranstaltung nach oben
     * stellen und vergangene zurücknehmen kann; `null`, solange die Veranstaltung keine Tage hat.
     */
    val firstEventDay: LocalDate? = null,
    val lastEventDay: LocalDate? = null,
)

/** Eine Verbindung des eigenen Kontos: Person, Verein und wo „Mein Event“ etwas zeigt. */
data class OwnParticipantLinkDto(
    val participantId: UUID,
    val firstname: String,
    val lastname: String,
    val clubId: UUID,
    val clubName: String,
    val linkedAt: LocalDateTime,
    /** Veröffentlichte Veranstaltungen, in denen die Person startet (Meldung oder Ummeldung, wie Mein Event). */
    val events: List<OwnParticipantLinkEventDto>,
)
