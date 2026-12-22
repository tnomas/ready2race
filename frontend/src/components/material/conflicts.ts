import {
    MaterialOverviewItemDto,
    MaterialOverviewMatchDto,
    MaterialOverviewRequestDto,
} from '@api/types.gen.ts'
import {EffectiveAssignment} from './effectiveAssignments.ts'

/**
 * Ohne endTime gilt ein Lauf als 15 Minuten lang (Entscheidung, siehe Spec Abschnitt 9).
 */
export const DEFAULT_MATCH_MINUTES = 15

/**
 * `UNCHECKED` (Befund N-28 vom 22.12.2026): Dasselbe Stück steht bei zwei Booten, und ob sie sich
 * in die Quere kommen, lässt sich nicht sagen – einem Lauf fehlt die Startzeit, oder eines der Boote
 * steht noch in keinem Lauf. Bis dahin sagte die Seite dazu „keine Konflikte“.
 */
export type ConflictKind = 'OVERLAP' | 'CHANGEOVER' | 'OUTAGE' | 'RETIRED' | 'UNCHECKED'

export type MaterialConflict = {
    kind: ConflictKind
    itemId: string
    matchIds: string[]
    requestIds: string[]
}

export const severityOf = (kind: ConflictKind): 'error' | 'warning' =>
    kind === 'CHANGEOVER' || kind === 'UNCHECKED' ? 'warning' : 'error'

export type Window = {start: number; end: number}

/**
 * Zeitfenster eines Laufs in Millisekunden - exportiert, weil affectedByOutage.ts und
 * MaterialDamageDialog.tsx dieselbe Fensterlogik brauchen (Ausfallfenster gegen Lauffenster,
 * Verursacher-Vorschlag zum Meldezeitpunkt). Kein Lauf-Startzeitpunkt heißt kein Fenster.
 */
export const windowOf = (match: MaterialOverviewMatchDto): Window | null => {
    if (match.startTime == null) {
        return null
    }
    const start = new Date(match.startTime).getTime()
    const end =
        match.endTime != null
            ? new Date(match.endTime).getTime()
            : start + DEFAULT_MATCH_MINUTES * 60_000
    return {start, end}
}

export const windowsIntersect = (a: Window, b: Window): boolean =>
    a.start < b.end && b.start < a.end

type ItemOccurrence = {matchId: string; requestId: string; window: Window | null}

/**
 * Prüft zwei Vorkommen desselben Stücks auf Überlappung oder zu kurzen Wechselabstand. Der
 * spätere Lauf entscheidet über seinen eigenen Wechselzeitbedarf - wer danach kommt, muss die
 * Zeit mitbringen.
 *
 * Zwei Vorkommen im SELBEN Lauf (ein Team per Ausnahme, ein anderes aus der Grundzuteilung) sind
 * immer eine Überschneidung - auch ohne Startzeit, denn dafür braucht es keinen Zeitplan. Zwei
 * verschiedene Läufe lassen sich nur mit beiden Zeitfenstern vergleichen; fehlt eines, ist das für
 * zwei verschiedene Boote „nicht prüfbar“ (`UNCHECKED`). Dasselbe Boot in zwei Läufen ohne Zeit ist
 * kein Befund: es fährt nicht gleichzeitig gegen sich selbst.
 */
const conflictBetween = (
    itemId: string,
    a: ItemOccurrence,
    b: ItemOccurrence,
    changeoverMinutesByRequest: Record<string, number>,
): MaterialConflict | null => {
    if (a.matchId === b.matchId) {
        return {
            kind: 'OVERLAP',
            itemId,
            matchIds: [a.matchId],
            requestIds: [a.requestId, b.requestId],
        }
    }
    if (a.window == null || b.window == null) {
        return a.requestId === b.requestId
            ? null
            : {
                  kind: 'UNCHECKED',
                  itemId,
                  matchIds: [a.matchId, b.matchId],
                  requestIds: [a.requestId, b.requestId],
              }
    }
    const aWindow = a.window
    const bWindow = b.window
    const [earlier, later, earlierWindow, laterWindow] =
        aWindow.start <= bWindow.start ? [a, b, aWindow, bWindow] : [b, a, bWindow, aWindow]

    if (windowsIntersect(earlierWindow, laterWindow)) {
        return {
            kind: 'OVERLAP',
            itemId,
            matchIds: [earlier.matchId, later.matchId],
            requestIds: [earlier.requestId, later.requestId],
        }
    }

    const gapMs = laterWindow.start - earlierWindow.end
    const changeoverMs = (changeoverMinutesByRequest[later.requestId] ?? 0) * 60_000
    if (gapMs < changeoverMs) {
        return {
            kind: 'CHANGEOVER',
            itemId,
            matchIds: [earlier.matchId, later.matchId],
            requestIds: [earlier.requestId, later.requestId],
        }
    }

    return null
}

/**
 * Stellt Konflikte je Materialstück fest: OVERLAP/CHANGEOVER zwischen Läufen desselben
 * Stücks, OVERLAP auch für zwei Teams im selben Lauf auf demselben Stück (wirksame Belegung:
 * Ausnahme vor Grundzuteilung), OUTAGE gegen gemeldete Ausfallfenster, RETIRED für stillgelegte
 * Stücke mit wirksamer Zuteilung. Läufe ohne startTime tragen zu Zeitvergleichen zwischen Läufen
 * und zu OUTAGE nichts bei, zur Doppelbelegung im selben Lauf und zu RETIRED aber schon.
 */
export const findConflicts = (
    effective: EffectiveAssignment[],
    matches: MaterialOverviewMatchDto[],
    items: MaterialOverviewItemDto[],
    changeoverMinutesByRequest: Record<string, number>,
): MaterialConflict[] => {
    const matchesById = new Map(matches.map(m => [m.id, m]))
    const itemsById = new Map(items.map(i => [i.id, i]))
    const conflicts: MaterialConflict[] = []

    const occurrencesByItem = new Map<string, ItemOccurrence[]>()
    for (const entry of effective) {
        const match = matchesById.get(entry.matchId)
        // Auch Läufe ohne Startzeit kommen hinein: Für die Doppelbelegung im selben Lauf braucht
        // es kein Zeitfenster. Zeitvergleiche zwischen Läufen und Ausfälle überspringen sie.
        const window = match ? windowOf(match) : null
        for (const itemId of entry.itemIds) {
            const list = occurrencesByItem.get(itemId) ?? []
            list.push({matchId: entry.matchId, requestId: entry.requestId, window})
            occurrencesByItem.set(itemId, list)
        }
    }

    for (const [itemId, occurrences] of occurrencesByItem) {
        for (let i = 0; i < occurrences.length; i++) {
            for (let j = i + 1; j < occurrences.length; j++) {
                const conflict = conflictBetween(
                    itemId,
                    occurrences[i],
                    occurrences[j],
                    changeoverMinutesByRequest,
                )
                if (conflict != null) {
                    conflicts.push(conflict)
                }
            }
        }

        const item = itemsById.get(itemId)
        if (item != null) {
            for (const occurrence of occurrences) {
                if (occurrence.window == null) {
                    continue
                }
                for (const outage of item.outages) {
                    const outageWindow: Window = {
                        start: new Date(outage.from).getTime(),
                        end: outage.until != null ? new Date(outage.until).getTime() : Infinity,
                    }
                    if (windowsIntersect(occurrence.window, outageWindow)) {
                        conflicts.push({
                            kind: 'OUTAGE',
                            itemId,
                            matchIds: [occurrence.matchId],
                            requestIds: [occurrence.requestId],
                        })
                    }
                }
            }
        }
    }

    for (const entry of effective) {
        for (const itemId of entry.itemIds) {
            const item = itemsById.get(itemId)
            if (item?.status === 'RETIRED') {
                conflicts.push({
                    kind: 'RETIRED',
                    itemId,
                    matchIds: [entry.matchId],
                    requestIds: [entry.requestId],
                })
            }
        }
    }

    return conflicts
}

/**
 * Dasselbe Stück in der Grundzuteilung zweier bestätigter Anfragen, von denen mindestens eine noch
 * in keinem Lauf steht (vor der Rundenanlage, oder das Boot ist noch nicht gesetzt): Es gibt dann
 * keinen Lauf, an dem [findConflicts] etwas vergleichen könnte. Stehen beide in Läufen, entscheidet
 * [findConflicts] – auch darüber, ob eine Zeit fehlt.
 */
export const findUncheckedSharing = (
    requests: readonly MaterialOverviewRequestDto[],
    matches: readonly MaterialOverviewMatchDto[],
): MaterialConflict[] => {
    const inAnyMatch = new Set(matches.flatMap(m => m.registrationIds))
    const holdersByItem = new Map<string, MaterialOverviewRequestDto[]>()
    for (const request of requests) {
        if (request.status !== 'CONFIRMED') continue
        for (const assignment of request.assignments) {
            if (assignment.competitionMatch != null) continue
            const holders = holdersByItem.get(assignment.materialItem) ?? []
            if (!holders.includes(request)) holders.push(request)
            holdersByItem.set(assignment.materialItem, holders)
        }
    }

    const conflicts: MaterialConflict[] = []
    for (const [itemId, holders] of holdersByItem) {
        for (let i = 0; i < holders.length; i++) {
            for (let j = i + 1; j < holders.length; j++) {
                const [a, b] = [holders[i], holders[j]]
                if (
                    inAnyMatch.has(a.competitionRegistration) &&
                    inAnyMatch.has(b.competitionRegistration)
                ) {
                    continue
                }
                conflicts.push({
                    kind: 'UNCHECKED',
                    itemId,
                    matchIds: [],
                    requestIds: [a.id, b.id],
                })
            }
        }
    }
    return conflicts
}
