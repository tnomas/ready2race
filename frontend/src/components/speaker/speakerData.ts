import {roundMatchLabel} from '@utils/roundMatchLabel.ts'
import {
    LatestMatchResultInfo,
    MaterialForTeamDto,
    MatchResultTeamInfo,
    RunningMatchInfo,
    UpcomingCompetitionMatchInfo,
} from '@api/types.gen.ts'

export type SpeakerStatus = 'UPCOMING' | 'RUNNING' | 'FINISHED'

export type SpeakerParticipant = {
    participantId: string
    firstName: string
    lastName: string
    namedRole?: string | null
    year?: number | null
    gender?: string | null
    externalClubName?: string | null
}

/**
 * Die Vereinszeile eines Boots am Sprecherplatz: die Vereinskette der Crew (`clubsFull`), nur ohne
 * sie der Verein aus `clubName`. Bis zum 21.11.2026 stand der meldende Verein vorn und ein
 * vereinsgemischtes Boot hieß nur „Kieler Ruderverein“ (Befund R-34) – der meldende Verein wird
 * nirgends angezeigt.
 */
export const speakerClubLine = (team: Pick<SpeakerTeam, 'clubName' | 'clubsFull'>): string | null =>
    team.clubsFull || team.clubName || null

export type SpeakerTeam = {
    teamId: string
    teamName?: string | null
    startNumber?: number | null
    clubName?: string | null
    /** full club names of the crew - a composite crew rows for more than one club */
    clubsFull?: string | null
    /** Gesamtplatz im Lauf */
    place?: number
    /** Name der Wertungskategorie des Boots; null, wenn es keine hat */
    ratingCategory?: string | null
    /** Platz innerhalb der Wertungskategorie - die Zahl, die die Ergebnisliste zeigt */
    categoryPlace?: number | null
    timeString?: string | null
    failed?: boolean
    failedReason?: string | null
    deregistered?: boolean
    deregisteredReason?: string | null
    participants: SpeakerParticipant[]
    /** the effective material item of this team in this match; null without a confirmed boat request */
    material?: MaterialForTeamDto | null
}

export type SpeakerMatch = {
    matchId: string
    status: SpeakerStatus
    /** null for schedule placeholders (a break has no competition) */
    competitionId?: string | null
    competitionName: string
    categoryName?: string | null
    roundName?: string | null
    matchName?: string | null
    startTime?: Date
    updatedAt?: Date
    executionOrder?: number
    elapsedMinutes?: number | null
    /** the schedule slot was cancelled - the race stays listed so the crews still see it */
    cancelled?: boolean
    /** round not drawn yet: matchId points at the setup round and teams is empty */
    pendingRound?: boolean
    /**
     * Gegen den Lauf läuft ein Einspruch der Schiedsrichter ("in Klärung"). Nur das Flag -
     * die Begründung ist eine interne Notiz und erreicht das Board bewusst nie. Läuft der
     * Einspruch gegen einen unbeendeten Lauf, kommt er über includeClarification im
     * Running-Feed mit; beendete strittige Läufe tragen das Flag im Ergebnis-Feed.
     */
    clarification?: boolean
    /**
     * Beendet mit Ergebnis, aber noch nicht öffentlich freigegeben (ADR-0122). Der Sprecher sieht die
     * Plätze (READ RESULT GLOBAL); die Kennzeichnung verhindert, dass ein unbestätigtes Ergebnis
     * angesagt wird wie ein freigegebenes.
     */
    awaitingRelease?: boolean
    /**
     * Der Lauf ist an den Start gerufen, aber noch nicht unterwegs (`state === 'PREPARING'` aus
     * der einen Zustandsableitung im Backend). Er kommt über den Running-Feed, ist aber nicht
     * „● Live" - bis zum 13.11.2026 stand er genau so da.
     */
    preparing?: boolean
    teams: SpeakerTeam[]
}

const parseDate = (value: string | null | undefined): Date | undefined => {
    if (!value) return undefined
    const date = new Date(value)
    return isNaN(date.getTime()) ? undefined : date
}

const fromUpcoming = (match: UpcomingCompetitionMatchInfo): SpeakerMatch => ({
    matchId: match.matchId,
    status: 'UPCOMING',
    competitionId: match.competitionId,
    // breaks and other schedule items carry their label in `name`
    competitionName: match.competitionName || match.name || '',
    categoryName: match.categoryName,
    roundName: match.roundName,
    matchName: match.matchName,
    startTime: parseDate(match.scheduledStartTime),
    executionOrder: match.executionOrder,
    cancelled: match.cancelled,
    pendingRound: match.pendingRound,
    teams: match.teams.map(team => ({
        teamId: team.teamId,
        teamName: team.teamName,
        startNumber: team.startNumber,
        clubName: team.clubName,
        clubsFull: team.clubsFull,
        participants: team.participants,
        material: team.material,
        // Schon in der Startliste (Befund R-35): die Moderation sagt die Kategorie vor dem Lauf an.
        ratingCategory: team.ratingCategory?.name ?? null,
    })),
})

const fromRunning = (match: RunningMatchInfo): SpeakerMatch => ({
    matchId: match.matchId,
    status: 'RUNNING',
    competitionId: match.competitionId,
    competitionName: match.competitionName,
    categoryName: match.categoryName,
    roundName: match.roundName,
    matchName: match.matchName,
    startTime: parseDate(match.startTime),
    executionOrder: match.executionOrder,
    elapsedMinutes: match.elapsedMinutes,
    clarification: match.clarification ?? undefined,
    preparing: match.state === 'PREPARING',
    teams: match.teams.map(team => ({
        teamId: team.teamId,
        teamName: team.teamName,
        startNumber: team.startNumber,
        clubName: team.clubName,
        clubsFull: team.clubsFull,
        timeString: team.timeString,
        failed: team.failed,
        failedReason: team.failedReason,
        participants: team.participants,
        material: team.material,
        // Schon in der Startliste (Befund R-35): die Moderation sagt die Kategorie vor dem Lauf an.
        ratingCategory: team.ratingCategory?.name ?? null,
    })),
})

const fromResultTeam = (team: MatchResultTeamInfo): SpeakerTeam => ({
    teamId: team.teamId,
    teamName: team.teamName,
    startNumber: team.startNumber,
    clubName: team.clubName,
    clubsFull: team.clubsFull,
    place: team.place,
    ratingCategory: team.ratingCategory?.name ?? null,
    categoryPlace: team.categoryPlace ?? null,
    timeString: team.timeString,
    failed: team.failed,
    failedReason: team.failedReason,
    deregistered: team.deregistered,
    deregisteredReason: team.deregisteredReason,
    participants: team.participants,
    material: team.material,
})

const fromResult = (match: LatestMatchResultInfo): SpeakerMatch => ({
    matchId: match.matchId,
    status: 'FINISHED',
    competitionId: match.competitionId,
    competitionName: match.competitionName,
    categoryName: match.categoryName,
    roundName: match.roundName,
    matchName: match.matchName,
    startTime: parseDate(match.startTime),
    updatedAt: parseDate(match.updatedAt),
    clarification: match.clarification ?? undefined,
    awaitingRelease: match.awaitingRelease ?? undefined,
    teams: match.teams.map(fromResultTeam),
})

// Running beats finished beats upcoming when the same match shows up in more than one feed
export const mergeSpeakerMatches = (
    upcoming: UpcomingCompetitionMatchInfo[],
    running: RunningMatchInfo[],
    results: LatestMatchResultInfo[],
): SpeakerMatch[] => {
    const byId = new Map<string, SpeakerMatch>()
    upcoming.forEach(match => byId.set(match.matchId, fromUpcoming(match)))
    results.forEach(match => byId.set(match.matchId, fromResult(match)))
    running.forEach(match => byId.set(match.matchId, fromRunning(match)))
    return [...byId.values()].sort(compareByStartTime)
}

export const compareByStartTime = (a: SpeakerMatch, b: SpeakerMatch): number => {
    if (a.startTime && b.startTime) return a.startTime.getTime() - b.startTime.getTime()
    if (a.startTime) return -1
    if (b.startTime) return 1
    return (a.executionOrder ?? 0) - (b.executionOrder ?? 0)
}

/** Wie lange ein überfälliger Lauf noch als „als Nächstes" gilt, bevor die Anzeige weiterspringt. */
export const NEXT_UP_GRACE_MILLIS = 5 * 60 * 1000

/**
 * Der nächste anstehende Lauf: nicht abgesagt, mit Startzeit, höchstens fünf Minuten überfällig.
 * Die Liste kommt nach Startzeit sortiert aus `mergeSpeakerMatches`. Eine Stelle für „Live
 * folgen" (Rückfall, wenn nichts läuft) und den „Als Nächstes"-Sprung in der Kopfzeile.
 */
export const nextUpcomingSpeakerMatch = (
    matches: SpeakerMatch[],
    nowMillis: number,
): SpeakerMatch | undefined =>
    matches.find(
        match =>
            match.status === 'UPCOMING' &&
            !match.cancelled &&
            match.startTime !== undefined &&
            match.startTime.getTime() >= nowMillis - NEXT_UP_GRACE_MILLIS,
    )

/**
 * Der Zustand des Tages in einem Satz für die Kopfzeile: Gibt es einen nächsten Lauf, sagt ihn der
 * „Als Nächstes“-Knopf; diese Funktion beantwortet, was sonst gilt. Ohne sie sah eine ruhige Phase
 * (alles beendet, nichts geplant) genauso aus wie ein Board, das nichts geladen hat.
 */
export type SpeakerDayState =
    | {kind: 'empty'}
    | {kind: 'live'; count: number}
    | {kind: 'preparing'}
    | {kind: 'next'; inMinutes: number}
    | {kind: 'allFinished'; count: number}
    | {kind: 'idle'}

export const speakerDayState = (matches: SpeakerMatch[], nowMillis: number): SpeakerDayState => {
    const real = matches.filter(match => !match.cancelled)
    if (real.length === 0) return {kind: 'empty'}
    const live = liveOnWaterCount(real)
    if (live > 0) return {kind: 'live', count: live}
    if (real.some(match => match.status === 'RUNNING' && match.preparing && !match.clarification))
        return {kind: 'preparing'}
    const next = nextUpcomingSpeakerMatch(real, nowMillis)
    if (next?.startTime)
        return {
            kind: 'next',
            inMinutes: Math.max(0, Math.round((next.startTime.getTime() - nowMillis) / 60_000)),
        }
    if (real.every(match => match.status === 'FINISHED'))
        return {kind: 'allFinished', count: real.length}
    // Es steht noch etwas aus, aber ohne Startzeit oder längst überfällig: keine Zeitangabe möglich.
    return {kind: 'idle'}
}

/**
 * Fährt dieser Lauf gerade auf dem Wasser? Der Running-Feed bringt auch die nur an den Start
 * gerufenen (PREPARING) und - für das Sprecher-Board bestellt - die strittigen Läufe mit; beide
 * sind nicht „live".
 */
export const isLiveOnWater = (match: SpeakerMatch): boolean =>
    match.status === 'RUNNING' && !match.clarification && !match.preparing

/** Die Zahl in der Legende „● n live": nur Läufe auf dem Wasser ([isLiveOnWater]). */
export const liveOnWaterCount = (matches: SpeakerMatch[]): number =>
    matches.filter(isLiveOnWater).length

/**
 * Wohin „Live folgen" springt, wenn keine Startsequenz den Lauf vorgibt: der zuletzt gestartete
 * fahrende Lauf, sonst der an den Start gerufene, sonst der nächste anstehende, sonst das jüngste
 * Ergebnis. Ein strittiger Lauf ist nie das Ziel der Automatik.
 */
export const liveFollowCandidate = (matches: SpeakerMatch[], nowMillis: number): string | null => {
    const live = matches.filter(isLiveOnWater)
    if (live.length > 0) return live[live.length - 1].matchId
    const preparing = matches.filter(
        match => match.status === 'RUNNING' && match.preparing && !match.clarification,
    )
    if (preparing.length > 0) return preparing[0].matchId
    const upcoming = nextUpcomingSpeakerMatch(matches, nowMillis)
    if (upcoming) return upcoming.matchId
    const finished = matches.filter(match => match.status === 'FINISHED')
    return finished.length > 0 ? finished[finished.length - 1].matchId : null
}

export const matchLabel = (match: SpeakerMatch): string =>
    [
        match.competitionName,
        match.categoryName ? `(${match.categoryName})` : null,
        roundMatchLabel(match.roundName, match.matchName, ' '),
    ]
        .filter(Boolean)
        .join(' ')

/**
 * Der Platz, den das Board zeigt: innerhalb der Wertungskategorie, wenn das Boot eine hat, sonst
 * der Gesamtplatz - dieselbe Zahl wie in der Ergebnisliste.
 */
export const displayPlace = (team: SpeakerTeam): number | undefined =>
    team.categoryPlace ?? team.place

export type OtherStart = {
    matchId: string
    label: string
    startTime?: Date
    status: SpeakerStatus
}

export type Medal = {
    place: number
    label: string
}

export type ParticipantStart = {
    match: SpeakerMatch
    team: SpeakerTeam
    participant: SpeakerParticipant
}

export type SpeakerBadges = {
    // participantId -> all matches this participant starts in (only filled when more than one)
    doubleStarts: Map<string, OtherStart[]>
    // participantId -> medals won in finished matches of this event
    medals: Map<string, Medal[]>
    // participantId -> every start of this participant across the event, chronological
    starts: Map<string, ParticipantStart[]>
}

export const computeSpeakerBadges = (matches: SpeakerMatch[]): SpeakerBadges => {
    const starts = new Map<string, ParticipantStart[]>()
    const medals = new Map<string, Medal[]>()

    matches.forEach(match => {
        match.teams.forEach(team => {
            if (team.deregistered) return
            const place = displayPlace(team)
            const isMedal = match.status === 'FINISHED' && place != undefined && place <= 3
            const medalLabel = team.ratingCategory
                ? `${matchLabel(match)} (${team.ratingCategory})`
                : matchLabel(match)
            team.participants.forEach(participant => {
                const list = starts.get(participant.participantId) ?? []
                list.push({match, team, participant})
                starts.set(participant.participantId, list)
                if (isMedal) {
                    const medalList = medals.get(participant.participantId) ?? []
                    medalList.push({place: place!, label: medalLabel})
                    medals.set(participant.participantId, medalList)
                }
            })
        })
    })

    const doubleStarts = new Map<string, OtherStart[]>()
    starts.forEach((list, participantId) => {
        list.sort((a, b) => compareByStartTime(a.match, b.match))
        if (list.length > 1) {
            doubleStarts.set(
                participantId,
                list.map(start => ({
                    matchId: start.match.matchId,
                    label: matchLabel(start.match),
                    startTime: start.match.startTime,
                    status: start.match.status,
                })),
            )
        }
    })

    return {doubleStarts, medals, starts}
}

// minutes between two consecutive starts; undefined when either has no start time
export const turnaroundMinutes = (
    previous: ParticipantStart,
    next: ParticipantStart,
): number | undefined =>
    previous.match.startTime && next.match.startTime
        ? Math.round((next.match.startTime.getTime() - previous.match.startTime.getTime()) / 60000)
        : undefined

export const medalEmoji = (place: number): string =>
    place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉'

export const teamHasBadges = (team: SpeakerTeam, badges: SpeakerBadges): string => {
    let result = ''
    if (team.participants.some(participant => badges.doubleStarts.has(participant.participantId))) {
        result += '🔁'
    }
    if (team.participants.some(participant => badges.medals.has(participant.participantId))) {
        result += '🏅'
    }
    return result
}

export const matchBadgeSummary = (match: SpeakerMatch, badges: SpeakerBadges): string => {
    const summary = new Set<string>()
    match.teams.forEach(team => {
        const teamBadges = teamHasBadges(team, badges)
        if (teamBadges.includes('🔁')) summary.add('🔁')
        if (teamBadges.includes('🏅')) summary.add('🏅')
    })
    return [...summary].join(' ')
}

export type SpeakerColors = {
    background: string
    panel: string
    panelHover: string
    border: string
    text: string
    textSecondary: string
    upcoming: string
    running: string
    finished: string
    now: string
    gold: string
}

// dunkle Standardpalette des Boards
export const speakerColors: SpeakerColors = {
    background: '#0f172a',
    panel: '#1e293b',
    panelHover: '#27354a',
    border: '#334155',
    text: '#e2e8f0',
    textSecondary: '#94a3b8',
    upcoming: '#60a5fa',
    running: '#34d399',
    finished: '#64748b',
    now: '#f87171',
    gold: '#facc15',
}

export const statusColorOf = (colors: SpeakerColors, status: SpeakerStatus): string =>
    status === 'RUNNING'
        ? colors.running
        : status === 'FINISHED'
          ? colors.finished
          : colors.upcoming

/**
 * Anzeigefarbe eines Laufs: die Klärung schlägt den Status (gold), die Absage schlägt beides
 * (warnrot) - dieselbe Rangfolge, in der eine Sprecherin die Lage ansagen würde.
 */
export const matchDisplayColor = (colors: SpeakerColors, match: SpeakerMatch): string =>
    match.cancelled
        ? colors.now
        : match.clarification
          ? colors.gold
          : match.preparing
            ? colors.upcoming
            : statusColorOf(colors, match.status)
