import type {EventScheduleDto} from '@api/types.gen'

export function planStatus(total: number, schedule: EventScheduleDto) {
    const scheduled = schedule.slots.flatMap(slot =>
        slot.setupMatchId && slot.competitionId ? [slot.competitionId] : [],
    )
    const unplanned = schedule.unplannedSetupMatches
    const covered = new Set([...scheduled, ...unplanned.map(match => match.competitionId)]).size
    return {
        missing: Math.max(0, total - covered),
        hasHeats: total > 0 && covered === total,
        scheduled: total > 0 && scheduled.length > 0 && covered === total && unplanned.length === 0,
    }
}
