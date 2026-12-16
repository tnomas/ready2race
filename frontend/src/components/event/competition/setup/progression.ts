import {fillSeedingList, getHighestTeamsCount, type FormSetupMatch} from './common'
import {destinations} from './roundPreview'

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
