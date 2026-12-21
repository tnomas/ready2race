/**
 * Die zuletzt an diesem Gerät beendeten Läufe des Schiedsrichter-Dashboards (ADR-0138): Ein
 * beendeter Lauf verlässt die Ansicht, der Rückweg „Wieder öffnen“ braucht deshalb einen Ort. Die
 * Liste lebt im Sitzungsspeicher des Browsers, damit sie ein Neuladen am Steg übersteht.
 */
export type FinishedEntry = {
    matchId: string
    /** „12 · JM4x · Vorlauf · Lauf 1“ - wie der Lauf auf der Karte hieß. */
    label: string
    finishedAtMillis: number
    /** Warum „Wieder öffnen“ abgelehnt wurde; dann steht statt des Knopfs die Erklärung. */
    blocked?: 'NEXT_ROUND' | 'OFFICE'
}

/** So viele Läufe bleiben stehen: der eben beendete und die zwei davor. */
export const KEEP_ENTRIES = 3
/** Danach verschwindet ein Eintrag: Der Rückweg am Steg ist für das Versehen gedacht. */
export const KEEP_MILLIS = 30 * 60 * 1000

export function withFinished(
    entries: FinishedEntry[],
    entry: FinishedEntry,
    nowMillis: number,
): FinishedEntry[] {
    return current([entry, ...entries.filter(other => other.matchId !== entry.matchId)], nowMillis)
}

export function withoutFinished(entries: FinishedEntry[], matchId: string): FinishedEntry[] {
    return entries.filter(entry => entry.matchId !== matchId)
}

export function withBlocked(
    entries: FinishedEntry[],
    matchId: string,
    blocked: NonNullable<FinishedEntry['blocked']>,
): FinishedEntry[] {
    return entries.map(entry => (entry.matchId === matchId ? {...entry, blocked} : entry))
}

/** Was jetzt noch gezeigt wird: jüngste zuerst, höchstens [KEEP_ENTRIES], nicht älter als [KEEP_MILLIS]. */
export function current(entries: FinishedEntry[], nowMillis: number): FinishedEntry[] {
    return entries
        .filter(entry => nowMillis - entry.finishedAtMillis < KEEP_MILLIS)
        .sort((a, b) => b.finishedAtMillis - a.finishedAtMillis)
        .slice(0, KEEP_ENTRIES)
}

const storageKey = (eventId: string) => `liveDashboard.lastFinished.${eventId}`

export function readFinished(eventId: string, nowMillis: number): FinishedEntry[] {
    try {
        const raw = sessionStorage.getItem(storageKey(eventId))
        if (raw === null) return []
        const parsed: unknown = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return current(
            parsed.filter(
                (entry): entry is FinishedEntry =>
                    typeof entry === 'object' &&
                    entry !== null &&
                    typeof (entry as FinishedEntry).matchId === 'string' &&
                    typeof (entry as FinishedEntry).label === 'string' &&
                    typeof (entry as FinishedEntry).finishedAtMillis === 'number',
            ),
            nowMillis,
        )
    } catch {
        return []
    }
}

export function writeFinished(eventId: string, entries: FinishedEntry[]): void {
    try {
        sessionStorage.setItem(storageKey(eventId), JSON.stringify(entries))
    } catch {
        // Ohne Sitzungsspeicher (privater Modus, voll) bleibt die Liste für diese Seite bestehen.
    }
}

/** Welche Ablehnung des Servers „Wieder öffnen“ dauerhaft ausschließt. */
export function blockedReason(errorCode: string | undefined): FinishedEntry['blocked'] {
    if (errorCode === 'EXECUTION_MATCH_RESULTS_LOCKED') return 'NEXT_ROUND'
    if (errorCode === 'LIVE_DASHBOARD_FINISH_RESERVED_FOR_OFFICE') return 'OFFICE'
    return undefined
}
