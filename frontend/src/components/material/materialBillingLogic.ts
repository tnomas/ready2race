/**
 * Der Betrag je Stück und Tag am Angebot (ADR-0142, Stufe 4). Er ist nur für den Abrechnungs-Export da;
 * die Preisangabe für die Vereine bleibt freier Text. Eingegeben wird er mit Komma oder Punkt.
 */

/** Höchstens zwei Nachkommastellen, Komma oder Punkt, nichts Negatives. Leer ist erlaubt. */
export const AMOUNT_PATTERN = /^\s*\d{1,8}([.,]\d{1,2})?\s*$/

/** Der eingegebene Betrag als Zahl; `undefined`, wenn das Feld leer ist oder keinen Betrag trägt. */
export function parseAmount(text: string | undefined | null): number | undefined {
    if (text == null || text.trim() === '' || !AMOUNT_PATTERN.test(text)) return undefined
    return Number(text.trim().replace(',', '.'))
}

/** Der gespeicherte Betrag für das Eingabefeld, in der Schreibweise der Sprache. */
export function amountToInput(amount: number | undefined | null, language: string): string {
    if (amount == null) return ''
    const text = amount.toFixed(2)
    return language.startsWith('en') ? text : text.replace('.', ',')
}
