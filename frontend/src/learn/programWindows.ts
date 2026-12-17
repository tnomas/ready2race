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

function pairs(schedule: EventScheduleDto, rows: ShiftTimes) {
    const changed = new Map(rows.map(row => [row.slotId, Date.parse(row.newStartTime)]))
    const windows = (slots: EventScheduleSlotDto[]) =>
        slots
            .flatMap(slot => {
                const start = changed.get(slot.id) ?? Date.parse(slot.startTime)
                const end = start + Math.max(0, slot.durationMinutes ?? 0) * 60000
                return Number.isFinite(start) ? [{slot, start, end}] : []
            })
            .sort((a, b) => a.start - b.start)
    const programs = windows(schedule.slots.filter(slot => slot.state === 'FREE'))
    const hits: Pair[] = []
    for (const run of windows(activeRuns(schedule).filter(slot => !slot.matchFinishedAt))) {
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
    const known = new Set(original.map(key))
    const current = projected.map(pair => ({...pair, isNew: !known.has(key(pair))}))
    return {previous: original.length, current, added: current.filter(p => p.isNew).length}
}
