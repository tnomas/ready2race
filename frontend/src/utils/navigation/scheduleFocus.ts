import type {EventScheduleDto} from '@api/types.gen'

/** Eine Kennung dient nur zum Auffinden in der bereits autorisierten Liste. */
export function parseScheduleFocus(raw: unknown) {
    return typeof raw === 'string' &&
        /^(slot|match):[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(raw)
        ? raw.toLowerCase()
        : undefined
}

export function scheduleFocus(schedule: EventScheduleDto, target: string) {
    const [kind, id] = target.split(':')
    const slot = schedule.slots.find(s => (kind === 'slot' ? s.id === id : s.setupMatchId === id))
    if (slot) return {key: slot.id, day: slot.startTime.slice(0, 10)}
    if (kind === 'match' && schedule.unplannedSetupMatches.some(m => m.setupMatchId === id))
        return {key: target, day: 'all'}
    return null
}
