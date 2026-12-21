import {it, expect} from 'vitest'
import {progression, filterProgression, progressionEntries} from './progression'
const heat = (teams: string, ...seeds: number[]) => ({
    teams,
    participants: seeds.map(seed => ({seed})),
})
it('verfolgt Setzplätze zurück zum tatsächlichen Vorlauf und Zieleinlauf', () => {
    const view = progression([heat('3'), heat('3')], [heat('2', 1, 4), heat('2', 2, 3)])
    expect(view.paths[0].map(p => p.origin)).toEqual([
        {heat: 0, place: 1},
        {heat: 0, place: 2},
    ])
    expect(view.paths[1].map(p => p.origin)).toEqual([
        {heat: 1, place: 1},
        {heat: 1, place: 2},
    ])
    expect(view.remaining).toBe(2)
    expect(view.issues).toBe(0)
})
it('zeigt doppelte und bei voller Belegung nicht erreichbare Ziele', () => {
    const view = progression([heat('2')], [heat('2', 1, 3), heat('1', 1)])
    expect(view.issues).toBe(3)
    expect(view.paths[0][1].missing).toBe(true)
    expect(view.paths[1][0].duplicate).toBe(true)
})
it('leitet aus offenen Feldern keine sichere Zahl ausgeschiedener Teams ab', () => {
    const view = progression([heat('')], [heat('2', 1, 8)])
    expect(view.paths[0][0].origin).toEqual({heat: 0, place: 1})
    expect(view.paths[0][1].missing).toBe(false)
    expect(view.remaining).toBeUndefined()
})
it('zeigt die manuelle Zuordnung in der gewählten Reihenfolge', () => {
    const view = progression([heat('1'), heat('2')], [heat('2', 3, 1)])
    expect(view.paths[0].map(p => p.origin)).toEqual([
        {heat: 1, place: 2},
        {heat: 0, place: 1},
    ])
})
it('behält Zielpositionen beim Filtern und fällt bei entferntem Lauf auf alle zurück', () => {
    const view = progression([heat('3'), heat('3')], [heat('2', 1, 4), heat('2', 2, 3)])
    expect(filterProgression(view, 1, 2).groups.map(g => g.index)).toEqual([1])
    expect(filterProgression(view, 2, 2).groups).toHaveLength(2)
    expect(filterProgression(view, -2, 2).filter).toBe(-1)
})
it('zeigt im Prüfmodus beide Kopien und fehlende Wege ohne gültige Plätze', () => {
    const view = progression([heat('2')], [heat('3', 1, 2, 4), heat('1', 1)])
    expect(filterProgression(view, -2, 1).groups.map(g => g.paths.map(p => p.seed))).toEqual([
        [1, 4],
        [1],
    ])
})

it('verbindet Gruppenplätze unabhängig von den Setzplätzen der Einzelrennen', () => {
    const match = {...heat('2', 2, 1), executionOrder: 1}
    const groups = [
        {...heat('2', 1, 4), matches: [match], matchTeams: 2},
        {...heat('2', 2, 3), matches: [match], matchTeams: 2},
    ]
    const entries = progressionEntries({isGroupRound: true, groups, matches: [match]})
    const final = progressionEntries({isGroupRound: false, groups, matches: [match]})
    expect(progression(entries, final).paths[0].map(p => p.origin)).toEqual([
        {heat: 1, place: 1},
        {heat: 0, place: 1},
    ])
    expect(progression([heat('4')], entries).paths[1].map(p => p.seed)).toEqual([2, 3])
    expect(filterProgression(progression(entries, entries), 1, 2).groups.map(g => g.index)).toEqual(
        [1],
    )
})

it('zeigt alle Herkunftsplätze eines Ziels und fällt bei gelöschtem Ziel zurück', () => {
    const view = progression([heat('2'), heat('2')], [heat('2', 1, 4), heat('2', 3, 2)])
    expect(filterProgression(view, -4, 2).groups).toEqual([{index: 1, paths: view.paths[1]}])
    expect(filterProgression(view, -5, 2).filter).toBe(-1)
    expect(filterProgression(progression([heat('2')], [heat('2', 1, 2)]), -3, 1).filter).toBe(-1)
})
