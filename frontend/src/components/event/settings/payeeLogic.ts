import {BankAccountDto, ContactInformationDto} from '@api/types.gen.ts'

/**
 * Bankverbindung und Kontakt der Rechnungen einer Veranstaltung (⚙ Regattabüro › Kasse).
 *
 * `GET /assignedBankAccount?event=` bzw. `/assignedContact?event=` liefert die eigene Zuordnung der
 * Veranstaltung (`assigned`) und, solange es keine gibt, die geltende Vorgabe des Ausrichters
 * (`inherited`). Ein zweiter Abruf ohne `event` ist damit überflüssig – er verlangt das Recht beim
 * Ausrichter und endete für Konten mit Rolle nur an der Veranstaltung in 403.
 */
export type PayeeState<T> = {
    /** Eigene Zuordnung der Veranstaltung; `null` = keine, `undefined` = noch nicht geladen. */
    own: T | null | undefined
    /** Vorgabe des Ausrichters, die ohne eigene Zuordnung gilt. */
    inherited: T | null
    /** Was die Rechnungen tatsächlich verwenden. */
    effective: T | null
}

/** `dto` fehlt (`null`/`undefined`), solange der Abruf läuft oder fehlschlug. */
export function payeeState<T>(
    dto: {assigned?: T; inherited?: T} | null | undefined,
): PayeeState<T> {
    if (dto === undefined || dto === null) return {own: undefined, inherited: null, effective: null}
    const own = dto.assigned ?? null
    const inherited = own === null ? (dto.inherited ?? null) : null
    return {own, inherited, effective: own ?? inherited}
}

export const bankAccountLabel = (account: BankAccountDto): string =>
    `${account.holder}, ${account.iban}`

export const contactLabel = (contact: ContactInformationDto): string =>
    `${contact.name}, ${contact.email}`

/** Was die Zeile zeigt: Kennung der eigenen Zuordnung (Auswahl) und die Beschriftungen. */
export type PayeeView = {
    /** `null` = keine eigene Zuordnung, `undefined` = noch nicht geladen. */
    ownId: string | null | undefined
    effective: string | null
    inherited: string | null
    /**
     * Ob die Vorgabe des Ausrichters bekannt ist: Der Server liefert sie nur, solange die
     * Veranstaltung keine eigene Zuordnung hat. Sonst darf die Auswahl nicht „keine“ behaupten.
     */
    defaultKnown: boolean
}

export function payeeView<T extends {id: string}>(
    state: PayeeState<T>,
    label: (value: T) => string,
): PayeeView {
    return {
        ownId: state.own === undefined ? undefined : (state.own?.id ?? null),
        effective: state.effective ? label(state.effective) : null,
        inherited: state.inherited ? label(state.inherited) : null,
        defaultKnown: state.own === null,
    }
}
