import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {canRegisterClub, scopeUserAtEvent, scopeUserOutside} from './scopeUser.ts'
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

describe('In einer Veranstaltung (scopeUserAtEvent)', () => {
    const updateEvent = {action: 'UPDATE', resource: 'EVENT', scope: 'GLOBAL'} as const
    const leadOfA = user([grant({resource: 'EVENT', organizerId: 'org-a'})], 'org-a')

    it('die Leitung eines Ausrichters hat an der Veranstaltung eines anderen keine Rechte', () => {
        const scoped = scopeUserAtEvent(leadOfA, 'ev-b', {id: 'ev-b', organizerId: 'org-b'})
        expect(scoped.checkPrivilege(updateEvent)).toBe(false)
    })

    it('an einer Veranstaltung des eigenen Ausrichters gelten ihre Rechte', () => {
        const scoped = scopeUserAtEvent(leadOfA, 'ev-a', {id: 'ev-a', organizerId: 'org-a'})
        expect(scoped.checkPrivilege(updateEvent)).toBe(true)
    })

    it('die Antwort einer anderen Veranstaltung zählt nicht (beim Wechsel steht kurz die vorige)', () => {
        const scoped = scopeUserAtEvent(leadOfA, 'ev-a', {id: 'ev-b', organizerId: 'org-b'})
        expect(scoped.loggedIn && scoped.accessContext).toMatchObject({
            kind: 'event',
            eventId: 'ev-a',
            organizerId: undefined,
        })
        expect(scoped.checkPrivilege(updateEvent)).toBe(true)
    })

    it('eine Zuweisung an genau dieser Veranstaltung gilt unabhängig vom Ausrichter', () => {
        const helper = user([grant({resource: 'EVENT', eventId: 'ev-b'})])
        const scoped = scopeUserAtEvent(helper, 'ev-b', {id: 'ev-b', organizerId: 'org-b'})
        expect(scoped.checkPrivilege(updateEvent)).toBe(true)
    })
})

it('Vereinsmeldung erfordert Verein und Erstellrecht in der Veranstaltung', () => {
    const member = {
        ...user([grant({action: 'CREATE', resource: 'REGISTRATION', scope: 'OWN', eventId: 'a'})]),
        clubId: 'club',
    }
    expect(canRegisterClub(scopeUserAtEvent(member, 'a'))).toBe(true)
    expect(canRegisterClub(scopeUserAtEvent(member, 'b'))).toBe(false)
    expect(canRegisterClub(scopeUserAtEvent({...member, clubId: undefined}, 'a'))).toBe(false)
    expect(
        canRegisterClub(
            scopeUserAtEvent(
                {
                    ...member,
                    grants: [grant({action: 'READ', resource: 'REGISTRATION', scope: 'OWN'})],
                },
                'a',
            ),
        ),
    ).toBe(false)
})
