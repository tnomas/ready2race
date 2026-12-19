import type {MyEventMatchDto} from '@api/types.gen'
import {dayKeyOf} from './myEventDays'

// Reihenfolge vom Server beibehalten. Abmeldungen bleiben in der Liste sichtbar.
export function personalStarts(
    running: MyEventMatchDto[],
    upcoming: MyEventMatchDto[],
    stale: boolean,
) {
    const active = running.find(m => !m.deregistered)
    const [first, second] = upcoming.filter(m => !m.deregistered)
    const highlight = active ?? first ?? running[0] ?? upcoming[0]
    const base = {highlight, live: !!active, follow: null}
    if (
        active ||
        stale ||
        !first?.startTime ||
        !second?.startTime ||
        first.matchId === second.matchId ||
        first.actualStartTime ||
        second.actualStartTime ||
        first.startState === 'OVERDUE' ||
        second.startState === 'OVERDUE'
    )
        return base
    const start = Date.parse(first.startTime)
    const gap = Date.parse(second.startTime) - start
    if (
        !Number.isFinite(gap) ||
        gap < 0 ||
        dayKeyOf(first.startTime) !== dayKeyOf(second.startTime)
    )
        return base
    return {
        ...base,
        follow: {
            time: second.startTime,
            name: second.competitionName,
            gapSeconds: Math.floor(gap / 1000),
        },
    }
}
