import {differenceInCalendarDays} from 'date-fns'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

/**
 * Renntag aus Sicht des Vereins: wann die eigenen Boote starten und wie sie abgeschnitten haben.
 * Die öffentlichen Listen kennen alle Boote; „eigen“ ist ein Boot, in dem eine vom Verein
 * gemeldete Person sitzt.
 */

export type RaceDayStage =
    /** Kein Termin bekannt oder noch weit weg: der Block erscheint nicht. */
    | 'far'
    /** Höchstens drei Tage vor dem ersten Tag. */
    | 'soon'
    | 'running'
    | 'over'

export const SOON_DAYS = 3

/** `eventFrom`/`eventTo` sind Kalendertage ohne Uhrzeit; ein Tag ohne Ende gilt als eintägig. */
export const raceDayStage = (
    eventFrom: string | undefined,
    eventTo: string | undefined,
    now: Date,
): RaceDayStage => {
    if (!eventFrom) return 'far'
    const untilStart = differenceInCalendarDays(new Date(eventFrom), now)
    const sinceEnd = differenceInCalendarDays(now, new Date(eventTo ?? eventFrom))
    if (sinceEnd > 0) return 'over'
    if (untilStart <= 0) return 'running'
    return untilStart <= SOON_DAYS ? 'soon' : 'far'
}

type TeamLike = {
    startNumber: number
    deregistered?: boolean
    participants: ReadonlyArray<{participantId: string; firstName: string; lastName: string}>
}

type MatchLike<T extends TeamLike> = {
    matchId: string
    competitionName: string
    roundName?: string | null
    matchName?: string | null
    teams: ReadonlyArray<T>
}

const ownTeams = <T extends TeamLike>(match: MatchLike<T>, own: ReadonlySet<string>): T[] =>
    match.teams.filter(team => team.participants.some(p => own.has(p.participantId)))

const crew = (team: TeamLike): string =>
    team.participants.map(p => `${p.firstName} ${p.lastName}`).join(', ')

export type ClubStart = {
    key: string
    /** Geplante Startzeit; fehlt, solange die Veranstaltung keine vergeben hat. */
    time: string | null
    competition: string
    /** „Vorlauf · Vorlauf 2“ */
    match: string
    crew: string
    startNumber: number
}

/** Die anstehenden Läufe mit eigenen Booten, früheste zuerst; abgemeldete Boote starten nicht. */
export const clubStarts = (
    upcoming: ReadonlyArray<MatchLike<TeamLike> & {scheduledStartTime?: string | null}>,
    own: ReadonlySet<string>,
): ClubStart[] =>
    upcoming
        .flatMap(match =>
            ownTeams(match, own)
                .filter(team => !team.deregistered)
                .map(team => ({
                    key: `${match.matchId}-${team.startNumber}`,
                    time: match.scheduledStartTime ?? null,
                    competition: match.competitionName,
                    match: roundMatchLabel(match.roundName, match.matchName),
                    crew: crew(team),
                    startNumber: team.startNumber,
                })),
        )
        .sort((a, b) => (a.time ?? '9999').localeCompare(b.time ?? '9999'))

export type ClubResult = {
    key: string
    competition: string
    match: string
    crew: string
    /** Platz; fehlt bei „nicht gewertet“, abgemeldet oder solange das Ergebnis aussteht. */
    place: number | null
    time: string | null
    outcome: 'placed' | 'failed' | 'deregistered' | 'pending'
}

type ResultTeam = TeamLike & {place?: number; timeString?: string; failed?: boolean}

/** Die jüngsten Ergebnisse eigener Boote in der Reihenfolge der Liste (neueste zuerst). */
export const clubResults = (
    results: ReadonlyArray<MatchLike<ResultTeam> & {resultPending?: boolean}>,
    own: ReadonlySet<string>,
): ClubResult[] =>
    results.flatMap(match =>
        ownTeams(match, own).map(team => {
            const outcome = team.deregistered
                ? ('deregistered' as const)
                : match.resultPending
                  ? ('pending' as const)
                  : team.failed
                    ? ('failed' as const)
                    : team.place !== undefined
                      ? ('placed' as const)
                      : ('pending' as const)
            return {
                key: `${match.matchId}-${team.startNumber}`,
                competition: match.competitionName,
                match: roundMatchLabel(match.roundName, match.matchName),
                crew: crew(team),
                place: outcome === 'placed' ? (team.place ?? null) : null,
                time: outcome === 'placed' ? (team.timeString ?? null) : null,
                outcome,
            }
        }),
    )
