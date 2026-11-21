import {describe, expect, it} from 'vitest'
import {compareStartNumberDeregisteredLast, shuffle, teamDetailLine} from './helpers'

describe('shuffle', () => {
    it('liefert ein Array mit allen Elementen und verändert die Eingabe nicht', () => {
        const input = [1, 2, 3, 4, 5, 6, 7, 8]
        const copy = [...input]
        const result = shuffle(input)
        expect(Array.isArray(result)).toBe(true)
        expect(result).toHaveLength(input.length)
        expect([...result].sort()).toEqual(copy)
        expect(input).toEqual(copy)
        expect(result).not.toBe(input)
    })

    it('verarbeitet eine leere Liste', () => {
        expect(shuffle([])).toEqual([])
    })
})

describe('teamDetailLine', () => {
    it('verbindet Meldungsnummer und Teamname, leere Teile fallen weg', () => {
        expect(teamDetailLine('Meldungsnr. 3', 'Kiel 2')).toBe('Meldungsnr. 3 | Kiel 2')
        expect(teamDetailLine('Meldungsnr. 3', null)).toBe('Meldungsnr. 3')
        expect(teamDetailLine(undefined, ' ')).toBe('')
    })
})

describe('compareStartNumberDeregisteredLast', () => {
    it('ordnet nach Startnummer und stellt abgemeldete Boote ans Ende', () => {
        const teams = [
            {startNumber: 1, deregistered: true},
            {startNumber: 3, deregistered: false},
            {startNumber: 2, deregistered: false},
        ]
        expect([...teams].sort(compareStartNumberDeregisteredLast).map(t => t.startNumber)).toEqual([
            2, 3, 1,
        ])
    })
})
