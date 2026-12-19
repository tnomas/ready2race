import {delayParts, startDelaySeconds} from '@utils/scheduleDelay'
import type {EventScheduleDto, EventScheduleSlotDto} from '@api/types.gen'
import {activeRuns} from './operations'
import type {ShiftTimes} from './startConflicts'

type Window = {slot: EventScheduleSlotDto; start: number; end: number}
type Pair = {run: Window; program: Window}

// Eine fehlende Dauer beschreibt nur einen Zeitpunkt. Sie reserviert keinen ganzen Tag.
export function intersects(a: Pick<Window, 'start' | 'end'>, b: Pick<Window, 'start' | 'end'>) {
    if (a.start === b.start) return true
    return a.start < b.start ? a.end > b.start : b.end > a.start
}

function windows(slots: EventScheduleSlotDto[], rows: ShiftTimes) {
    const changed = new Map(rows.map(row => [row.slotId, Date.parse(row.newStartTime)]))
    return slots
        .flatMap(slot => {
            // Ein Ist-Start bleibt auch beim Verschieben eines Programmpunkts fest.
            const start =
                slot.state !== 'FREE' && slot.matchStartedAt
                    ? Date.parse(slot.matchStartedAt)
                    : (changed.get(slot.id) ?? Date.parse(slot.startTime))
            const end = start + Math.max(0, slot.durationMinutes ?? 0) * 60000
            return Number.isFinite(start) ? [{slot, start, end}] : []
        })
        .sort((a, b) => a.start - b.start)
}

function pairs(schedule: EventScheduleDto, rows: ShiftTimes) {
    return overlaps(
        schedule,
        windows(
            activeRuns(schedule).filter(slot => !slot.matchFinishedAt),
            rows,
        ),
        rows,
    )
}

function overlaps(schedule: EventScheduleDto, runs: Window[], rows: ShiftTimes) {
    const programs = windows(
        schedule.slots.filter(slot => slot.state === 'FREE'),
        rows,
    )
    const hits: Pair[] = []
    for (const run of runs) {
        for (const program of programs) {
            if (program.start > run.end) break
            if (intersects(run, program)) hits.push({run, program})
        }
    }
    return hits
}

/** Freie Programmpunkte können bewusst parallel liegen. Diese Hinweise sperren keine Aktion. */
export function programWindows(schedule: EventScheduleDto, rows?: ShiftTimes) {
    const original = pairs(schedule, [])
    const projected = rows ? pairs(schedule, rows) : original
    const key = ({run, program}: Pair) => run.slot.id + ':' + program.slot.id
    const remaining = new Set(projected.map(key))
    const known = new Set(original.map(key))
    const current = projected.map(pair => ({...pair, isNew: !known.has(key(pair))}))
    return {
        recorded: false,
        previous: original.length,
        resolved: original.filter(pair => !remaining.has(key(pair))),
        current,
        added: current.filter(p => p.isNew).length,
    }
}

/** Der Abschlussstempel beschreibt die Durchführung, keine gemessene Bootszeit.
 * Eine Verschiebevorschau darf historische Zeiten nicht verändern. */
export function recordedProgramWindows(schedule: EventScheduleDto) {
    const invalid: EventScheduleSlotDto[] = []
    const runs: Window[] = []
    for (const slot of activeRuns(schedule)) {
        if (!slot.matchFinishedAt || !slot.matchStartedAt) continue
        const start = Date.parse(slot.matchStartedAt)
        const end = Date.parse(slot.matchFinishedAt)
        if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
            invalid.push(slot)
            continue
        }
        runs.push({slot, start, end})
    }
    runs.sort((a, b) => a.start - b.start)
    const current = overlaps(schedule, runs, []).map(pair => ({...pair, isNew: false}))
    return {recorded: true, resolved: [], current, invalid, previous: 0, added: 0}
}

/** Nur noch offene Läufe. Für den Rückblick gibt es den separaten Abschlussvergleich. */
export function startedRuns(runs: readonly EventScheduleSlotDto[]) {
    const deviations = []
    const invalid: EventScheduleSlotDto[] = []
    for (const slot of runs) {
        if (!slot.matchStartedAt || slot.matchFinishedAt) continue
        const actual = Date.parse(slot.matchStartedAt)
        if (!Number.isFinite(actual)) {
            invalid.push(slot)
            continue
        }
        const planned = Date.parse(slot.startTime)
        if (!Number.isFinite(planned)) continue
        const {kind, minutes} = delayParts(startDelaySeconds(slot.startTime, slot.matchStartedAt))
        if (kind !== 'onTime') deviations.push({slot, actual, planned, kind, minutes})
    }
    return {invalid, deviations: deviations.sort((a, b) => b.actual - a.actual)}
}
