package de.lambda9.ready2race.backend.app.material.entity

/**
 * Zustand eines Angebots (ADR-0142). `PROPOSED` ist ein Bedarf des Ausrichters, der auf die Zusage des
 * Anbieters wartet; Vereine sehen und fragen nur `ACTIVE` an. `DECLINED` bleibt mit der Notiz des
 * Anbieters stehen und lässt sich neu stellen.
 */
enum class MaterialOfferStatus {
    PROPOSED,
    ACTIVE,
    DECLINED,
}

/**
 * Wer an der Veranstaltung gehandelt hat (ADR-0142): Anfragen entscheiden, Stücke zuteilen und die Vergabe
 * schließen darf der Anbieter und, an seiner Veranstaltung, der Ausrichter. Die Oberfläche nennt die Seite,
 * keinen Namen.
 */
enum class MaterialParty {
    PROVIDER,
    ORGANIZER,
}

/** Wer das Angebot angelegt hat: der Anbieter selbst oder der Ausrichter als Bedarf. */
enum class MaterialOfferOrigin {
    PROVIDER,
    ORGANIZER,
}
