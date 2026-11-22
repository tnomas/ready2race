import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {isOrganizerRequired, organizerHeaderValue, organizersOfGrants} from './organizerHeader.ts'

const grant = (g: Partial<GrantDto>): GrantDto => ({
    privilegeId: 'p',
    action: 'READ',
    resource: 'TEMPLATE',
    scope: 'GLOBAL',
    ...g,
})

describe('organizerHeader', () => {
    it('sendet nichts ohne oder mit genau einem Ausrichter', () => {
        expect(organizerHeaderValue(undefined, null)).toBeUndefined()
        expect(organizerHeaderValue([grant({})], null)).toBeUndefined()
        expect(organizerHeaderValue([grant({organizerId: 'a'}), grant({eventId: 'e', eventOrganizerId: 'a'})], 'b')).toBeUndefined()
    })

    it('zählt Zuweisungen an Veranstaltungen über deren Ausrichter', () => {
        expect(organizersOfGrants([grant({organizerId: 'b'}), grant({eventId: 'e', eventOrganizerId: 'a'})])).toEqual(['a', 'b'])
    })

    it('nimmt bei mehreren die gemerkte Auswahl, sonst den ersten', () => {
        const grants = [grant({organizerId: 'b'}), grant({organizerId: 'a'})]
        expect(organizerHeaderValue(grants, 'b')).toBe('b')
        expect(organizerHeaderValue(grants, 'x')).toBe('a')
        expect(organizerHeaderValue(grants, null)).toBe('a')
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
