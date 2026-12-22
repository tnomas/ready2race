package de.lambda9.ready2race.backend.app.email.entity

enum class EmailTemplateKey {
    USER_REGISTRATION,
    USER_INVITATION,
    USER_RESET_PASSWORD,
    EVENT_REGISTRATION_CONFIRMATION,
    EVENT_REGISTRATION_INVOICE,
    PARTICIPANT_CHALLENGE_REGISTERED,
    CERTIFICATE_OF_PARTICIPATION_PARTICIPANT,
    CLUB_REPRESENTATIVE_APPROVAL_REQUESTED,
    COMPETITION_REGISTRATION_EDITED,
    MATERIAL_REQUEST_WITHDRAWN,

    // Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142): Einladung und Bedarf an den
    // Anbieter, Antwort und Entscheidung an den Ausrichter.
    MATERIAL_INVITATION,
    MATERIAL_INVITATION_ACCEPTED,
    MATERIAL_INVITATION_DECLINED,
    MATERIAL_DEMAND,
    MATERIAL_DEMAND_ACCEPTED,
    MATERIAL_DEMAND_DECLINED,

    /** Der Ausrichter zieht einen zugesagten Bedarf zurück; geht an den Anbieter. */
    MATERIAL_DEMAND_WITHDRAWN,

    /** Der Ausrichter hat an seiner Veranstaltung für den Anbieter über eine Anfrage entschieden. */
    MATERIAL_REQUEST_DECIDED_BY_ORGANIZER,

    /** Der Kontakt eines vom Ausrichter angelegten Anbieters übernimmt ihn mit seinem Konto (Konto-Mail). */
    MATERIAL_PROVIDER_CLAIM,

    PARTICIPANT_ACCOUNT_LINK,
}