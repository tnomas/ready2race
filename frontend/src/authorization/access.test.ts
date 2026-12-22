import {describe, expect, it} from 'vitest'
import type {Action, GrantDto, Resource, Scope} from '@api/types.gen.ts'
import {
    AccessContext,
    eventContext,
    grantApplies,
    hasPrivilege,
    isOrganizerOnly,
    isPlatformOnly,
    isPlatformOperator,
    outsideContext,
    privilegeScope,
    privilegesIn,
} from './access.ts'

const orgA = 'org-a'
const orgB = 'org-b'
const eventA1 = 'event-a1'
const eventA2 = 'event-a2'
const provider = 'provider-1'

let counter = 0
const grant = (
    action: Action,
    resource: Resource,
    scope: Scope,
    where: {organizer?: string; event?: string; eventOrganizer?: string} = {},
): GrantDto => ({
    privilegeId: `p-${action}-${resource}-${scope}-${counter++}`,
    action,
    resource,
    scope,
    organizerId: where.organizer,
    eventId: where.event,
    eventOrganizerId: where.eventOrganizer,
})

const ev = (
    id: string,
    organizerId: string,
    published = true,
    invitedProviders: string[] = [],
): AccessContext => ({kind: 'event', eventId: id, organizerId, published, invitedProviders})
const org = (id: string): AccessContext => ({kind: 'organizer', organizerId: id})
const platform: AccessContext = {kind: 'platform'}

describe('Regeln der zentralen Prüfung (Spiegel von AccessTest.kt)', () => {
    it('Zuweisung ohne Kontext gilt überall', () => {
        const g = grant('UPDATE', 'EVENT', 'GLOBAL')
        expect(grantApplies(g, ev(eventA1, orgA))).toBe(true)
        expect(grantApplies(g, org(orgB))).toBe(true)
        expect(grantApplies(g, platform)).toBe(true)
    })

    it('Zuweisung beim Ausrichter gilt nur bei ihm und seinen Veranstaltungen', () => {
        const g = grant('UPDATE', 'EVENT', 'GLOBAL', {organizer: orgA})
        expect(grantApplies(g, org(orgA))).toBe(true)
        expect(grantApplies(g, ev(eventA1, orgA))).toBe(true)
        expect(grantApplies(g, org(orgB))).toBe(false)
        expect(grantApplies(g, ev('event-b', orgB))).toBe(false)
        expect(grantApplies(g, platform)).toBe(false)
    })

    it('Zuweisung an einer Veranstaltung gilt nur dort', () => {
        const g = grant('READ', 'EVENT', 'GLOBAL', {event: eventA1, eventOrganizer: orgA})
        expect(grantApplies(g, ev(eventA1, orgA))).toBe(true)
        expect(grantApplies(g, ev(eventA2, orgA))).toBe(false)
        expect(grantApplies(g, org(orgA))).toBe(false)
    })

    it('Plattform-Rechte wirken nur ohne Kontext, Lesen von Konten und Vereinen auch beim Ausrichter', () => {
        expect(grantApplies(grant('UPDATE', 'USER', 'GLOBAL', {organizer: orgA}), org(orgA))).toBe(
            false,
        )
        expect(
            grantApplies(grant('UPDATE', 'SYSTEM', 'GLOBAL', {organizer: orgA}), org(orgA)),
        ).toBe(false)
        expect(
            grantApplies(
                grant('UPDATE', 'MATERIAL', 'GLOBAL', {organizer: orgA}),
                ev(eventA1, orgA),
            ),
        ).toBe(false)
        expect(grantApplies(grant('READ', 'CLUB', 'GLOBAL', {organizer: orgA}), org(orgA))).toBe(
            true,
        )
        expect(
            grantApplies(
                grant('READ', 'USER', 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
                ev(eventA1, orgA),
            ),
        ).toBe(true)
        expect(grantApplies(grant('UPDATE', 'USER', 'GLOBAL'), org(orgA))).toBe(true)
    })

    it('OWN an einer Veranstaltung braucht Veröffentlichung bzw. Einladung des Anbieters', () => {
        const club = grant('READ', 'REGISTRATION', 'OWN')
        expect(grantApplies(club, ev(eventA1, orgA, true))).toBe(true)
        expect(grantApplies(club, ev(eventA1, orgA, false))).toBe(false)
        expect(grantApplies(club, org(orgA))).toBe(true)

        const material = grant('UPDATE', 'MATERIAL', 'OWN')
        expect(grantApplies(material, ev(eventA1, orgA, true, [provider]), provider)).toBe(true)
        // Die Liste trägt wartende und angenommene Einladungen; wer abgelehnt hat, steht nicht darin.
        expect(grantApplies(material, ev(eventA1, orgA), provider)).toBe(false)
        expect(grantApplies(material, ev(eventA1, orgA, true, ['anderer']), provider)).toBe(false)
        expect(grantApplies(material, org(orgA), provider)).toBe(true)

        const self = grant('UPDATE', 'USER', 'OWN')
        expect(grantApplies(self, ev(eventA1, orgA, false))).toBe(true)
    })

    it('nur beim Ausrichter – welche Privilegien', () => {
        const all: [Action, Resource][] = (
            ['CREATE', 'READ', 'UPDATE', 'DELETE'] as Action[]
        ).flatMap(a =>
            (['EVENT', 'TEMPLATE', 'ROLE', 'STAFF', 'COMPETITION'] as Resource[]).map(
                r => [a, r] as [Action, Resource],
            ),
        )
        expect(all.filter(([a, r]) => isOrganizerOnly(a, r)).map(([a, r]) => `${a} ${r}`)).toEqual([
            'CREATE EVENT',
            'CREATE TEMPLATE',
            'CREATE ROLE',
            'UPDATE TEMPLATE',
            'UPDATE ROLE',
            'DELETE EVENT',
            'DELETE TEMPLATE',
            'DELETE ROLE',
        ])
    })

    it('Anlegen, Löschen, Kataloge und Rollen schreiben wirken nie aus einer Zuweisung an einer Veranstaltung', () => {
        const organizerOnly: [Action, Resource][] = [
            ['CREATE', 'EVENT'],
            ['DELETE', 'EVENT'],
            ['UPDATE', 'TEMPLATE'],
            ['CREATE', 'ROLE'],
            ['UPDATE', 'ROLE'],
            ['DELETE', 'ROLE'],
        ]
        for (const [a, r] of organizerOnly) {
            const atEvent = grant(a, r, 'GLOBAL', {event: eventA1, eventOrganizer: orgA})
            expect(grantApplies(atEvent, ev(eventA1, orgA)), `${a} ${r} an der Veranstaltung`).toBe(
                false,
            )
            expect(grantApplies(atEvent, org(orgA)), `${a} ${r} beim Ausrichter`).toBe(false)
            const atOrganizer = grant(a, r, 'GLOBAL', {organizer: orgA})
            expect(grantApplies(atOrganizer, ev(eventA1, orgA))).toBe(true)
            expect(grantApplies(atOrganizer, org(orgA))).toBe(true)
            expect(grantApplies(grant(a, r, 'GLOBAL'), ev(eventA1, orgA))).toBe(true)
        }
        const stillAtEvent: [Action, Resource][] = [
            ['READ', 'TEMPLATE'],
            ['READ', 'ROLE'],
            ['UPDATE', 'EVENT'],
            ['UPDATE', 'COMPETITION'],
            ['UPDATE', 'EXECUTION'],
            ['UPDATE', 'TIMING'],
            ['UPDATE', 'TASK'],
        ]
        for (const [a, r] of stillAtEvent) {
            expect(
                grantApplies(
                    grant(a, r, 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
                    ev(eventA1, orgA),
                ),
                `${a} ${r} an der Veranstaltung`,
            ).toBe(true)
        }
    })
})

describe('Plattform-Ressourcen', () => {
    it('Plattform-Ressourcen außer Lesen von Konten und Vereinen', () => {
        expect(isPlatformOnly('UPDATE', 'CLUB')).toBe(true)
        expect(isPlatformOnly('READ', 'CLUB')).toBe(false)
        expect(isPlatformOnly('READ', 'USER')).toBe(false)
        expect(isPlatformOnly('READ', 'MATERIAL')).toBe(true)
        expect(isPlatformOnly('READ', 'ADMINISTRATION')).toBe(true)
        expect(isPlatformOnly('UPDATE', 'EVENT')).toBe(false)
    })
})

describe('privilegesIn und Prüfung', () => {
    const nurDm = [
        grant('READ', 'EVENT', 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
        grant('UPDATE', 'COMPETITION', 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
        grant('UPDATE', 'TEMPLATE', 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
        grant('CREATE', 'EVENT', 'GLOBAL', {event: eventA1, eventOrganizer: orgA}),
        grant('READ', 'USER', 'OWN'),
    ]

    it('Konto nur an einer Veranstaltung: dort seine Rolle ohne „nur beim Ausrichter“', () => {
        const here = privilegesIn(nurDm, eventContext(nurDm, eventA1))
        expect(
            hasPrivilege(here, {action: 'UPDATE', resource: 'COMPETITION', scope: 'GLOBAL'}),
        ).toBe(true)
        expect(hasPrivilege(here, {action: 'UPDATE', resource: 'TEMPLATE', scope: 'GLOBAL'})).toBe(
            false,
        )
        expect(hasPrivilege(here, {action: 'CREATE', resource: 'EVENT', scope: 'GLOBAL'})).toBe(
            false,
        )
    })

    it('Konto nur an einer Veranstaltung: anderswo und in der Verwaltung nur das Eigene', () => {
        const other = privilegesIn(nurDm, eventContext(nurDm, eventA2))
        expect(other.map(p => `${p.action} ${p.resource} ${p.scope}`)).toEqual(['READ USER OWN'])
        const outside = privilegesIn(nurDm, outsideContext(orgA))
        expect(hasPrivilege(outside, {action: 'READ', resource: 'EVENT', scope: 'GLOBAL'})).toBe(
            false,
        )
        expect(privilegeScope(outside, 'READ', 'USER')).toBe('OWN')
    })

    it('Ausrichter der Veranstaltung kommt aus einer Zuweisung dort', () => {
        expect(eventContext(nurDm, eventA1)).toMatchObject({organizerId: orgA})
        expect(eventContext(nurDm, eventA2)).toMatchObject({organizerId: undefined})
        expect(eventContext(nurDm, eventA2, {organizerId: orgB})).toMatchObject({organizerId: orgB})
    })

    it('unbekannter Ausrichter der Veranstaltung: Zuweisungen beim Ausrichter gelten (großzügig)', () => {
        const leitung = [grant('UPDATE', 'EVENT', 'GLOBAL', {organizer: orgA})]
        expect(grantApplies(leitung[0], {kind: 'event', eventId: eventA2})).toBe(true)
        expect(grantApplies(leitung[0], ev(eventA2, orgB))).toBe(false)
    })

    it('je Privileg einmal, höchster Scope gewinnt', () => {
        const grants = [
            {...grant('READ', 'REGISTRATION', 'OWN'), privilegeId: 'x'},
            {...grant('READ', 'REGISTRATION', 'OWN', {organizer: orgA}), privilegeId: 'x'},
            grant('READ', 'REGISTRATION', 'GLOBAL', {organizer: orgA}),
        ]
        const list = privilegesIn(grants, org(orgA))
        expect(list).toHaveLength(2)
        expect(privilegeScope(list, 'READ', 'REGISTRATION')).toBe('GLOBAL')
    })

    it('Kontext außerhalb: Ausrichter oder Plattform', () => {
        expect(outsideContext(orgA)).toEqual({kind: 'organizer', organizerId: orgA})
        expect(outsideContext(undefined)).toEqual({kind: 'platform'})
    })
})

describe('Betreiber (isPlatformOperator, ADR-0127)', () => {
    it('nur ein volles Plattform-Recht aus einer Zuweisung ohne Kontext', () => {
        expect(isPlatformOperator([grant('READ', 'ADMINISTRATION', 'GLOBAL')])).toBe(true)
        expect(isPlatformOperator([grant('UPDATE', 'MATERIAL', 'GLOBAL')])).toBe(true)
    })
    it('nicht: beim Ausrichter, OWN, Lesen von Konten, Ressourcen des Ausrichters', () => {
        expect(
            isPlatformOperator([grant('READ', 'ADMINISTRATION', 'GLOBAL', {organizer: orgA})]),
        ).toBe(false)
        expect(isPlatformOperator([grant('UPDATE', 'USER', 'OWN')])).toBe(false)
        expect(isPlatformOperator([grant('READ', 'USER', 'GLOBAL')])).toBe(false)
        expect(isPlatformOperator([grant('UPDATE', 'TEMPLATE', 'GLOBAL')])).toBe(false)
        expect(isPlatformOperator(undefined)).toBe(false)
    })
})
