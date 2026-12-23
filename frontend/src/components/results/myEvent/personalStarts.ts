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

export function shiftDirection(before: string, after: string) {
    return Date.parse(after) < Date.parse(before) ? 'earlier' : 'later'
}

// Vergleich nur während der geöffneten persönlichen Ansicht. Ein Lauf, der die Liste
// verlässt, erhält bei seiner Rückkehr einen neuen Ausgangswert.
export function compareStarts(previous: Map<string, string>, upcoming: MyEventMatchDto[]) {
    const baseline = new Map<string, string>()
    const changes: {id: string; name: string; before: string; after: string}[] = []
    for (const match of upcoming) {
        const {matchId: id, startTime: after} = match
        if (
            match.deregistered ||
            match.actualStartTime ||
            !after ||
            !Number.isFinite(Date.parse(after)) ||
            baseline.has(id)
        )
            continue
        const before = previous.get(id) ?? after
        baseline.set(id, before)
        if (Date.parse(before) !== Date.parse(after))
            changes.push({
                id,
                name: [match.competitionName, match.roundName, match.matchName]
                    .filter(Boolean)
                    .join(' · '),
                before,
                after,
            })
    }
    return {baseline, changes}
}

export function startInterval(
    seconds: number,
    units: {hours: string; minutes: string; seconds: string},
) {
    const total = Math.floor(Math.abs(seconds))
    const hours = Math.floor(total / 3600),
        minutes = Math.floor(total / 60) % 60,
        rest = total % 60
    return [
        hours && hours + ' ' + units.hours,
        minutes && minutes + ' ' + units.minutes,
        rest && rest + ' ' + units.seconds,
    ]
        .filter(Boolean)
        .join(' ')
}

/** Auch spätere zeitgleiche Starts im Tagesplan erkennen. Ein Lauf zählt nur einmal. */
export function simultaneousStarts(upcoming: MyEventMatchDto[], stale: boolean) {
    if (stale) return []
    const groups = new Map<number, MyEventMatchDto[]>()
    const seen = new Set<string>()
    for (const run of upcoming) {
        if (
            !run.startTime ||
            run.actualStartTime ||
            run.deregistered ||
            run.startState === 'OVERDUE' ||
            seen.has(run.matchId)
        )
            continue
        const time = Date.parse(run.startTime)
        if (!Number.isFinite(time)) continue
        seen.add(run.matchId)
        const group = groups.get(time)
        if (group) group.push(run)
        else groups.set(time, [run])
    }
    return [...groups].filter(([, runs]) => runs.length > 1)
}
