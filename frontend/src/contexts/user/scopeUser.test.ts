import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {scopeUserOutside} from './scopeUser.ts'
import type {AuthenticatedUser} from './UserContext.ts'

/** Gegenstück zur Auflösung ohne Objekt (`RequestContextResolver`, ADR-0123/0127). */
const grant = (where: Partial<GrantDto>): GrantDto => ({
    privilegeId: 'p',
    action: 'UPDATE',
    resource: 'TEMPLATE',
    scope: 'GLOBAL',
    ...where,
})

const user = (grants: GrantDto[], organizerId?: string): AuthenticatedUser => ({
    language: 'de',
    changeLanguage: async () => undefined,
    loggedIn: true,
    id: 'u',
    login: () => undefined,
    logout: () => undefined,
    checkPrivilege: () => true,
    getPrivilegeScope: () => 'GLOBAL',
    grants,
    organizers: organizerId ? [{id: organizerId}] : [],
    organizerId,
    selectOrganizer: () => undefined,
    refreshSession: async () => undefined,
})

const updateTemplate = {action: 'UPDATE', resource: 'TEMPLATE', scope: 'GLOBAL'} as const

describe('Verwaltung außerhalb einer Veranstaltung (scopeUserOutside)', () => {
    it('mit gewähltem Ausrichter gelten seine Zuweisungen, die eines anderen nicht', () => {
        const scoped = scopeUserOutside(user([grant({organizerId: 'org-b'})], 'org-a'))
        expect(scoped.loggedIn && scoped.accessContext).toEqual({
            kind: 'organizer',
            organizerId: 'org-a',
        })
        expect(scoped.checkPrivilege(updateTemplate)).toBe(false)
        expect(
            scopeUserOutside(user([grant({organizerId: 'org-a'})], 'org-a')).checkPrivilege(
                updateTemplate,
            ),
        ).toBe(true)
    })

    it('ohne Auswahl die Plattform: nur Zuweisungen ohne Kontext', () => {
        const scoped = scopeUserOutside(user([grant({}), grant({organizerId: 'org-a'})]))
        expect(scoped.loggedIn && scoped.accessContext).toEqual({kind: 'platform'})
        expect(scoped.checkPrivilege(updateTemplate)).toBe(true)
        expect(
            scopeUserOutside(user([grant({organizerId: 'org-a'})])).checkPrivilege(updateTemplate),
        ).toBe(false)
    })
})
