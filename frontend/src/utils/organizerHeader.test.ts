import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {
    isOrganizerRequired,
    needsOrganizerChoice,
    organizerHeaderValue,
    organizersOfGrants,
    reachableOrganizers,
    selectedOrganizer,
} from './organizerHeader.ts'

const grant = (g: Partial<GrantDto>): GrantDto => ({
    privilegeId: 'p',
    action: 'READ',
    resource: 'TEMPLATE',
    scope: 'GLOBAL',
    ...g,
})

const a = {id: 'a', name: 'Ausrichter A', shortName: 'a'}
const b = {id: 'b', name: 'Ausrichter B', shortName: 'b'}

describe('erreichbare Ausrichter', () => {
    it('kommen aus der Sitzung, bei einem alten Backend aus den Zuweisungen', () => {
        expect(reachableOrganizers({organizers: [a, b], grants: []})).toEqual([a, b])
        expect(
            reachableOrganizers({
                grants: [grant({organizerId: 'b'}), grant({eventId: 'e', eventOrganizerId: 'a'})],
            }),
        ).toEqual([{id: 'a'}, {id: 'b'}])
        expect(reachableOrganizers(undefined)).toEqual([])
    })

    it('zählt Zuweisungen an Veranstaltungen über deren Ausrichter', () => {
        expect(
            organizersOfGrants([
                grant({organizerId: 'b'}),
                grant({eventId: 'e', eventOrganizerId: 'a'}),
            ]),
        ).toEqual(['a', 'b'])
    })
})

describe('Auswahl und Kopfzeile', () => {
    it('ein Ausrichter: er gilt, keine Kopfzeile, keine Auswahl nötig', () => {
        expect(selectedOrganizer([a], null)).toBe('a')
        expect(selectedOrganizer([a], 'b')).toBe('a')
        expect(organizerHeaderValue([a], 'a')).toBeUndefined()
        expect(needsOrganizerChoice([a], null)).toBe(false)
    })

    it('keiner erreichbar: nichts gewählt, keine Auswahl angeboten', () => {
        expect(selectedOrganizer([], 'a')).toBeUndefined()
        expect(needsOrganizerChoice([], null)).toBe(false)
    })

    it('mehrere: die gemerkte Auswahl, sonst keiner – kein stiller Rückfall auf den ersten', () => {
        expect(selectedOrganizer([a, b], 'b')).toBe('b')
        expect(organizerHeaderValue([a, b], 'b')).toBe('b')
        expect(selectedOrganizer([a, b], null)).toBeUndefined()
        expect(selectedOrganizer([a, b], 'x')).toBeUndefined()
        expect(organizerHeaderValue([a, b], 'x')).toBeUndefined()
        expect(needsOrganizerChoice([a, b], null)).toBe(true)
        expect(needsOrganizerChoice([a, b], 'a')).toBe(false)
    })
})

describe('isOrganizerRequired', () => {
    it('erkennt die Antwort ORGANIZER_REQUIRED', () => {
        expect(isOrganizerRequired(400, {message: 'x', errorCode: 'ORGANIZER_REQUIRED'})).toBe(true)
    })
    it('übergeht andere Fehler und Rümpfe', () => {
        expect(isOrganizerRequired(400, {message: 'x', errorCode: 'CAPTCHA_WRONG'})).toBe(false)
        expect(isOrganizerRequired(403, {errorCode: 'ORGANIZER_REQUIRED'})).toBe(false)
        expect(isOrganizerRequired(400, null)).toBe(false)
        expect(isOrganizerRequired(400, 'ORGANIZER_REQUIRED')).toBe(false)
    })
})
