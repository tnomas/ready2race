import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {outsideOrganizer} from './scopeUser.ts'

/** Gegenstück zur Auflösung ohne Objekt (`RequestContextResolver`, ADR-0123, AccessTest „Rückfall“). */
const grant = (where: Partial<GrantDto>): GrantDto => ({
    privilegeId: 'p',
    action: 'READ',
    resource: 'EVENT',
    scope: 'GLOBAL',
    ...where,
})

describe('Ausrichter der Verwaltung (outsideOrganizer)', () => {
    it('nur Zuweisungen ohne Kontext: kein Ausrichter (Plattform)', () => {
        expect(outsideOrganizer([grant({})], null)).toBeUndefined()
        expect(outsideOrganizer(undefined, null)).toBeUndefined()
    })
    it('genau ein Ausrichter aus Zuweisungen beim Ausrichter oder an seinen Veranstaltungen', () => {
        expect(
            outsideOrganizer(
                [grant({}), grant({eventId: 'ev-1', eventOrganizerId: 'org-a'})],
                'org-b',
            ),
        ).toBe('org-a')
        expect(outsideOrganizer([grant({organizerId: 'org-a'})], null)).toBe('org-a')
    })
    it('mehrere: die gemerkte Auswahl, sonst der erste (wie die Kopfzeile)', () => {
        const grants = [grant({organizerId: 'org-b'}), grant({organizerId: 'org-a'})]
        expect(outsideOrganizer(grants, 'org-b')).toBe('org-b')
        expect(outsideOrganizer(grants, 'org-x')).toBe('org-a')
    })
})
