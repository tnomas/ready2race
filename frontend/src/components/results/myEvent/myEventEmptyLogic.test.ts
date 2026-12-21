import {describe, expect, it} from 'vitest'
import {linkedPersonsAtEvent, withoutBandPath} from './myEventEmptyLogic'

const mia = {
    participantId: 'p1',
    firstname: 'Mia',
    lastname: 'Hansen',
    clubName: 'FRC',
    events: [{eventId: 'e1'}],
}
const jonas = {...mia, participantId: 'p2', firstname: 'Jonas', events: [{eventId: 'e2'}]}

describe('linkedPersonsAtEvent', () => {
    it('nennt nur Personen, die an der Veranstaltung gemeldet sind', () => {
        expect(linkedPersonsAtEvent([mia, jonas], 'e1')).toEqual([mia])
    })
    it('ist leer ohne Daten', () => {
        expect(linkedPersonsAtEvent(null, 'e1')).toEqual([])
    })
})

describe('withoutBandPath', () => {
    it('führt Unangemeldete zur Anmeldung', () => {
        expect(withoutBandPath(false, null, 'e1')).toBe('login')
        expect(withoutBandPath(false, [mia], 'e1')).toBe('login')
    })
    it('bietet nichts an, solange die Verbindungen fehlen', () => {
        expect(withoutBandPath(true, undefined, 'e1')).toBe('none')
    })
    it('verweist ohne Verbindung an den Verein', () => {
        expect(withoutBandPath(true, [], 'e1')).toBe('askClub')
    })
    it('öffnet direkt, wenn eine verbundene Person hier gemeldet ist', () => {
        expect(withoutBandPath(true, [jonas, mia], 'e1')).toBe('open')
    })
    it('sagt es, wenn keine verbundene Person hier gemeldet ist', () => {
        expect(withoutBandPath(true, [jonas], 'e1')).toBe('notHere')
    })
})
