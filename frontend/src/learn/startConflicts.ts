import type {CompetitionMatchDto, EventScheduleDto} from '@api/types.gen'
import {activeRuns, runLabel} from './operations'

type Entry = {id: string; name: string}
export type Start = {
    id: string
    label: string
    time: number
    people: Entry[]
    recorded?: boolean
    offsetMs?: number
    end?: number
    registrationId?: string
}
export type StartConflict = {
    person: Entry
    before: Start
    after: Start
    gap: number
    overlaps: boolean
}

function sameStamp(a?: string | null, b?: string | null) {
    return a == null || b == null ? a == null && b == null : Date.parse(a) === Date.parse(b)
}

/** Tatsächliche Besetzung aus der Durchführung. Namen dienen ausschließlich der Anzeige. */
export function startsForCheck(
    schedule: EventScheduleDto,
    matches: ReadonlyMap<string, CompetitionMatchDto>,
) {
    const starts: Start[] = []
    const changed: {id: string; label: string}[] = []
    const missingDuration: {id: string; label: string}[] = []
    const outside: {
        id: string
        label: string
        startNumber: number
        offsetMs: number
        duration: number
    }[] = []
    let unavailable = 0,
        checked = 0,
        incomplete = 0
    for (const slot of activeRuns(schedule)) {
        const label = runLabel(slot)
        const duration =
            slot.durationMinutes && slot.durationMinutes > 0 ? slot.durationMinutes : undefined
        if (duration === undefined) missingDuration.push({id: slot.id, label})
        const match = slot.matchId ? matches.get(slot.matchId) : undefined
        const planned = Date.parse(slot.startTime)
        const recorded = slot.matchStartedAt != null
        const time = Date.parse(slot.matchStartedAt ?? slot.startTime)
        if (
            match &&
            (!sameStamp(slot.matchStartedAt, match.startedAt) ||
                !sameStamp(slot.matchFinishedAt, match.finishedAt) ||
                match.skipped ||
                !match.startTime ||
                Date.parse(match.startTime) !== planned)
        ) {
            changed.push({id: slot.id, label})
            unavailable++
            continue
        }
        if (!match || !Number.isFinite(time)) {
            unavailable++
            continue
        }

        // Wie die Startliste in CompetitionExecutionService: nur Starter, nach Startnummer,
        // der Versatz folgt dem Index und nicht der möglicherweise lückenhaften Nummer.
        const teams = match.teams
            .filter(team => !team.deregistered)
            .sort((a, b) => a.startNumber - b.startNumber)
        const initial = starts.length
        teams.forEach((team, index) => {
            const offsetMs = index * (match.startTimeOffset ?? 0) * 1000
            // Auch ein Boot ohne bekannte Personen braucht Platz im Zeitfenster.
            if (duration !== undefined && offsetMs >= duration * 60000) {
                outside.push({
                    id: slot.id,
                    label,
                    startNumber: team.startNumber,
                    offsetMs,
                    duration,
                })
            }
            const people = team.namedParticipants.flatMap(group =>
                group.participants.map(p => ({
                    id: p.participantId,
                    name: p.firstName + ' ' + p.lastName,
                })),
            )
            if (!people.length) return
            starts.push({
                id: slot.id,
                registrationId: team.registrationId,
                recorded,
                label,
                time: time + offsetMs,
                offsetMs,
                end: duration !== undefined ? time + duration * 60000 : undefined,
                people: [...new Map(people.map(p => [p.id, p])).values()],
            })
        })
        if (starts.length === initial) unavailable++
        else {
            checked++
            if (starts.length - initial < teams.length) incomplete++
        }
    }
    return {starts, changed, unavailable, checked, incomplete, missingDuration, outside}
}

/** Alle Paare im Zeitfenster, auch bei drei Starts in kurzem Abstand. Der Grenzwert selbst ist zulässig. */
export function startConflicts(starts: readonly Start[], minutes: number) {
    const seen = new Map<string, Start[]>()
    const conflicts: StartConflict[] = []
    for (const start of [...starts].sort((a, b) => a.time - b.time)) {
        for (const person of start.people) {
            // Ein früherer langer Lauf kann einen späteren kurzen vollständig umschließen.
            const active = (seen.get(person.id) ?? []).filter(before => {
                const gap = (start.time - before.time) / 60000
                const overlaps = before.end !== undefined && before.end > start.time
                if (!overlaps && gap > 0 && gap >= minutes) return false
                conflicts.push({person, before, after: start, gap, overlaps})
                return true
            })
            active.unshift(start)
            seen.set(person.id, active)
        }
    }
    return conflicts
}

export type ShiftTimes = readonly {slotId: string; oldStartTime: string; newStartTime: string}[]
/** Auch ein zwischenzeitlicher Start bei unveränderter Planzeit macht eine Verschiebung ungültig. */
export function previewMatches(schedule: EventScheduleDto, rows: ShiftTimes) {
    if (new Set(rows.map(r => r.slotId)).size !== rows.length) return false
    const slots = new Map(schedule.slots.map(slot => [slot.id, slot]))
    return rows.every(row => {
        const slot = slots.get(row.slotId)
        const oldTime = Date.parse(row.oldStartTime)
        const newTime = Date.parse(row.newStartTime)
        if (!slot || Date.parse(slot.startTime) !== oldTime || !Number.isFinite(newTime))
            return false
        return (
            oldTime === newTime ||
            !(
                slot.matchStartedAt ||
                slot.matchFinishedAt ||
                slot.state === 'SKIPPED' ||
                slot.state === 'OBSOLETE'
            )
        )
    })
}

/** Geänderte Starts mit den unveränderten Läufen vergleichen, auch über Tagesgrenzen. */
export function compareShift(starts: readonly Start[], rows: ShiftTimes, minutes: number) {
    const times = new Map(rows.map(row => [row.slotId, Date.parse(row.newStartTime)]))
    const projected = starts.map(s => {
        const planned = times.get(s.id)
        if (s.recorded || planned === undefined) return s
        const time = planned + (s.offsetMs ?? 0)
        return {...s, time, end: s.end === undefined ? undefined : s.end + (time - s.time)}
    })
    const key = (c: StartConflict) =>
        JSON.stringify([
            c.person.id,
            ...[c.before, c.after].map(s => [s.id, s.registrationId]).sort(),
        ])
    const previous = new Map(startConflicts(starts, minutes).map(c => [key(c), c]))
    const remaining = new Set<string>()
    const current = startConflicts(projected, minutes)
        .map(c => {
            const id = key(c)
            remaining.add(id)
            const prior = previous.get(id)
            const newCollision = !!prior && !prior.overlaps && c.overlaps
            const shorter = !!prior && c.gap < prior.gap
            return {
                ...c,
                isNew: !prior,
                previousGap: prior?.gap,
                newCollision,
                shorter,
                changedRisk: newCollision || shorter,
            }
        })
        .sort(
            (a, b) =>
                Number(b.isNew) - Number(a.isNew) || Number(b.changedRisk) - Number(a.changedRisk),
        )
    const resolved = [...previous].filter(([id]) => !remaining.has(id)).map(([, c]) => c)
    return {
        current,
        changedRisk: current.filter(c => c.changedRisk).length,
        added: current.filter(c => c.isNew).length,
        resolved,
        previous: previous.size,
    }
}

/** Während des Abrufs der Aufstellungen kann sich auch ein unverschobener Lauf ändern. */
export function sameCheckSchedule(before: EventScheduleDto, after: EventScheduleDto) {
    const stamp = (s: EventScheduleDto['slots'][number]) =>
        JSON.stringify([
            s.state,
            s.startTime,
            s.durationMinutes,
            s.matchId,
            s.competitionId,
            s.matchStartedAt,
            s.matchFinishedAt,
            s.bye?.mustRace,
        ])
    const slots = new Map(before.slots.map(slot => [slot.id, stamp(slot)]))
    if (slots.size !== before.slots.length || slots.size !== after.slots.length) return false
    return after.slots.every(slot => slots.get(slot.id) === stamp(slot) && slots.delete(slot.id))
}
