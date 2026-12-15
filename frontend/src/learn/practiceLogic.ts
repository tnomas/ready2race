export const roles = ['manager', 'club', 'helper', 'timer', 'referee'] as const
export type Role = (typeof roles)[number]
export const teams = ['Fjord', 'Elbe', 'Alster', 'Havel']
export const stages = ['enter', 'format', 'ready', 'measure', 'judge', 'done'] as const
export const training = {
    manager: {start: 0, end: 5, topic: 'start'},
    club: {start: 0, end: 1, topic: 'entries'},
    helper: {start: 2, end: 3, topic: 'day'},
    timer: {start: 3, end: 4, topic: 'timing'},
    referee: {start: 4, end: 5, topic: 'results'},
} as const

// Simulierte Laufzeiten in Hundertstelsekunden, unabhängig von echten Zeitnahmedaten.
export function race(duel: boolean, index: number) {
    const elapsed = [
        [6852, 6743, 6998, 6816],
        [7004, 6778, 6612, 6717],
        [6882, 6811, 6704, 6922],
    ]
    const order = (ids: number[], n: number) =>
        ids.map(id => ({id, time: elapsed[n][id]})).sort((a, b) => a.time - b.time)
    const first = order([0, 1], 0)
    const second = order([2, 3], 1)
    if (!duel) return order([0, 1, 2, 3], 0)
    return [first, second, order([first[0].id, second[0].id], 2)][index]
}
