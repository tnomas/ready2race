import {
    ChainProgressionMode,
    EventScheduleSlotDto,
    MatchForRunningStatusDto,
    MatchStatusDto,
    UnplannedSetupMatchDto,
} from '@api/types.gen.ts'
import {slotMatchStatus, unplannedMatchStatus} from '@components/event/match/matchStatusChip.ts'
import {callActionsOffered} from '@components/event/match/matchCall.ts'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

/**
 * Das Band „Jetzt" über dem Zeitplan (Design 5.5, ADR-0114): was gerade ist, was die Automatik
 * tut und wo ein Handgriff nötig ist — als reine Entscheidung, gerendert von `RaceDayBand.tsx`.
 *
 * Der Zustand eines Laufs kommt aus der vorhandenen Ableitung (`slotMatchStatus`,
 * `unplannedMatchStatus`, dieselbe Zweigfolge wie `LiveDashboardLogic.deriveMatchState`); hier
 * wird nur sortiert und gruppiert. Was die Kette tut, entscheidet der Server
 * (`ScheduleChain.decideNext`); das Band sagt nur, ob jemand etwas tun muss.
 */

/** Ein Lauf im Band, verplant (Slot) oder nicht verplant. */
export type BandMatch = {
    key: string
    kind: 'slot' | 'unplanned'
    slotId?: string
    startTime?: string
    competitionId?: string
    competitionIdentifier?: string | null
    competitionShortName?: string | null
    competitionName?: string | null
    roundName?: string | null
    matchName?: string | null
    status: MatchStatusDto
    /** Lauf-Kennung zum Aufrufen; `null`, wo es keinen (eindeutigen) Lauf gibt. */
    matchId: string | null
    /** Aufgerufen = In Vorbereitung oder Läuft (`activated_at` gesetzt). */
    called: boolean
}

/** Eine Startgruppe: alle Slots derselben Startzeit (die Kette ruft sie gemeinsam). */
export type BandGroup = {startTime: string; day: string; matches: BandMatch[]}

/**
 * Warum ein Handgriff nötig ist:
 * - `firstOfDay`: an diesem Tag ist noch kein Lauf aufgerufen, gestartet oder beendet — den ersten ruft
 *   niemand von selbst (die Kette zieht erst nach einem beendeten Lauf),
 * - `chainOff`: die Automatik ist aus, jeder Lauf wird von Hand aufgerufen,
 * - `idle`: die Automatik ist an, aber nichts ist aufgerufen (etwa nach einem zurückgenommenen
 *   Aufruf) — sie zieht erst beim nächsten Beenden.
 */
export type ManualReason = 'firstOfDay' | 'chainOff' | 'idle'

export type AutomaticMode = 'referee' | 'office' | 'off'

export type RaceDayBandModel =
    | {kind: 'none'}
    | {
          kind: 'band'
          automatic: AutomaticMode
          /** In Vorbereitung, Läuft, Klärung — verplant und nicht verplant, nach Startzeit. */
          current: BandMatch[]
          /** Nichts aufgerufen, die nächste Gruppe muss von Hand gerufen werden. */
          manual: {reason: ManualReason; group: BandGroup} | null
          /** Die nächste Gruppe wartet auf das Setzen ihrer Runde (kein Lauf zum Rufen). */
          waitingForRound: BandGroup | null
          /** Die nächsten Startgruppen (ohne die, die schon als Handgriff dasteht). */
          next: BandGroup[]
          /** Nicht verplante Läufe, die man aufrufen kann — die Automatik ruft sie nie. */
          unplannedCallable: BandMatch[]
          /**
           * Alle nicht verplanten Setup-Läufe, dieselbe Menge wie die Tabelle „Nicht verplante
           * Läufe" des Zeitplans (auch Läufe noch nicht angelegter Runden und beendete).
           */
          unplannedTotal: number
      }

export type RaceDayBandInput = {
    challengeEvent: boolean
    mode: ChainProgressionMode
    slots: EventScheduleSlotDto[]
    unplanned: UnplannedSetupMatchDto[]
    /**
     * Die Läufe der Veranstaltung ohne Plätze (`GET /event/{id}/matches?withoutPlaces=true`):
     * sagen, ob es den Lauf eines nicht verplanten Setup-Laufs schon gibt und er offen ist (die
     * Kennung selbst ist die des Setup-Laufs). `null`, solange nicht geladen oder ohne
     * Schreibrecht.
     */
    matches: MatchForRunningStatusDto[] | null
    /** Wie viele Startgruppen „Als Nächstes" höchstens zeigt. */
    nextGroups?: number
}

const ACTIVE_STATES: ReadonlyArray<MatchStatusDto['state']> = [
    'PREPARING',
    'RUNNING',
    'CLARIFICATION',
]

const dayOf = (startTime: string) => startTime.slice(0, 10)

const isRealRace = (status: MatchStatusDto) => !status.bye || status.bye.mustRace

const automaticOf = (mode: ChainProgressionMode): AutomaticMode =>
    mode === 'SCHIEDSRICHTER' ? 'referee' : mode === 'REGATTABUERO' ? 'office' : 'off'

const slotMatch = (slot: EventScheduleSlotDto, status: MatchStatusDto): BandMatch => ({
    key: `slot:${slot.id}`,
    kind: 'slot',
    slotId: slot.id,
    startTime: slot.startTime,
    competitionId: slot.competitionId ?? undefined,
    competitionIdentifier: slot.competitionIdentifier,
    competitionShortName: slot.competitionShortName,
    competitionName: slot.competitionName,
    roundName: slot.roundName,
    matchName: slot.matchName,
    status,
    matchId: slot.matchId ?? null,
    called: slot.matchActivatedAt != null,
})

/** Ein Slot, der noch auf seine Runde wartet (kein Lauf), als Platzhalter einer Gruppe. */
const waitingMatch = (slot: EventScheduleSlotDto): BandMatch =>
    slotMatch(slot, {
        state: 'UPCOMING',
        teamsTotal: 0,
        teamsScored: 0,
        teamsRaced: 0,
        teamsDeregistered: 0,
    })

/**
 * Die Lauf-Kennung eines nicht verplanten Laufs. `competition_match` hat `competition_setup_match`
 * als Primärschlüssel: Die Kennung des Laufs IST die Kennung des Setup-Laufs. Ob es den Lauf schon
 * gibt (Runde gesetzt) und er noch offen ist, sagt die Lauf-Liste; ein aufgerufener oder in
 * Klärung stehender Lauf existiert ohnehin.
 *
 * Bis zum Review der Stufe A2 ordnete das Band über Wettkampf, Runde und Laufname zu. Fehlte der
 * eigene Lauf in der Liste (alle Plätze gesetzt) und stand ein gleichnamiger anderer darin, rief
 * der Knopf den falschen Lauf; zwei gleichnamige Läufe einer Runde bekamen gar keinen Knopf.
 */
const matchIdOfUnplanned = (
    u: UnplannedSetupMatchDto,
    knownMatchIds: ReadonlySet<string>,
): string | null => {
    if (u.matchActivatedAt != null || u.matchClarificationSince != null) return u.setupMatchId
    return knownMatchIds.has(u.setupMatchId) ? u.setupMatchId : null
}

export const raceDayBand = (input: RaceDayBandInput): RaceDayBandModel => {
    const {slots, unplanned, matches} = input
    if (input.challengeEvent) return {kind: 'none'}
    const linkedSlots = slots.filter(s => s.state === 'LINKED' || s.state === 'WAITING')
    if (linkedSlots.length === 0 && unplanned.length === 0) return {kind: 'none'}

    const knownMatchIds = new Set((matches ?? []).map(m => m.id))

    // --- Verplante Läufe ---------------------------------------------------------------------
    const slotEntries = slots
        .map(slot => ({slot, status: slotMatchStatus(slot)}))
        .sort((a, b) => a.slot.startTime.localeCompare(b.slot.startTime))

    const currentSlots = slotEntries
        .filter(e => e.status !== null && ACTIVE_STATES.includes(e.status.state))
        .map(e => slotMatch(e.slot, e.status!))

    // Offen = noch nicht aufgerufen, nicht beendet, nicht abgesagt; WAITING = Runde nicht gesetzt.
    const openGroups = new Map<string, BandMatch[]>()
    for (const {slot, status} of slotEntries) {
        const waiting = slot.state === 'WAITING'
        const upcoming =
            slot.state === 'LINKED' &&
            status !== null &&
            status.state === 'UPCOMING' &&
            isRealRace(status)
        if (!waiting && !upcoming) continue
        const group = openGroups.get(slot.startTime) ?? []
        group.push(waiting ? waitingMatch(slot) : slotMatch(slot, status!))
        openGroups.set(slot.startTime, group)
    }
    const groups: BandGroup[] = [...openGroups.entries()].map(([startTime, ms]) => ({
        startTime,
        day: dayOf(startTime),
        matches: ms,
    }))

    // --- Handgriff -----------------------------------------------------------------------------
    // Die Kette hält an Läufen, die aufgerufen sind oder laufen; eine Klärung hält sie nicht.
    const chainBusy = currentSlots.some(m => m.status.state !== 'CLARIFICATION')
    const front = groups[0] ?? null
    let manual: {reason: ManualReason; group: BandGroup} | null = null
    let waitingForRound: BandGroup | null = null
    if (!chainBusy && front) {
        if (front.matches.some(m => m.matchId === null)) {
            waitingForRound = front
        } else {
            const dayStarted = slotEntries.some(
                ({slot}) =>
                    dayOf(slot.startTime) === front.day &&
                    (slot.matchActivatedAt != null ||
                        slot.matchStartedAt != null ||
                        slot.matchFinishedAt != null),
            )
            const reason: ManualReason =
                input.mode === 'DEAKTIVIERT' ? 'chainOff' : dayStarted ? 'idle' : 'firstOfDay'
            manual = {reason, group: front}
        }
    }
    const shown = manual?.group ?? waitingForRound
    const next = groups.filter(g => g !== shown).slice(0, input.nextGroups ?? 2)

    // --- Nicht verplante Läufe -----------------------------------------------------------------
    const unplannedEntries = unplanned
        .map(u => ({u, status: unplannedMatchStatus(u)}))
        .map(({u, status}) => ({
            u,
            status,
            matchId: matchIdOfUnplanned(u, knownMatchIds),
        }))
    const unplannedMatch = (
        u: UnplannedSetupMatchDto,
        status: MatchStatusDto,
        matchId: string | null,
    ): BandMatch => ({
        key: `unplanned:${u.setupMatchId}`,
        kind: 'unplanned',
        competitionId: u.competitionId,
        competitionIdentifier: u.competitionIdentifier,
        competitionShortName: u.competitionShortName,
        competitionName: u.competitionName,
        roundName: u.roundName,
        matchName: u.matchName,
        status,
        matchId,
        called: u.matchActivatedAt != null,
    })
    const currentUnplanned = unplannedEntries
        .filter(e => e.status !== null && ACTIVE_STATES.includes(e.status.state))
        .map(e => unplannedMatch(e.u, e.status!, e.matchId))

    // Aufrufbar: es gibt den Lauf (Kennung), er ist nicht aufgerufen, nicht beendet, kein Freilos.
    const unplannedCallable = unplannedEntries
        .filter(
            e =>
                e.matchId !== null &&
                e.u.matchActivatedAt == null &&
                e.u.matchFinishedAt == null &&
                e.u.matchClarificationSince == null &&
                (!e.u.bye || e.u.bye.mustRace),
        )
        .map(e =>
            unplannedMatch(
                e.u,
                e.status ?? {
                    state: 'UNSCHEDULED',
                    teamsTotal: 0,
                    teamsScored: 0,
                    teamsRaced: 0,
                    teamsDeregistered: 0,
                },
                e.matchId,
            ),
        )

    return {
        kind: 'band',
        automatic: automaticOf(input.mode),
        current: [...currentSlots, ...currentUnplanned],
        manual,
        waitingForRound,
        next,
        unplannedCallable,
        unplannedTotal: unplanned.length,
    }
}

/** Ob das Band an einem Lauf „Aufrufen" bzw. „Aufruf zurücknehmen" anbietet (`callActionsOffered`). */
export const bandCallOffered = (m: BandMatch): boolean => callActionsOffered(m.status.state)

/** Kurzform eines Laufs für Band, Rückfrage und Rückmeldung: „17 CM 4x+ · Vorlauf · Lauf 1". */
export const bandMatchLabel = (m: BandMatch): string =>
    [
        [m.competitionIdentifier, m.competitionShortName].filter(Boolean).join(' ') ||
            m.competitionName,
        roundMatchLabel(m.roundName, m.matchName),
    ]
        .filter(Boolean)
        .join(' · ')
