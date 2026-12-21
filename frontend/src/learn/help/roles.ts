import type {Action, Resource, Scope} from '@api/types.gen.ts'
import {ROLE_IDS, ROLES, type RoleId} from './catalog.ts'

/**
 * Welche Rollen der Hilfe ein Konto wirklich hat (ADR-0136). Gelesen wird aus allen Zuweisungen
 * des Kontos, gleich an welcher Stelle sie gelten: Die Hilfe steht außerhalb einer Veranstaltung,
 * und wer nur an einer Veranstaltung Zeit nimmt, ist trotzdem „Zeitnahme“.
 */
export type RoleFacts = {
    loggedIn: boolean
    clubId?: string
    materialProviderId?: string
    /** Der weiteste Bereich, in dem das Konto das Recht irgendwo hält. */
    scope: (action: Action, resource: Resource) => Scope | undefined
    /** Hält das Konto das Recht plattformweit (Zuweisung ohne Ausrichter und Veranstaltung)? */
    platformWide: (action: Action, resource: Resource) => boolean
}

type Grant = {
    action: Action
    resource: Resource
    scope: Scope
    organizerId?: string
    eventId?: string
}

/** Die Fakten aus dem angemeldeten Konto; ohne `grants` (älterer Stand) gilt dessen Vereinigung. */
export function roleFacts(user: {
    loggedIn: boolean
    clubId?: string
    materialProviderId?: string
    grants?: Grant[]
    getPrivilegeScope: (action: Action, resource: Resource) => Scope | undefined
}): RoleFacts {
    const grants = user.grants
    const of = (action: Action, resource: Resource) =>
        (grants ?? []).filter(g => g.action === action && g.resource === resource)
    return {
        loggedIn: user.loggedIn,
        clubId: user.clubId,
        materialProviderId: user.materialProviderId,
        scope: (action, resource) => {
            if (!grants) return user.getPrivilegeScope(action, resource)
            const held = of(action, resource)
            if (held.some(g => g.scope === 'GLOBAL')) return 'GLOBAL'
            return held.length > 0 ? 'OWN' : undefined
        },
        platformWide: (action, resource) =>
            grants
                ? of(action, resource).some(
                      g => g.scope === 'GLOBAL' && !g.organizerId && !g.eventId,
                  )
                : user.getPrivilegeScope(action, resource) === 'GLOBAL',
    }
}

const HELPER_RESOURCES: readonly Resource[] = [
    'APP_EVENT_REQUIREMENT',
    'APP_QR_MANAGEMENT',
    'APP_COMPETITION_CHECK',
    'APP_CATERER',
]

/** Jede Rolle, deren Recht das Konto irgendwo hält – ohne Rücksicht darauf, ob eine andere sie einschließt. */
export function matchingRoles(facts: RoleFacts): RoleId[] {
    if (!facts.loggedIn) return []
    const full = (action: Action, resource: Resource) => facts.scope(action, resource) === 'GLOBAL'
    const any = (action: Action, resource: Resource) => facts.scope(action, resource) !== undefined
    const rules: Record<RoleId, boolean> = {
        spectator: false,
        athlete: false,
        club: Boolean(facts.clubId),
        helper: HELPER_RESOURCES.some(r => any('UPDATE', r) || any('READ', r)),
        raceOffice: full('UPDATE', 'REGISTRATION'),
        management: full('UPDATE', 'COMPETITION') || full('UPDATE', 'EXECUTION'),
        referee: full('UPDATE', 'LIVE_DASHBOARD'),
        timing: full('UPDATE', 'TIMING') || any('UPDATE', 'APP_TIMING'),
        speaker: full('READ', 'BOARD'),
        director: full('READ', 'STREAM'),
        displays: full('UPDATE', 'BOARD'),
        cash: full('CREATE', 'INVOICE') || full('UPDATE', 'INVOICE'),
        provider: Boolean(facts.materialProviderId) || facts.scope('READ', 'MATERIAL') === 'OWN',
        organizerLead: full('UPDATE', 'TEMPLATE') && full('CREATE', 'EVENT'),
        operator: facts.platformWide('READ', 'ADMINISTRATION'),
    }
    return ROLE_IDS.filter(id => rules[id])
}

/** Rollen, die eine umfassendere Rolle schon mitbringt: Sie stehen dann nicht eigens vorn. */
const EVENT_DESKS: readonly RoleId[] = [
    'raceOffice',
    'cash',
    'referee',
    'timing',
    'displays',
    'speaker',
    'director',
    'helper',
]
const INCLUDES: Partial<Record<RoleId, readonly RoleId[]>> = {
    management: EVENT_DESKS,
    organizerLead: EVENT_DESKS,
    operator: EVENT_DESKS,
    displays: ['speaker'],
}

/**
 * Die Rollen, die für dieses Konto vorn stehen: die umfassendste zuerst, ohne die Arbeitsplätze,
 * die sie einschließt. Wer alles darf, sieht drei Rollen statt dreizehn.
 */
export function heldRoles(facts: RoleFacts): RoleId[] {
    const matching = matchingRoles(facts)
    const covered = new Set(matching.flatMap(role => INCLUDES[role] ?? []))
    const lead: RoleId[] = ['operator', 'organizerLead', 'management']
    const own = matching.filter(role => !covered.has(role))
    return [...lead.filter(role => own.includes(role)), ...own.filter(role => !lead.includes(role))]
}

/** Reihenfolge des Einstiegs „Ich bin …“: erst die eigenen, dann die übrigen. */
export function orderedRoles(facts: RoleFacts): {own: RoleId[]; others: RoleId[]} {
    if (!facts.loggedIn) {
        // Ohne Anmeldung: wer ohne Konto arbeitet, dann alle anderen in ihrer Reihenfolge.
        const open = ROLE_IDS.filter(id => !ROLES[id].account)
        return {own: open, others: ROLE_IDS.filter(id => ROLES[id].account)}
    }
    const own = heldRoles(facts)
    return {own, others: ROLE_IDS.filter(id => !own.includes(id))}
}
