import {describe, expect, it} from 'vitest'
import type {
    AppUserInvitationDto,
    GrantDto,
    PrivilegeDto,
    RoleAssignmentDto,
    RoleDto,
} from '@api/types.gen.ts'
import {
    invitationRows,
    assignableRolesInContext,
    canReadOrganizerTeam,
    dialogRoleIds,
    eventAssignmentCount,
    peopleToLoad,
    roleChangeSteps,
    rowEditable,
    teamErrorKey,
    teamRows,
} from './teamLogic.ts'

const priv = (
    action: PrivilegeDto['action'],
    resource: PrivilegeDto['resource'],
): PrivilegeDto => ({
    id: `${action}-${resource}`,
    action,
    resource,
    scope: 'GLOBAL',
})

const role = (name: string, assignable: boolean, privileges: PrivilegeDto[]): RoleDto => ({
    id: `role-${name}`,
    name,
    static: true,
    level: 'ORGANIZER',
    assignable,
    privileges,
})

const assignment = (id: string, userId: string, roleId: string): RoleAssignmentDto => ({
    id,
    userId,
    roleId,
    eventId: 'event-1',
})

describe('assignableRolesInContext', () => {
    it('nur vergebbare Rollen ohne Plattform-Recht, nach Name', () => {
        const roles = [
            role('Zeitnahme', true, [priv('UPDATE', 'TIMING')]),
            role('Betreiber', true, [priv('UPDATE', 'SYSTEM')]),
            role('Kasse', false, [priv('UPDATE', 'INVOICE')]),
            role('Meldestelle', true, [priv('UPDATE', 'REGISTRATION'), priv('READ', 'CLUB')]),
            role('Vereinsvertretung', true, [priv('UPDATE', 'CLUB')]),
        ]
        expect(assignableRolesInContext(roles).map(r => r.name)).toEqual([
            'Meldestelle',
            'Zeitnahme',
        ])
    })
})

describe('teamRows', () => {
    it('setzt Namen und Rollen ein und sortiert nach Name, dann Rolle', () => {
        const people = new Map([
            ['u1', {id: 'u1', name: 'Zoe Zander', email: 'z@x'}],
            ['u2', {id: 'u2', name: 'Anna Amsel'}],
        ])
        const roles = new Map([
            ['r1', 'Zeitnahme'],
            ['r2', 'Kasse'],
        ])
        const rows = teamRows(
            [
                assignment('a1', 'u1', 'r1'),
                assignment('a2', 'u2', 'r1'),
                assignment('a3', 'u2', 'r2'),
            ],
            people,
            roles,
        )
        expect(rows.map(r => `${r.name}/${r.roleName}`)).toEqual([
            'Anna Amsel/Kasse',
            'Anna Amsel/Zeitnahme',
            'Zoe Zander/Zeitnahme',
        ])
        expect(rows[2].email).toBe('z@x')
    })

    it('unbekannte Konten und Rollen zeigen ihre Kennung', () => {
        const rows = teamRows([assignment('a1', 'u9', 'r9')], new Map(), new Map())
        expect(rows[0]).toMatchObject({name: 'u9', roleName: 'r9'})
    })

    it('übernimmt createdAt, wenn der Server es liefert', () => {
        const withDate = {...assignment('a1', 'u1', 'r1'), createdAt: '2026-11-22T10:00:00'}
        expect(teamRows([withDate], new Map(), new Map())[0].createdAt).toBe('2026-11-22T10:00:00')
    })
})

describe('peopleToLoad', () => {
    it('je Konto einmal über mehrere Listen', () => {
        expect(
            peopleToLoad(
                [assignment('a', 'u1', 'r1'), assignment('b', 'u1', 'r2')],
                [assignment('c', 'u2', 'r1')],
            ),
        ).toEqual(['u1', 'u2'])
    })
})

describe('roleChangeSteps', () => {
    it('neue Zuweisung, dann alte entfernen', () => {
        expect(roleChangeSteps({assignmentId: 'a1', userId: 'u1', roleId: 'r1'}, 'r2')).toEqual({
            assign: {userId: 'u1', roleId: 'r2'},
            remove: 'a1',
        })
    })
    it('gleiche Rolle: nichts zu tun', () => {
        expect(roleChangeSteps({assignmentId: 'a1', userId: 'u1', roleId: 'r1'}, 'r1')).toBeNull()
    })
})

describe('teamErrorKey', () => {
    it('ordnet Fehlercodes vor Status zu', () => {
        expect(teamErrorKey(403, 'SELF_ASSIGNMENT')).toBe('team.error.self')
        expect(teamErrorKey(409, 'CANNOT_ASSIGN_ROLES')).toBe('team.error.subset')
        expect(teamErrorKey(403, 'PRIVILEGES_BEYOND_OWN')).toBe('team.error.subset')
        expect(teamErrorKey(409, 'EMAIL_IN_USE')).toBe('team.error.emailInUse')
    })
    it('sonst nach Status', () => {
        expect(teamErrorKey(409)).toBe('team.error.context')
        expect(teamErrorKey(403)).toBe('team.error.forbidden')
        expect(teamErrorKey(404)).toBe('team.error.notFound')
        expect(teamErrorKey(500)).toBe('team.error.unexpected')
        expect(teamErrorKey(undefined)).toBe('team.error.unexpected')
    })
})

describe('rowEditable', () => {
    it('die eigene Zuweisung nie, sonst mit Schreibrecht', () => {
        expect(rowEditable({userId: 'me'}, 'me', true)).toBe(false)
        expect(rowEditable({userId: 'u1'}, 'me', true)).toBe(true)
        expect(rowEditable({userId: 'u1'}, 'me', false)).toBe(false)
    })
})

describe('dialogRoleIds', () => {
    const a = (
        roleId: string,
        where: {organizerId?: string; eventId?: string},
    ): RoleAssignmentDto => ({
        id: `${roleId}-${where.organizerId ?? ''}-${where.eventId ?? ''}`,
        userId: 'u1',
        roleId,
        ...where,
    })
    it('ohne Kontext und beim Ausrichter der Verwaltung, nie an einer Veranstaltung', () => {
        const list = [
            a('platform', {}),
            a('lead', {organizerId: 'org-a'}),
            a('other', {organizerId: 'org-b'}),
            a('judge', {eventId: 'event-1'}),
        ]
        expect(dialogRoleIds(list, 'org-a')).toEqual(['platform', 'lead'])
        expect(dialogRoleIds(list, undefined)).toEqual(['platform', 'lead', 'other'])
        expect(eventAssignmentCount(list)).toBe(1)
    })
})

describe('Team des Ausrichters lesend unter der Veranstaltung', () => {
    const staff = (where: Partial<GrantDto>): GrantDto => ({
        privilegeId: 'read-staff',
        action: 'READ',
        resource: 'STAFF',
        scope: 'GLOBAL',
        ...where,
    })
    it('nur mit READ STAFF beim Ausrichter oder plattformweit (sonst 403 beim Abruf)', () => {
        expect(canReadOrganizerTeam([staff({organizerId: 'org-a'})], 'org-a')).toBe(true)
        expect(canReadOrganizerTeam([staff({})], 'org-a')).toBe(true)
        expect(
            canReadOrganizerTeam([staff({eventId: 'ev-1', eventOrganizerId: 'org-a'})], 'org-a'),
        ).toBe(false)
        expect(canReadOrganizerTeam([staff({organizerId: 'org-b'})], 'org-a')).toBe(false)
    })
    it('ohne grants (älteres Backend) wie bisher: abrufen', () => {
        expect(canReadOrganizerTeam(undefined, 'org-a')).toBe(true)
    })
})

describe('invitationRows (offene Einladungen im Team)', () => {
    const invitation = (
        id: string,
        expiresAt: string,
        roleIds: string[],
    ): AppUserInvitationDto => ({
        id,
        email: `${id}@example.org`,
        firstname: 'Neu',
        lastname: id,
        language: 'DE',
        expiresAt,
        createdAt: '2026-11-20T10:00:00',
        roles: roleIds.map(r => ({
            id: r,
            name: `db-${r}`,
            static: true,
            level: 'EVENT',
            assignable: true,
            privileges: [],
        })),
    })
    const now = new Date('2026-11-22T12:00:00')
    const names = new Map([['judge', 'Schiedsrichter']])

    it('gültige vor abgelaufenen, Rollen mit Anzeigenamen', () => {
        const rows = invitationRows(
            [
                invitation('alt', '2026-11-21T12:00:00', ['judge']),
                invitation('neu', '2026-11-29T12:00:00', ['judge', 'other']),
            ],
            names,
            now,
        )
        expect(rows.map(r => [r.id, r.expired])).toEqual([
            ['neu', false],
            ['alt', true],
        ])
        expect(rows[0].name).toBe('Neu neu')
        expect(rows[0].roles).toBe('Schiedsrichter, db-other')
    })
})
