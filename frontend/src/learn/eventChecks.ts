import type {CompetitionMatchDto, EventScheduleDto, TimingStationDto} from '@api/types.gen'
import {resultReleaseState} from '@components/event/competition/excecution/resultRelease'

export function courseHint(stations: Pick<TimingStationDto, 'type'>[]) {
    const start = stations.some(s => s.type === 'START')
    const finish = stations.some(s => s.type === 'FINISH')
    if (!start && !finish) return 'courseBoth'
    if (!start) return 'courseStart'
    if (!finish) return 'courseFinish'
    return null
}

type FinishedRun = {id: string; competitionId: string; name: string}
export function finishedRuns(schedule: EventScheduleDto) {
    const runs = new Map<string, FinishedRun>()
    for (const run of [...schedule.slots, ...schedule.unplannedSetupMatches]) {
        if (!run.matchFinishedAt) continue
        const id = ('matchId' in run && run.matchId) || run.setupMatchId
        if (!id || !run.competitionId) throw Error('missing-run')
        const name = [
            run.competitionIdentifier,
            run.competitionName,
            run.roundName,
            run.matchName !== run.roundName ? run.matchName : null,
        ]
            .filter(Boolean)
            .join(' · ')
        runs.set(id, {id, competitionId: run.competitionId, name: name || id})
    }
    return [...runs.values()]
}

// Die Prüfung läuft nur bei aktiver Freigabepflicht. Wurde ein Lauf inzwischen
// zurückgesetzt, kann die Momentaufnahme keine Entwarnung mehr geben.
export function pendingRuns(
    runs: FinishedRun[],
    matches: ReadonlyMap<string, Pick<CompetitionMatchDto, 'finishedAt' | 'resultReleasedAt'>>,
) {
    return runs.filter(run => {
        const match = matches.get(run.id)
        if (!match || !match.finishedAt) throw Error('changed-run')
        return resultReleaseState(match, true) === 'PENDING'
    })
}
