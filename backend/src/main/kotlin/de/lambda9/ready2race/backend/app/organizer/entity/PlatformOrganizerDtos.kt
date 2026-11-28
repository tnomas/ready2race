package de.lambda9.ready2race.backend.app.organizer.entity

import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.emailPattern
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.maxLength
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.StringValidators.pattern
import java.util.UUID

/** Ein Ausrichter zur Auswahl (Umschalter, Gruppierung, Wurzel): Kennung, Name, Kurzadresse. */
data class OrganizerOptionDto(
    val id: UUID,
    val name: String,
    val shortName: String,
)

/** Ein Ausrichter in der Plattform-Liste, mit seinem Zustand (ADR-0127). */
data class OrganizerOverviewDto(
    val id: UUID,
    val name: String,
    val shortName: String,
    /** Alle Veranstaltungen des Ausrichters, veröffentlicht oder nicht. */
    val eventCount: Int,
    val publishedEventCount: Int,
    /** Konten mit der Rolle „Leitung des Ausrichters“ (oder einer Kopie davon) bei ihm. */
    val leads: List<OrganizerLeadDto>,
    /** Offene Einladungen in diese Rolle bei ihm. */
    val pendingLeadInvitations: Int,
)

data class OrganizerLeadDto(
    val userId: UUID,
    val firstname: String,
    val lastname: String,
    val email: String,
)

/** Einladung der ersten Leitung an eine Adresse; hat sie schon ein Konto, bestätigt es die Einladung. */
data class OrganizerLeadInvitationRequest(
    val email: String,
    val firstname: String,
    val lastname: String,
    val language: EmailLanguage,
    val callbackUrl: String,
)

/**
 * Ausrichter anlegen (Betreiber, Festlegung 3): Name, Kurzadresse, wahlweise die erste Leitung (bestehendes
 * Konto **oder** Einladung) und wahlweise der Ausrichter, dessen Vorlagen und Kataloge kopiert werden
 * (Festlegung 5; Umfang in `OrganizerTemplateCopy`).
 */
data class CreateOrganizerRequest(
    val name: String,
    val shortName: String,
    val leadUserId: UUID?,
    val leadInvitation: OrganizerLeadInvitationRequest?,
    /** Start als Kopie der Vorlagen dieses Ausrichters; `null` = leer. */
    val copyFrom: UUID? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::name validate notBlank,
        this::name validate maxLength(200),
        this::shortName validate pattern(organizerShortNamePattern),
        this::shortName validate maxLength(60),
        if (leadUserId != null && leadInvitation != null) {
            ValidationResult.Invalid.Message { "either leadUserId or leadInvitation, not both" }
        } else ValidationResult.Valid,
        leadInvitation?.let {
            ValidationResult.allOf(
                it::email validate pattern(emailPattern),
                it::firstname validate notBlank,
                it::lastname validate notBlank,
                it::callbackUrl validate notBlank,
            )
        } ?: ValidationResult.Valid,
    )

    companion object {
        val example
            get() = CreateOrganizerRequest(
                name = "Ruderclub Beispiel e. V.",
                shortName = "rc-beispiel",
                leadUserId = null,
                leadInvitation = OrganizerLeadInvitationRequest(
                    email = "leitung@rc-beispiel.de",
                    firstname = "Erika",
                    lastname = "Muster",
                    language = EmailLanguage.DE,
                    callbackUrl = "https://example.com/invitation/",
                ),
            )
    }
}

/** Name und Kurzadresse eines Ausrichters aus der Plattform-Liste ändern. */
data class UpdatePlatformOrganizerRequest(
    val name: String,
    val shortName: String,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::name validate notBlank,
        this::name validate maxLength(200),
        this::shortName validate pattern(organizerShortNamePattern),
        this::shortName validate maxLength(60),
    )

    companion object {
        val example get() = UpdatePlatformOrganizerRequest(name = "Ruderclub Beispiel e. V.", shortName = "rc-beispiel")
    }
}
