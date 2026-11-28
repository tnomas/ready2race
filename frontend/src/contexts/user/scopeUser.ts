import {
    AccessContext,
    eventContext,
    hasPrivilege,
    outsideContext,
    privilegeScope,
    privilegesIn,
} from '@authorization/access.ts'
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
 * Verengt auf die Verwaltung außerhalb einer Veranstaltung: den gewählten Ausrichter (`organizerId`, bei genau
 * einem erreichbaren dieser), sonst die Plattform (ADR-0123, ADR-0127).
 */
export const scopeUserOutside = (user: User): User =>
    user.loggedIn ? scopeUser(user, outsideContext(user.organizerId)) : user

/** Verengt auf eine Veranstaltung. */
export const scopeUserToEvent = (
    user: User,
    eventId: string,
    facts?: {organizerId?: string; published?: boolean},
): User =>
    user.loggedIn && user.grants ? scopeUser(user, eventContext(user.grants, eventId, facts)) : user
