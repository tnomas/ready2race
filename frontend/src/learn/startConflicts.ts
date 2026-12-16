import type {CompetitionMatchDto, EventScheduleDto} from '@api/types.gen'
import {activeRuns, runLabel} from './operations'

type Entry = {id: string; name: string}
export type Start = {id: string; label: string; time: number; people: Entry[]}
export type StartConflict = {person: Entry; before: Start; after: Start; gap: number}

/** Tatsächliche Besetzung aus der Durchführung. Namen dienen ausschließlich der Anzeige. */
export function startsForCheck(
    schedule: EventScheduleDto,
    matches: ReadonlyMap<string, CompetitionMatchDto>,
) {
    const starts: Start[] = []
    let unavailable = 0
    for (const slot of activeRuns(schedule)) {
        const match = slot.matchId ? matches.get(slot.matchId) : undefined
        const time = Date.parse(slot.startTime)
        if (
            !match ||
            !Number.isFinite(time) ||
            match.skipped ||
            !match.startTime ||
            Date.parse(match.startTime) !== time
        ) {
            unavailable++
            continue
        }
        const teams = match.teams.filter(team => !team.deregistered)
        const people = teams.flatMap(team =>
            team.namedParticipants.flatMap(group =>
                group.participants.map(p => ({
                    id: p.participantId,
                    name: p.firstName + ' ' + p.lastName,
                })),
            ),
        )
        if (!people.length) {
            unavailable++
            continue
        }
        starts.push({id: slot.id, time, label: runLabel(slot), people})
    }
    return {starts, unavailable}
}

/** Alle Paare im Zeitfenster, auch bei drei Starts in kurzem Abstand. Der Grenzwert selbst ist zulässig. */
export function startConflicts(starts: readonly Start[], minutes: number) {
    const seen = new Map<string, Start[]>()
    const conflicts: StartConflict[] = []
    for (const start of [...starts].sort((a, b) => a.time - b.time)) {
        for (const person of start.people) {
            const prior = seen.get(person.id) ?? []
            for (let i = prior.length - 1; i >= 0; i--) {
                const before = prior[i]
                const gap = (start.time - before.time) / 60000
                if (gap > 0 && gap >= minutes) break
                conflicts.push({person, before, after: start, gap})
            }
            prior.push(start)
            seen.set(person.id, prior)
        }
    }
    return conflicts
}

export type ShiftTimes = readonly {slotId: string; oldStartTime: string; newStartTime: string}[]
/** Geänderte Starts mit den unveränderten Läufen vergleichen, auch über Tagesgrenzen. */
export function compareShift(starts: readonly Start[], rows: ShiftTimes, minutes: number) {
    const times = new Map(rows.map(row => [row.slotId, Date.parse(row.newStartTime)]))
    const projected = starts.map(s => ({...s, time: times.get(s.id) ?? s.time}))
    const key = (c: StartConflict) =>
        JSON.stringify([c.person.id, ...[c.before.id, c.after.id].sort()])
    const previous = new Set(startConflicts(starts, minutes).map(key))
    const current = startConflicts(projected, minutes)
    return {
        current,
        added: current.filter(c => !previous.has(key(c))).length,
        previous: previous.size,
    }
}
