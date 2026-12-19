/**
 * Dauern lesbar machen – die eine Stelle dafür (Designsprache, Abschnitt „Sprache“).
 *
 * Gemeint sind verstrichene oder verbleibende Zeiten („Läuft · 35 min“, „Überfällig · 5 Std.“,
 * „+35 Tage“), nicht geplante Dauern eines Programmpunkts: die bleiben Minuten, weil man sie in
 * Minuten eingibt und vergleicht.
 *
 * - unter 90 Minuten: Minuten
 * - bis unter 48 Stunden: Stunden
 * - ab 48 Stunden: Tage
 *
 * Stunden und Tage sind gerundet, nicht abgeschnitten: Aus 100 Minuten werden „2 Std.“, nicht
 * „1 Std.“ – die Angabe soll die Größenordnung treffen, genau ist sie in dieser Einheit ohnehin
 * nicht mehr.
 */

export type DurationUnit = 'minutes' | 'hours' | 'days'

export type HumanDuration = {unit: DurationUnit; count: number}

export const MINUTES_LIMIT = 90
export const HOURS_LIMIT = 48 * 60

const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 24 * 60

/**
 * Einheit und Zahl für eine Dauer in Minuten. Negatives und Unlesbares (NaN, unendlich) wird zu
 * 0 Minuten: Eine Dauer „seit“ kann nicht negativ sein, und „NaN min“ ist keine Auskunft.
 */
export const humanDuration = (minutes: number): HumanDuration => {
    const safe = Number.isFinite(minutes) ? Math.max(0, minutes) : 0
    if (safe < MINUTES_LIMIT) return {unit: 'minutes', count: Math.round(safe)}
    if (safe < HOURS_LIMIT) return {unit: 'hours', count: Math.round(safe / MINUTES_PER_HOUR)}
    return {unit: 'days', count: Math.round(safe / MINUTES_PER_DAY)}
}

/** Übersetzungsschlüssel je Einheit; die Texte stehen in `common.duration.*` (de/en/da). */
export const DURATION_KEYS = {
    minutes: 'common.duration.minutes',
    hours: 'common.duration.hours',
    days: 'common.duration.days',
} as const satisfies Record<DurationUnit, string>

type DurationKey = (typeof DURATION_KEYS)[DurationUnit]

/**
 * Die Dauer als Text in der Sprache von [t], z. B. „35 min“, „5 Std.“, „35 Tage“.
 *
 * In Übersetzungstexten steht dafür das Format `{{minutes, humanDuration}}` (angemeldet in
 * `i18n/config.ts`); diese Funktion ist für Stellen, die den Text selbst zusammensetzen.
 */
export const formatHumanDuration = (
    t: (key: DurationKey, values: {count: number}) => string,
    minutes: number,
): string => {
    const {unit, count} = humanDuration(minutes)
    return t(DURATION_KEYS[unit], {count})
}
