/**
 * Entscheidungen des Blocks „Meldungen fixieren". Die Meldungsnummern-Regel (Leihboote bekommen ihre
 * Bootsnummer, neue Runden die Meldungsnummer als Startnummer) steht seit ADR-0119 in ⚙ Meldungen;
 * die Fixierung wendet sie nur an.
 */

/**
 * Der Hinweis auf schon angelegte Läufe (Meldungen darin behalten ihre Nummer, Läufe ihre Regel,
 * Angleichen nur über Runde löschen/neu anlegen) steht nur, wenn es Läufe gibt. Solange deren
 * Anzahl nicht geladen ist, steht er vorsichtshalber da.
 */
export const showExistingMatchesHint = (matchCount: number | null): boolean =>
    matchCount === null || matchCount > 0
