import {it, expect} from 'vitest'
import {progression} from './progression'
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
