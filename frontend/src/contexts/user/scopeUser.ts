import {
    AccessContext,
    eventContext,
    hasPrivilege,
    outsideContext,
    privilegeScope,
    privilegesIn,
} from '@authorization/access.ts'
import {organizerHeaderValue, organizersOfGrants} from '@utils/organizerHeader.ts'
import type {GrantDto} from '@api/types.gen.ts'
import type {User} from './UserContext.ts'

/**
 * Derselbe Nutzer, verengt auf einen Kontext (ADR-0124): `checkPrivilege` und `getPrivilegeScope`
 * prüfen nur noch, was dort gilt - wie `Access.narrow` auf dem Server. Ohne `grants` (Backend vor
 * ADR-0115) und für Unangemeldete bleibt der Nutzer unverändert.
 */
export const scopeUser = (user: User, context: AccessContext): User => {
    if (!user.loggedIn || user.grants === undefined) return user
    const privileges = privilegesIn(user.grants, context, user.materialProviderId)
    return {
        ...user,
        accessContext: context,
        checkPrivilege: privilege => hasPrivilege(privileges, privilege),
        getPrivilegeScope: (action, resource) => privilegeScope(privileges, action, resource),
    }
}

/**
 * Der Ausrichter der Anfragen ohne Veranstaltung: die Auswahl der Kopfzeile bei mehreren, sonst der
 * einzige, an den die Zuweisungen binden (ADR-0123).
 */
export const outsideOrganizer = (
    grants: GrantDto[] | undefined,
    stored: string | null,
): string | undefined => {
    const organizers = organizersOfGrants(grants)
    return (
        organizerHeaderValue(grants, stored) ??
        (organizers.length === 1 ? organizers[0] : undefined)
    )
}

/** Verengt auf die Verwaltung außerhalb einer Veranstaltung. */
export const scopeUserOutside = (user: User, stored: string | null): User =>
    user.loggedIn ? scopeUser(user, outsideContext(outsideOrganizer(user.grants, stored))) : user

/** Verengt auf eine Veranstaltung. */
export const scopeUserToEvent = (
    user: User,
    eventId: string,
    facts?: {organizerId?: string; published?: boolean},
): User =>
    user.loggedIn && user.grants ? scopeUser(user, eventContext(user.grants, eventId, facts)) : user
