import {expect, it} from 'vitest'
import {destinations, knockoutSize} from './roundPreview'

it('ordnet Setzplätze den Folgeläufen zu und lässt ausgeschiedene Teams aus', () => {
    const targets = destinations([
        {participants: [{seed: 2}, {seed: 3}]},
        {participants: [{seed: 1}]},
    ])
    expect(targets.get(1)).toEqual([1])
    expect(targets.get(2)).toEqual([0])
    expect(targets.has(4)).toBe(false)
})

it('erkennt mehrdeutige Setzplätze auch innerhalb eines Laufs', () => {
    expect(destinations([{participants: [{seed: 1}, {seed: 1}]}]).get(1)).toEqual([0, 0])
})

it('zeigt Freilose bei unvollständigem Feld', () => {
    expect(knockoutSize(6)).toEqual({rounds: 3, byes: 2})
    expect(knockoutSize(128)).toEqual({rounds: 7, byes: 0})
})

it('zeigt keine Vorschau für ungültige Teamzahlen', () => {
    for (const teams of [0, 2, 4.5, 129, NaN]) expect(knockoutSize(teams)).toBeUndefined()
})
