package de.lambda9.ready2race.backend.app.email.entity

enum class EmailTemplatePlaceholder {
    RECIPIENT,
    SENDER,
    LINK,
    EVENT,
    CLUB,
    PARTICIPANTS,
    COMPETITIONS,
    DATE,

    /** Name des Materialanbieters (Mails der Materialvermietung, ADR-0142). */
    PROVIDER,

    /** Sprachneutrale Einzelheiten: Zeilen wie „8 × C4x+“ und die Notiz der Gegenseite. */
    DETAILS;

    val key get() = "##${name.lowercase()}##"
}