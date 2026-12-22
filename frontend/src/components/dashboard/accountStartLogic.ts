/**
 * Was ein Konto nach der Anmeldung zuerst sieht. Ein Konto ohne Verwaltungsaufgabe (Athletin,
 * Elternteil, frisch registriert) hat in der Veranstaltungsliste der Verwaltung nichts zu tun:
 * Es landet auf der Übersicht, die ihm sagt, was es tun kann.
 */

export type AccountFacts = {
    /** Irgendein Leserecht auf Veranstaltungen (auch nur für den eigenen Verein). */
    readsEvents: boolean
    /** Das Konto gehört zu einem Verein. */
    hasClub: boolean
    /** Das Konto gehört zu einem Materialanbieter. */
    hasMaterialProvider: boolean
    /** Leserecht auf alle Veranstaltungen (Regattabüro, Leitung) statt nur für den eigenen Verein. */
    readsAllEvents?: boolean
}

/**
 * Konto, das nur für seinen Verein arbeitet (meldet ein- bis zweimal im Jahr): Es sieht keine
 * Veranstaltung von innen außer der eigenen Meldung.
 */
export const isClubAccount = (facts: AccountFacts): boolean =>
    facts.hasClub && !facts.hasMaterialProvider && !facts.readsAllEvents

/**
 * - `working`: hat eine Aufgabe in der Verwaltung (Regattabüro, Verein, Anbieter …).
 * - `personal`: angemeldet ohne Aufgabe – für „Mein Event“, eigene Einsätze und das eigene Konto.
 */
export type AccountKind = 'working' | 'personal'

export const accountKind = (facts: AccountFacts): AccountKind =>
    facts.readsEvents || facts.hasClub || facts.hasMaterialProvider ? 'working' : 'personal'

/**
 * Ob die Übersicht „Meine Aufgaben“ und „Meine Schichten“ auch leer zeigt. Wer in der Verwaltung
 * arbeitet, kann beides jederzeit bekommen und soll die leere Kachel als Auskunft lesen. Ein Verein
 * oder ein Konto ohne Aufgabe bekommt sie fast nie: Dort stehen die Kacheln nur, wenn es etwas gibt
 * (ein eingeteilter Helfer ohne Leserecht sieht seine Schichten also weiter).
 */
export const showsEmptyOwnWork = (facts: AccountFacts): boolean =>
    accountKind(facts) === 'working' && !isClubAccount(facts)

/** Ob eine der beiden Kacheln steht: `count` ist `undefined`, solange nichts geladen ist. */
export const showsOwnWorkWidget = (showEmpty: boolean, count: number | undefined): boolean =>
    showEmpty || (count !== undefined && count > 0)

/**
 * Wohin die Startadresse `/` ein angemeldetes Konto führt: mit Aufgabe in die zuletzt geöffnete
 * Veranstaltung bzw. die Liste (ADR-0112), ohne Aufgabe und als Verein auf die Übersicht.
 */
export type StartTarget = {to: 'dashboard'} | {to: 'event'; eventId: string} | {to: 'events'}

export const startTarget = (facts: AccountFacts, lastEventId: string | null): StartTarget => {
    if (accountKind(facts) === 'personal') return {to: 'dashboard'}
    // Vereine landen auf ihrer Übersicht: Dort steht, wo sie gemeldet sind und was offen ist. Die
    // alphabetische Veranstaltungsliste der Verwaltung sagt ihnen das nicht.
    if (isClubAccount(facts)) return {to: 'dashboard'}
    return lastEventId !== null ? {to: 'event', eventId: lastEventId} : {to: 'events'}
}
