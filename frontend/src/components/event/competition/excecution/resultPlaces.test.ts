import {describe, expect, it} from 'vitest'
import {sharedPlacesWithDifferentTimes} from './resultPlaces.ts'

const row = (place: string, timeString = '', failed = false) => ({place, timeString, failed})

describe('sharedPlacesWithDifferentTimes', () => {
    it('lässt ein totes Rennen zu: gleicher Platz, gleiche Zeit', () => {
        expect(
            sharedPlacesWithDifferentTimes([
                row('1', '4:00,1'),
                row('2', '4:05,0'),
                row('2', '4:05,0'),
            ]),
        ).toEqual([])
    })

    it('lässt einen geteilten Platz ohne Zeiten zu', () => {
        expect(sharedPlacesWithDifferentTimes([row('1'), row('1'), row('3')])).toEqual([])
    })

    it('meldet denselben Platz mit verschiedenen Zeiten', () => {
        expect(
            sharedPlacesWithDifferentTimes([
                row('2', '4:05,0'),
                row('2', '4:05,3'),
                row('1', '4:00,0'),
            ]),
        ).toEqual(['2'])
    })

    it('meldet einen geteilten Platz, wenn nur ein Boot eine Zeit trägt', () => {
        expect(sharedPlacesWithDifferentTimes([row('1', '4:00,0'), row('1')])).toEqual(['1'])
    })

    it('zählt ausgeschiedene Boote und offene Zeilen nicht', () => {
        expect(
            sharedPlacesWithDifferentTimes([
                row('1', '4:00,0'),
                row('1', '4:10,0', true),
                row('', '4:20,0'),
                row(''),
            ]),
        ).toEqual([])
    })

    it('nennt mehrere Plätze aufsteigend', () => {
        expect(
            sharedPlacesWithDifferentTimes([
                row('10', '1'),
                row('10', '2'),
                row('2', '3'),
                row('2', '4'),
            ]),
        ).toEqual(['2', '10'])
    })

    it('von Hand entschieden: gleiche Zeit, verschiedene Plätze sind kein Fehler', () => {
        expect(
            sharedPlacesWithDifferentTimes([
                row('1', '4:00,0'),
                row('2', '4:05,0'),
                row('3', '4:05,0'),
            ]),
        ).toEqual([])
    })
})
