import {OfficialTimeDto, TimingTeamDto} from '@api/types.gen.ts'

/**
 * „Start nachtragen“ und die Gruppierung der Leitstand-Ergebnisse nach Lauf (Befunde N-9 und N-10
 * vom 21.12.2026): reine Logik, damit sie ohne Oberfläche prüfbar bleibt.
 */

export type ResultRowLike = {
    competitionMatchTeam: string
    team: TimingTeamDto | undefined
    official: OfficialTimeDto | undefined
}

export type MatchGroup<R extends ResultRowLike> = {
    /** Kennung des Laufs; `null` für Boote ohne Lauf-Angabe (etwa nach dem Entfernen eines Teams). */
    matchId: string | null
    competitionName: string | undefined
    matchName: string | undefined
    /** Ist-Start des Laufs, wie er am Steg oder von der Zeitnahme festgehalten wurde. */
    matchStartedAt: string | undefined
    rows: R[]
}

/**
 * Zeilen nach Lauf bündeln. Die Reihenfolge der Läufe ist die ihres ersten Boots in der Liste (der
 * Server liefert sie in Programmreihenfolge), innerhalb eines Laufs nach Startnummer.
 */
export function groupByMatch<R extends ResultRowLike>(rows: R[]): MatchGroup<R>[] {
    const groups = new Map<string, MatchGroup<R>>()
    for (const row of rows) {
        const matchId = row.team?.competitionMatch ?? null
        const key = matchId ?? ''
        let group = groups.get(key)
        if (group === undefined) {
            group = {
                matchId,
                competitionName: row.team?.competitionName ?? undefined,
                matchName: row.team?.matchName ?? undefined,
                matchStartedAt: row.team?.matchStartedAt ?? undefined,
                rows: [],
            }
            groups.set(key, group)
        }
        group.rows.push(row)
    }
    for (const group of groups.values()) {
        group.rows.sort(
            (a, b) =>
                (a.team?.startNumber ?? Number.MAX_SAFE_INTEGER) -
                (b.team?.startNumber ?? Number.MAX_SAFE_INTEGER),
        )
    }
    // Boote ohne Lauf-Angabe ans Ende: sie sind die Ausnahme, nicht der Einstieg.
    return [...groups.values()].sort(
        (a, b) => Number(a.matchId === null) - Number(b.matchId === null),
    )
}

export type MissingStart = {
    /** Boote ohne Startzeit (und ohne DNS: wer nicht gestartet ist, braucht keine). */
    withoutStart: number
    /** Davon Boote, die schon eine Zielzeit haben - ihnen fehlt nur der Start zur Zeit. */
    finishedWithoutStart: number
    /** Früheste Zielzeit dieser Boote: Der Start muss davor liegen. */
    earliestFinishMillis: number | undefined
}

/**
 * Fehlt einem Lauf der Start? Angeboten wird das Nachtragen, sobald ein Boot im Ziel ist, dem der
 * Start fehlt - vorher ist ein fehlender Start der Normalfall (der Lauf ist noch nicht gestartet).
 */
export function missingStart(rows: ResultRowLike[]): MissingStart {
    const without = rows.filter(
        row => row.official?.startMillis === undefined && row.official?.resultStatus !== 'DNS',
    )
    const finished = without.filter(row => row.official?.finishMillis !== undefined)
    const finishes = finished
        .map(row => row.official?.finishMillis)
        .filter((millis): millis is number => millis !== undefined)
    return {
        withoutStart: without.length,
        finishedWithoutStart: finished.length,
        earliestFinishMillis: finishes.length > 0 ? Math.min(...finishes) : undefined,
    }
}

const CLOCK = /^(\d{1,2}):(\d{2}):(\d{2})(?:[.,](\d{1,3}))?$/

/**
 * Eine Uhrzeit `HH:MM:SS[.d[d[d]]]` am Tag von [dayMillis] als Epoch-Millis, in der Zone des Geräts
 * - derselben, in der der Leitstand Start und Ziel anzeigt. `null` bei allem, was keine Uhrzeit ist.
 */
export function parseClockOnDay(input: string, dayMillis: number): number | null {
    const match = CLOCK.exec(input.trim())
    if (match === null) return null
    const [, hh, mm, ss, fraction = '0'] = match
    const hours = Number(hh)
    const minutes = Number(mm)
    const seconds = Number(ss)
    if (hours > 23 || minutes > 59 || seconds > 59) return null
    const day = new Date(dayMillis)
    return new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        hours,
        minutes,
        seconds,
        Number(fraction.padEnd(3, '0')),
    ).getTime()
}

/** Uhrzeit auf Hundertstel (`14:03:27.45`) - die Eingabeform von „Start nachtragen“. */
export function formatClock(millis: number): string {
    const date = new Date(millis)
    const two = (value: number) => String(value).padStart(2, '0')
    const hundredths = Math.floor(date.getMilliseconds() / 10)
    return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}.${two(hundredths)}`
}

export type ManualStartProblem = 'INVALID' | 'IN_FUTURE' | 'AFTER_FINISH'

/** Was an der eingegebenen Startzeit nicht stimmt; `null`, wenn sie gesendet werden kann. */
export function manualStartProblem(
    startMillis: number | null,
    nowMillis: number,
    earliestFinishMillis: number | undefined,
): ManualStartProblem | null {
    if (startMillis === null) return 'INVALID'
    if (startMillis > nowMillis) return 'IN_FUTURE'
    if (earliestFinishMillis !== undefined && startMillis >= earliestFinishMillis) {
        return 'AFTER_FINISH'
    }
    return null
}
