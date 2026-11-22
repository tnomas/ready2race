import type {RoleAssignmentDto, RoleDto} from '@api/types.gen.ts'
import {isPlatformOnly} from '@authorization/access.ts'

/**
 * Reine Regeln der Team-Fläche (ADR-0124): wer an einer Veranstaltung bzw. beim Ausrichter welche
 * Rolle hat, welche Rollen der Betrachter hier vergeben kann und wie Server-Fehler lauten.
 */

/** Ein Konto, soweit die Team-Fläche es zeigt. */
export type TeamPerson = {id: string; name: string; email?: string}

export type TeamRow = {
    assignmentId: string
    userId: string
    name: string
    email?: string
    roleId: string
    roleName: string
    createdAt?: string
}

/**
 * Rollen, die im Kontext einer Veranstaltung oder eines Ausrichters vergeben werden können: Der
 * Server sagt mit `assignable`, ob der Betrachter alle Privilegien selbst deckt; Rollen mit einem
 * Plattform-Recht (Betreiber, Konten, Vereine, Material) bindet er nie an einen Kontext – dieselbe
 * Regel wie `RoleService.checkAssignableIn`. Systemverwaltete Rollen (Basisrolle, Vereinsvertretung,
 * Materialanbieter) tragen alle ein Plattform-Recht und fallen damit ebenfalls weg.
 */
export const assignableRolesInContext = (roles: RoleDto[]): RoleDto[] =>
    roles
        .filter(r => r.assignable)
        .filter(r => !r.privileges.some(p => isPlatformOnly(p.action, p.resource)))
        .sort((a, b) => a.name.localeCompare(b.name))

/** Zeilen der Liste, nach Name und Rolle sortiert; unbekannte Konten/Rollen mit Kennung. */
export const teamRows = (
    assignments: RoleAssignmentDto[],
    people: ReadonlyMap<string, TeamPerson>,
    roleNames: ReadonlyMap<string, string>,
): TeamRow[] =>
    assignments
        .map(a => {
            const person = people.get(a.userId)
            return {
                assignmentId: a.id,
                userId: a.userId,
                name: person?.name ?? a.userId,
                email: person?.email,
                roleId: a.roleId,
                roleName: roleNames.get(a.roleId) ?? a.roleId,
                createdAt: (a as RoleAssignmentDto & {createdAt?: string}).createdAt,
            }
        })
        .sort((a, b) => a.name.localeCompare(b.name) || a.roleName.localeCompare(b.roleName))

/** Die Konten, deren Namen die Liste braucht (je Konto einmal). */
export const peopleToLoad = (...lists: RoleAssignmentDto[][]): string[] => [
    ...new Set(lists.flat().map(a => a.userId)),
]

/**
 * Rolle ändern heißt: neue Zuweisung anlegen, dann die alte entfernen (der Server kennt keine
 * Änderung einer Zuweisung). Ohne Wechsel (gleiche Rolle) gibt es nichts zu tun.
 */
export const roleChangeSteps = (
    row: Pick<TeamRow, 'assignmentId' | 'userId' | 'roleId'>,
    newRoleId: string,
): {assign: {userId: string; roleId: string}; remove: string} | null =>
    row.roleId === newRoleId
        ? null
        : {assign: {userId: row.userId, roleId: newRoleId}, remove: row.assignmentId}

export type TeamErrorKey =
    | 'team.error.self'
    | 'team.error.subset'
    | 'team.error.context'
    | 'team.error.forbidden'
    | 'team.error.notFound'
    | 'team.error.emailInUse'
    | 'team.error.unexpected'

/** Welche Meldung ein abgelehnter Aufruf der Team-Fläche zeigt. */
export const teamErrorKey = (status: number | undefined, errorCode?: string): TeamErrorKey => {
    if (errorCode === 'SELF_ASSIGNMENT') return 'team.error.self'
    if (errorCode === 'CANNOT_ASSIGN_ROLES' || errorCode === 'PRIVILEGES_BEYOND_OWN') {
        return 'team.error.subset'
    }
    if (errorCode === 'EMAIL_IN_USE') return 'team.error.emailInUse'
    switch (status) {
        case 409:
            return 'team.error.context'
        case 403:
            return 'team.error.forbidden'
        case 404:
            return 'team.error.notFound'
        default:
            return 'team.error.unexpected'
    }
}

/** Darf der Betrachter die Zeile ändern? Die eigene Zuweisung nie (Regel 2 des Servers). */
export const rowEditable = (row: Pick<TeamRow, 'userId'>, viewerId: string, canWrite: boolean) =>
    canWrite && row.userId !== viewerId
