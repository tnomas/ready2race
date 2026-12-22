import {stateChipProps} from '@components/event/schedule/scheduleStatus'
import type {
    EventScheduleDto,
    EventScheduleSlotDto as Slot,
    WorkShiftWithAssignedUsersDto as Shift,
} from '@api/types.gen'
import {slotMatchStatus} from '@components/event/match/matchStatusChip'
import {slotLabel, competitionTag} from '@components/event/schedule/common'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

export const runLabel = (slot: Slot) =>
    [
        competitionTag(slot),
        slotLabel(slot.matchName === slot.roundName ? {...slot, matchName: null} : slot),
    ]
        .filter(Boolean)
        .join(' · ')
const timed = (slot: Slot) => Number.isFinite(Date.parse(slot.startTime))
export const activeRuns = (schedule: EventScheduleDto) =>
    schedule.slots
        .filter(s => (s.state === 'WAITING' || s.state === 'LINKED') && (!s.bye || s.bye.mustRace))
        .sort((a, b) => a.startTime.localeCompare(b.startTime))

/** Beendete Läufe und Freilose ohne Fahrt brauchen keine weitere Startzeit. */
export function openUnplanned(schedule: EventScheduleDto) {
    return schedule.unplannedSetupMatches.filter(
        m => !m.matchFinishedAt && (!m.bye || m.bye.mustRace),
    )
}

/** Gleichzeitig geplante Starts können gewollt sein. Sie sind ein Prüfhinweis, keine Sperre. */
export function inspectPlan(schedule: EventScheduleDto, days: readonly string[]) {
    const runs = activeRuns(schedule)
    const groups = new Map<number, Slot[]>()
    const outside: Slot[] = [],
        invalid: Slot[] = [],
        clarify: Slot[] = []
    const dates = new Set(days)
    for (const slot of runs) {
        if (slot.matchFinishedAt) continue
        if (slotMatchStatus(slot)?.state === 'CLARIFICATION') clarify.push(slot)
        if (!timed(slot)) {
            invalid.push(slot)
            continue
        }
        if (dates.size && !dates.has(slot.startTime.slice(0, 10))) outside.push(slot)
        const time = Date.parse(slot.startTime)
        const group = groups.get(time) ?? []
        group.push(slot)
        groups.set(time, group)
    }
    const parallel = [...groups.values()].filter(g => g.length > 1)
    const missing = openUnplanned(schedule)
    return {
        runs,
        parallel,
        outside,
        invalid,
        clarify,
        missing,
        finished: runs.filter(s => s.matchFinishedAt).length,
    }
}

export function inspectShifts(
    shifts: readonly Pick<Shift, 'id' | 'assignedUsers' | 'timeFrom' | 'timeTo' | 'minUser'>[],
) {
    const short = new Set<string>(),
        overlap = new Set<string>()
    const ends = new Map<string, {time: number; id: string}>()
    for (const shift of [...shifts].sort(
        (a, b) => Date.parse(a.timeFrom) - Date.parse(b.timeFrom),
    )) {
        const ids = new Set(shift.assignedUsers.map(u => u.id))
        if (ids.size < shift.minUser) short.add(shift.id)
        const start = Date.parse(shift.timeFrom),
            time = Date.parse(shift.timeTo)
        if (!(time > start)) continue
        for (const id of ids) {
            const prev = ends.get(id)
            if (prev && prev.time > start) {
                overlap.add(prev.id)
                overlap.add(shift.id)
            }
            if (!prev || prev.time < time) ends.set(id, {time, id: shift.id})
        }
    }
    return {short, overlap}
}

/** Nur der lokale Übungsstand. Die echten Aufrufe und die automatische Kette bleiben unberührt. */
export function rehearsalPlan(schedule: EventScheduleDto) {
    return activeRuns(schedule)
        .filter(timed)
        .map(s => ({
            id: s.id,
            label: runLabel(s),
            time: s.startTime,
            durationMinutes: s.durationMinutes,
        }))
}

export function emergencySheet(
    schedule: EventScheduleDto,
    name: string,
    heading: string,
    stamp: string,
    asOf: Date,
    t: Parameters<typeof stateChipProps>[2],
    notes: string,
) {
    const line = (text: string) => text.replace(/[\r\n\t]+/g, ' ')
    const rows = schedule.slots
        .filter(s => s.state !== 'OBSOLETE' && s.state !== 'SKIPPED' && (!s.bye || s.bye.mustRace))
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .flatMap(s => {
            const status = stateChipProps(s, asOf, t).label
            const duration = s.durationMinutes
                ? t('event.schedule.durationValue', {minutes: s.durationMinutes})
                : ''
            const title = [s.startTime.replace('T', ' '), runLabel(s), duration, status]
                .filter(Boolean)
                .map(line)
                .join('   ')
            if (s.state === 'FREE') return [title]
            const lines = [title]
            if (s.matchStartedAt)
                lines.push(
                    '    ' +
                        line(
                            t('operations.actualStamp', {time: s.matchStartedAt.replace('T', ' ')}),
                        ),
                )
            if (s.matchFinishedAt)
                lines.push(
                    '    ' +
                        line(
                            t('operations.closedStamp', {
                                time: s.matchFinishedAt.replace('T', ' '),
                            }),
                        ),
                )
            else lines.push('    ' + notes)
            return lines
        })
    const pending = openUnplanned(schedule)
    const unplanned = pending.map(m =>
        line(
            [m.competitionName, roundMatchLabel(m.roundName, m.matchName)]
                .filter(Boolean)
                .join(' · '),
        ),
    )
    return [
        line(name),
        heading,
        stamp,
        '',
        ...rows,
        ...(pending.length ? ['', t('event.schedule.unplanned'), ...unplanned] : []),
    ].join('\n')
}

export function operatingPhase(plan: EventScheduleDto, days: readonly string[], today: string) {
    const {runs, finished, missing} = inspectPlan(plan, days)
    if (!runs.length) return 'prepare'
    if (finished === runs.length && !missing.length) return 'review'
    if (
        runs.some(
            r =>
                !r.matchFinishedAt &&
                (r.matchActivatedAt || r.matchStartedAt || r.matchClarificationSince),
        )
    )
        return 'race'
    if (days.includes(today) || runs.some(r => r.startTime.startsWith(today))) return 'race'
    if (days.length && days.every(d => d < today)) return 'unfinished'
    return 'prepare'
}
