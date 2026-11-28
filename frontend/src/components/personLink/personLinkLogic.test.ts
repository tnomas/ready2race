import {describe, expect, it} from 'vitest'
import {
    canManageAccountLink,
    clubLinkActions,
    confirmOutcome,
    parsePersonSearch,
    personLinkCallbackUrl,
} from './personLinkLogic.ts'

describe('clubLinkActions', () => {
    it('ohne Verbindung und nach dem Lösen: einladen', () => {
        expect(clubLinkActions('NONE', true)).toEqual({invite: 'invite', release: null})
        expect(clubLinkActions('RELEASED', true)).toEqual({invite: 'invite', release: null})
    })
    it('eingeladen: erneut senden oder zurückziehen', () => {
        expect(clubLinkActions('INVITED', true)).toEqual({invite: 'resend', release: 'withdraw'})
    })
    it('verbunden: nur lösen', () => {
        expect(clubLinkActions('LINKED', true)).toEqual({invite: null, release: 'release'})
    })
    it('ohne E-Mail an der Person gibt es nichts zu senden', () => {
        expect(clubLinkActions('NONE', false)).toEqual({invite: null, release: null})
        expect(clubLinkActions('INVITED', false)).toEqual({invite: null, release: 'withdraw'})
    })
})

describe('confirmOutcome', () => {
    it('ordnet die Antworten des Servers', () => {
        expect(confirmOutcome(undefined, undefined)).toBe('linked')
        expect(confirmOutcome(404, undefined)).toBe('notFound')
        expect(confirmOutcome(409, 'PARTICIPANT_ALREADY_LINKED')).toBe('personTaken')
        expect(confirmOutcome(409, 'ACCOUNT_ALREADY_LINKED_IN_CLUB')).toBe('accountTaken')
        expect(confirmOutcome(500, undefined)).toBe('unexpected')
    })
})

describe('parsePersonSearch', () => {
    it('nimmt nur eine Kennung an', () => {
        expect(parsePersonSearch('6f1c1c55-8a56-4f8e-9d55-0b3f0d6c2b11')).toBe(
            '6f1c1c55-8a56-4f8e-9d55-0b3f0d6c2b11',
        )
        expect(parsePersonSearch('abc')).toBeUndefined()
        expect(parsePersonSearch(undefined)).toBeUndefined()
        expect(parsePersonSearch(42)).toBeUndefined()
    })
})

describe('personLinkCallbackUrl', () => {
    it('hängt die Seite an Ursprung und Basispfad', () => {
        expect(personLinkCallbackUrl('https://r2r.example', undefined)).toBe(
            'https://r2r.example/personLink/',
        )
        expect(personLinkCallbackUrl('https://r2r.example', 'app')).toBe(
            'https://r2r.example/app/personLink/',
        )
    })
})

describe('canManageAccountLink', () => {
    const granted =
        (...keys: string[]) =>
        (p: {action: string; resource: string; scope: string}) =>
            keys.includes(`${p.action}.${p.resource}.${p.scope}`)
    it('Vereinsvertretung (UPDATE CLUB OWN) und Betreiber (GLOBAL) pflegen die Verbindung', () => {
        expect(canManageAccountLink(granted('UPDATE.CLUB.OWN'))).toBe(true)
        expect(canManageAccountLink(granted('UPDATE.CLUB.GLOBAL'))).toBe(true)
    })
    it('ein Ausrichter-Konto, das den Verein nur liest, bekommt den Eintrag nicht angeboten', () => {
        expect(
            canManageAccountLink(granted('READ.CLUB.GLOBAL', 'UPDATE.REGISTRATION.GLOBAL')),
        ).toBe(false)
    })
})
