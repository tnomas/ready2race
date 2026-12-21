import {quickJumpMatchRank} from '@utils/navigation/quickJump'
import type {LiveDashboardMatchState} from '@api/types.gen.ts'
import type {ResultsTab, ResultsTabSearchValue} from '../../pages/results/resultsTab.ts'

/**
 * Entscheidungen der öffentlichen Ergebnisseite, die ohne Rendering prüfbar sein sollen: was auf
 * einer Lauf-Karte steht (Uhrzeit, Vereine, Sieger), wie die Live-Liste gegliedert und durchsucht
 * wird und mit welchem Reiter die Seite am Wettkampftag öffnet.
 */

const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()

/**
 * Wie viel Datum eine Startzeit braucht. Am Wettkampftag selbst reicht die Uhrzeit – das Datum
 * auf jeder Karte ist dann Rauschen und bricht auf dem Telefon um. An jedem anderen Tag gehört
 * der Tag dazu, sonst liest sich „10:30“ wie heute.
 */
export const startTimeDetail = (startTime: Date, now: Date): 'time' | 'dayAndTime' =>
    sameDay(startTime, now) ? 'time' : 'dayAndTime'

type TeamClubs = {
    clubName?: string | null
    clubsShort?: string | null
    clubsFull?: string | null
    deregistered?: boolean
}

/**
 * Die Vereine eines Laufs für die Karte: jeder Verein einmal, in Startreihenfolge, abgemeldete
 * Boote nicht. Mehr als [max] werden als Rest gezählt – die Karte bleibt zweizeilig.
 */
export const clubsOnCard = (
    teams: readonly TeamClubs[],
    max = 3,
): {names: string[]; more: number} => {
    const names: string[] = []
    for (const team of teams) {
        if (team.deregistered === true) continue
        const name = (team.clubsShort ?? team.clubName ?? team.clubsFull ?? '').trim()
        if (name !== '' && !names.includes(name)) names.push(name)
    }
    return {names: names.slice(0, max), more: Math.max(0, names.length - max)}
}

type ResultTeam = TeamClubs & {
    place?: number | null
    categoryPlace?: number | null
    ratingCategory?: {id: string; name: string; sortOrder?: number | null} | null
    timeString?: string | null
    failed?: boolean
}

export type CardWinner = {
    /** Name der Wertungskategorie; `null`, wenn der Lauf keine Kategorien trennt. */
    category: string | null
    club: string
    time: string | null
}

/**
 * Wer gewonnen hat – die Antwort, für die sonst jede Karte geöffnet werden müsste. Gewertet wird
 * wie im Dialog: je Wertungskategorie der erste Platz (`categoryPlace`, ohne Kategorien der Platz
 * des Laufs). Ausgeschiedene und abgemeldete Boote gewinnen nicht; teilen sich zwei den ersten
 * Platz, stehen beide da.
 */
export const cardWinners = (teams: readonly ResultTeam[]): CardWinner[] => {
    const withCategories = teams.some(team => team.ratingCategory != null)
    return teams
        .filter(
            team =>
                team.failed !== true &&
                team.deregistered !== true &&
                (team.categoryPlace ?? team.place) === 1,
        )
        .slice()
        .sort(
            (a, b) =>
                (a.ratingCategory?.sortOrder ?? Number.MAX_SAFE_INTEGER) -
                (b.ratingCategory?.sortOrder ?? Number.MAX_SAFE_INTEGER),
        )
        .map(team => ({
            category: withCategories ? (team.ratingCategory?.name ?? null) : null,
            club: (team.clubsShort ?? team.clubName ?? team.clubsFull ?? '').trim(),
            time: team.timeString?.trim() || null,
        }))
        .filter(winner => winner.club !== '')
}

type LiveEntry = {status: {state: LiveDashboardMatchState}}

/** Was am Wasser gerade passiert: aufgerufen, unterwegs, im Ziel erwartet oder in Klärung. */
const NOW_STATES: readonly LiveDashboardMatchState[] = [
    'PREPARING',
    'RUNNING',
    'AWAITING_FINISH',
    'CLARIFICATION',
]

/**
 * Die Live-Liste in zwei Abschnitten: „Jetzt“ und „Als Nächstes“. Die Reihenfolge innerhalb der
 * Abschnitte bleibt die des Servers (Ablaufreihenfolge).
 */
export const liveSections = <T extends LiveEntry>(
    matches: readonly T[],
): {now: T[]; next: T[]} => ({
    now: matches.filter(match => NOW_STATES.includes(match.status.state)),
    next: matches.filter(match => !NOW_STATES.includes(match.status.state)),
})

type SearchableMatch = {
    name?: string | null
    competitionName?: string | null
    categoryName?: string | null
    roundName?: string | null
    matchName?: string | null
    teams: readonly {
        teamName?: string | null
        clubName?: string | null
        clubsShort?: string | null
        clubsFull?: string | null
        participants: readonly {firstName: string; lastName: string}[]
    }[]
}

/**
 * Trifft die Suche diesen Lauf? Durchsucht wird, wonach Zuschauer fragen: Wettkampf, Runde,
 * Verein und die Namen an Bord („Wann fährt mein Kind?“). Eine leere Suche trifft alles.
 */
export const matchesLiveQuery = (match: SearchableMatch, query: string): boolean => {
    if (query.trim() === '') return true
    const fields: (string | null | undefined)[] = [
        match.name,
        match.competitionName,
        match.categoryName,
        match.roundName,
        match.matchName,
    ]
    for (const team of match.teams) {
        fields.push(team.teamName, team.clubName, team.clubsShort, team.clubsFull)
        for (const person of team.participants) {
            fields.push(`${person.firstName} ${person.lastName}`)
        }
    }
    return quickJumpMatchRank(query, fields) !== null
}

/**
 * Der Reiter, mit dem die Seite öffnet. Ein ausdrücklicher `?tab=` gewinnt immer (QR-Aushänge).
 * Ohne ihn zeigt die Seite am Wettkampftag „Live“ – wer am Ufer steht, fragt zuerst, was gerade
 * läuft –, an jedem anderen Tag die Ergebnisse.
 */
export const openingResultsTab = (
    fromSearch: ResultsTabSearchValue | undefined,
    event: {firstEventDay?: string | null; lastEventDay?: string | null} | null,
    now: Date,
): ResultsTab => {
    if (fromSearch === 'live' || fromSearch === 'schedule' || fromSearch === 'my-event') {
        return fromSearch
    }
    if (fromSearch === 'results' || event === null || !event.firstEventDay) {
        return 'latest-results'
    }
    const dayOf = (value: string) => {
        const date = new Date(value)
        return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    }
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const first = dayOf(event.firstEventDay)
    const last = dayOf(event.lastEventDay ?? event.firstEventDay)
    return today >= first && today <= last ? 'live' : 'latest-results'
}

/**
 * Die Startzeit einer Karte als Text: am selben Tag „10:30“, sonst „Sa., 15.08., 10:30“. Die
 * Uhrzeit kommt fertig formatiert herein (`format.time` der Sprache), der Tag aus `Intl`.
 */
export const startTimeLabel = (
    startTime: Date,
    now: Date,
    language: string,
    time: string,
): string => {
    if (startTimeDetail(startTime, now) === 'time') return time
    const day = new Intl.DateTimeFormat(language, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    }).format(startTime)
    return `${day}, ${time}`
}
