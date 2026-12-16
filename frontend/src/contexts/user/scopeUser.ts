import {createRegistrationOwn} from '@authorization/privileges.ts'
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

/**
 * Verengt auf eine Veranstaltung mit dem, was ihre geladene Antwort sagt: Der Ausrichter der
 * Veranstaltung entscheidet, ob eine Zuweisung beim Ausrichter hier gilt. Ohne ihn ließe die
 * Oberfläche die Leitung eines Ausrichters an der Veranstaltung eines anderen alles bedienen (der
 * Server weist dort jede Anfrage ab). Nur die Antwort zu genau dieser Veranstaltung zählt – beim
 * Wechsel steht kurz noch die vorige; bis die Antwort da ist, bleibt der Ausrichter offen.
 */
export const scopeUserAtEvent = (
    user: User,
    eventId: string,
    loaded?: {id: string; organizerId?: string} | null,
): User =>
    scopeUserToEvent(
        user,
        eventId,
        loaded?.id === eventId ? {organizerId: loaded.organizerId} : undefined,
    )

/** Anlegen und Ändern der Vereinsmeldung nutzen beide POST /register. */
export const canRegisterClub = (user: User) =>
    user.loggedIn && Boolean(user.clubId) && user.checkPrivilege(createRegistrationOwn)
