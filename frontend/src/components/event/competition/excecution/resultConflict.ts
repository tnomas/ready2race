import {CompetitionMatchTeamDto} from '@api/types.gen.ts'

/**
 * Zwei Leute am selben Ergebnis (Befund N-18 vom 21.12.2026): Der Server lehnt ein Speichern ab,
 * wenn am Lauf inzwischen ein anderes Ergebnis steht als das, auf dem die Eingabe beruht. Der
 * Dialog bleibt dann mit der eigenen Eingabe offen und zeigt, was jetzt am Lauf steht.
 */

/** Der Fehlercode, an dem die Oberfläche den veralteten Stand erkennt. */
export const RESULT_CHANGED = 'EXECUTION_MATCH_RESULT_CHANGED'

export const isResultChanged = (error: unknown): boolean =>
    typeof error === 'object' &&
    error !== null &&
    (error as {errorCode?: unknown}).errorCode === RESULT_CHANGED

export type StandingRow = {
    startNumber: number | undefined
    /** Platz, Zeit oder der Grund ohne Wertung; `undefined`, solange das Boot kein Ergebnis hat. */
    place: number | undefined
    time: string | undefined
    failedReason: string | undefined
    failed: boolean
}

type TeamLike = Pick<
    CompetitionMatchTeamDto,
    'startNumber' | 'place' | 'timeString' | 'failed' | 'failedReason' | 'deregistered'
>

/** Was am Lauf steht, je Boot in Startnummern-Reihenfolge - ohne abgemeldete Boote. */
export function standingOf(teams: TeamLike[]): StandingRow[] {
    return teams
        .filter(team => !team.deregistered)
        .map(team => ({
            startNumber: team.startNumber ?? undefined,
            place: team.failed ? undefined : (team.place ?? undefined),
            time: team.failed ? undefined : (team.timeString ?? undefined),
            failedReason: team.failed ? (team.failedReason ?? undefined) : undefined,
            failed: team.failed === true,
        }))
        .sort(
            (a, b) =>
                (a.startNumber ?? Number.MAX_SAFE_INTEGER) -
                (b.startNumber ?? Number.MAX_SAFE_INTEGER),
        )
}
