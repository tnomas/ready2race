import type {FormSetupMatch} from './common'

// Dieselben Setzplätze wie im Formular verwenden, auch bei manueller Verteilung.
export function destinations(matches: Pick<FormSetupMatch, 'participants'>[]) {
    const targets = new Map<number, number[]>()
    matches.forEach((match, index) => {
        for (const {seed} of match.participants) {
            const previous = targets.get(seed) ?? []
            previous.push(index)
            targets.set(seed, previous)
        }
    })
    return targets
}

export function knockoutSize(teams: number) {
    if (!Number.isInteger(teams) || teams < 3 || teams > 128) return undefined
    const rounds = Math.ceil(Math.log2(teams))
    return {rounds, byes: 2 ** rounds - teams}
}
