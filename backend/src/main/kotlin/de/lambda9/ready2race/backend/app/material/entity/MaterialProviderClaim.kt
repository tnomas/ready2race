package de.lambda9.ready2race.backend.app.material.entity

import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.emailPattern
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.StringValidators.pattern
import java.time.LocalDateTime
import java.util.UUID

/**
 * Der Ausrichter legt an seiner Veranstaltung einen Anbieter an, den es auf der Plattform noch nicht gibt
 * (ADR-0142, Stufe 4). Der Kontakt bekommt einen Link, über den er den Anbieter mit seinem Konto übernimmt;
 * bis dahin vertritt ihn der Ausrichter, und nur er und die Betreiber sehen den Anbieter.
 */
class MaterialProviderByOrganizerRequest(
    val name: String,
    val contactName: String?,
    val contactEmail: String,
    val contactPhone: String?,
    /** Text des Ausrichters zur Einladung, wie bei einer Einladung eines bekannten Anbieters. */
    val message: String?,
    val callbackUrl: String,
    val language: EmailLanguage,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::name validate notBlank,
        this::contactEmail validate pattern(emailPattern),
    )

    companion object {
        val example get() = MaterialProviderByOrganizerRequest(
            name = "Ruderwerkstatt",
            contactName = "Erika Muster",
            contactEmail = "werkstatt@example.org",
            contactPhone = null,
            message = "Wir brauchen zehn Gig-Vierer für die Regatta.",
            callbackUrl = "https://ready2race.info/materialProviderClaim/",
            language = EmailLanguage.DE,
        )
    }
}

/**
 * „Link erneut senden“: neues Token, neue Laufzeit, neue Mail. [contactEmail] berichtigt dabei die
 * Kontaktadresse (Tippfehler beim Anlegen); fehlt sie, geht der Link an die hinterlegte.
 */
class MaterialProviderClaimSendRequest(
    val callbackUrl: String,
    val language: EmailLanguage,
    val contactEmail: String?,
) : Validatable {
    override fun validate(): ValidationResult = this::contactEmail validate pattern(emailPattern)

    companion object {
        val example get() = MaterialProviderClaimSendRequest(
            callbackUrl = "https://ready2race.info/materialProviderClaim/",
            language = EmailLanguage.DE,
            contactEmail = null,
        )
    }
}

/** Was hinter dem Übernahme-Link steht: welchen Anbieter das angemeldete Konto übernähme. */
data class MaterialProviderClaimDto(
    val providerName: String,
    /** Der Ausrichter, der den Anbieter angelegt hat. */
    val organizerName: String?,
    val expiresAt: LocalDateTime,
)

/** Betreiber führen zwei Anbieter zusammen: Der Anbieter im Pfad geht in [into] auf. */
class MaterialProviderMergeRequest(
    val into: UUID,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = MaterialProviderMergeRequest(into = UUID.randomUUID())
    }
}

/**
 * Was beim Zusammenführen wandert und was es verhindert - die Rückfrage der Oberfläche liest es vorher.
 * Mit [sharedEvents] oder [clashingItems] bricht das Zusammenführen mit 409 ab.
 */
data class MaterialProviderMergePreviewDto(
    val sourceName: String,
    val targetName: String,
    val items: Int,
    val accounts: Int,
    val events: Int,
    val offers: Int,
    val requests: Int,
    val materialTypes: Int,
    /** An den Kontakt des Anbieters ist ein Übernahme-Link unterwegs, der mit dem Zusammenführen erlischt. */
    val openClaim: Boolean,
    /** Das Ziel vertritt noch ein Ausrichter; mit dem Zusammenführen gilt es als bestätigt und ist für alle sichtbar. */
    val confirmsTarget: Boolean,
    /** Veranstaltungen, zu denen beide eingeladen sind. */
    val sharedEvents: List<String>,
    /** Stücke gleicher Materialart und Nummer bei beiden, etwa „C4x+ Nr. 3“. */
    val clashingItems: List<String>,
)
