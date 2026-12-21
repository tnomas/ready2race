import {
    fillSeedingList,
    getHighestTeamsCount,
    type FormSetupMatch,
    type FormSetupRound,
} from './common'
import {destinations} from './roundPreview'

/** Die Setzliste einer Gruppenrunde gehört der Gruppe, nicht ihren Einzelrennen. */
export function progressionEntries(
    round: Pick<FormSetupRound, 'isGroupRound' | 'matches' | 'groups'>,
) {
    return round.isGroupRound ? round.groups : round.matches
}

type Heat = Pick<FormSetupMatch, 'teams' | 'participants'>
export type Origin = {heat: number; place: number}

/** Gleiche Setzliste wie die Laufkarten. Die Reihenfolge der Läufe im Zeitplan ist keine Gewichtung. */
export function progression(from: Heat[], to: Heat[]) {
    const capacity = to.some(m => !m.teams) ? 0 : to.reduce((sum, m) => sum + Number(m.teams), 0)
    const sizes = from.map(m => m.teams)
    const open = sizes.some(s => !s)
    const source = new Map<number, Origin>()
    const highest = getHighestTeamsCount(sizes, capacity)
    if (Number.isSafeInteger(highest) && highest > 0) {
        const seeds = fillSeedingList(from.length, highest, sizes.map(Number), capacity)
        seeds.forEach((list, heat) =>
            list.forEach((seed, index) => source.set(seed, {heat, place: index + 1})),
        )
    }
    const targets = destinations(to)
    const paths = to.map(match =>
        match.participants.map(({seed}) => {
            const origin = source.get(seed)
            const duplicate = (targets.get(seed)?.length ?? 0) > 1
            return {
                seed,
                origin,
                duplicate,
                missing: !origin && (!open || !Number.isInteger(seed) || seed < 1),
            }
        }),
    )
    return {
        paths,
        open,
        remaining: open ? undefined : [...source.keys()].filter(seed => !targets.has(seed)).length,
        issues: paths.flat().filter(p => p.duplicate || p.missing).length,
    }
}

// -1 zeigt alle Wege, -2 die Prüfhinweise. Zielpositionen beginnen bei -3.
export const destinationFilter = (index: number) => -3 - index

// Die ursprüngliche Zielposition muss auch bei ausgeblendeten Läufen erhalten bleiben.
export function filterProgression(
    view: ReturnType<typeof progression>,
    selected: number,
    count: number,
) {
    const destination = destinationFilter(selected)
    if (
        Number.isInteger(destination) &&
        destination >= 0 &&
        destination < view.paths.length &&
        view.paths.length > 1
    )
        return {filter: selected, groups: [{index: destination, paths: view.paths[destination]}]}
    const filter =
        selected === -2 && view.issues > 0
            ? -2
            : selected >= 0 && selected < count && count > 1
              ? selected
              : -1
    const groups = view.paths.flatMap((paths, index) => {
        if (filter === -1) return [{index, paths}]
        const visible = paths.filter(path =>
            filter === -2 ? path.missing || path.duplicate : path.origin?.heat === filter,
        )
        return visible.length ? [{index, paths: visible}] : []
    })
    return {filter, groups}
}
