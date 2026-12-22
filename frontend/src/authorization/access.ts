import type {Action, GrantDto, Privilege, PrivilegeDto, Resource, Scope} from '@api/types.gen.ts'

/**
 * Rechte der Oberfläche aus den Zuweisungen (ADR-0124): dieselben Regeln wie die zentrale Prüfung
 * des Servers (`Access.applies`, `AccessScope.kt`, ADR-0115/0117), als reine Funktion.
 *
 * Eine Zuweisung ohne Kontext wirkt überall, eine beim Ausrichter bei ihm und an seinen
 * Veranstaltungen, eine an einer Veranstaltung nur dort. Plattform-Rechte wirken nur ohne Kontext
 * (außer Lesen von Konten und Vereinen); Veranstaltungen anlegen/löschen und Kataloge/Rollen
 * schreiben wirken nie aus einer Zuweisung an einer Veranstaltung. OWN bleibt OWN.
 *
 * Was die Oberfläche über eine Veranstaltung nicht weiß (Ausrichter, Veröffentlichung, eingeladene
 * Anbieter), liest sie großzügig: Lieber ein Knopf, den der Server ablehnt, als ein fehlender.
 */

/** Wo eine Ressource lebt (Spiegel von `Privilege.Resource.level`). */
export type ResourceLevel = 'PLATFORM' | 'ORGANIZER' | 'EVENT'

const resourceLevels: Record<Resource, ResourceLevel> = {
    SYSTEM: 'PLATFORM',
    ADMINISTRATION: 'PLATFORM',
    WEB_DAV: 'PLATFORM',
    MATERIAL: 'PLATFORM',
    USER: 'PLATFORM',
    CLUB: 'PLATFORM',
    EVENT: 'ORGANIZER',
    REGISTRATION: 'ORGANIZER',
    INVOICE: 'ORGANIZER',
    SUBSTITUTION: 'ORGANIZER',
    ROLE: 'ORGANIZER',
    STAFF: 'ORGANIZER',
    TEMPLATE: 'ORGANIZER',
    APP_EVENT_REQUIREMENT: 'EVENT',
    APP_QR_MANAGEMENT: 'EVENT',
    APP_COMPETITION_CHECK: 'EVENT',
    APP_CATERER: 'EVENT',
    APP_TIMING: 'EVENT',
    RESULT: 'EVENT',
    LIVE_DASHBOARD: 'EVENT',
    BOARD: 'EVENT',
    STREAM: 'EVENT',
    COMPETITION: 'EVENT',
    EXECUTION: 'EVENT',
    TIMING: 'EVENT',
    TASK: 'EVENT',
}

export const resourceLevel = (resource: Resource): ResourceLevel =>
    resourceLevels[resource] ?? 'PLATFORM'

/** Wirkt nur aus einer Zuweisung ohne Kontext (außer Lesen von Konten und Vereinen). */
export const isPlatformOnly = (action: Action, resource: Resource): boolean =>
    resourceLevel(resource) === 'PLATFORM' &&
    !(action === 'READ' && (resource === 'USER' || resource === 'CLUB'))

/** Wirkt nie aus einer Zuweisung an einer Veranstaltung (ADR-0117). */
export const isOrganizerOnly = (action: Action, resource: Resource): boolean => {
    if (resource === 'EVENT') return action === 'CREATE' || action === 'DELETE'
    if (resource === 'TEMPLATE' || resource === 'ROLE') return action !== 'READ'
    return false
}

/** Der Kontext, in dem geprüft wird. */
export type AccessContext =
    | {
          kind: 'event'
          eventId: string
          /** Ausrichter der Veranstaltung; unbekannt ⇒ Zuweisungen beim Ausrichter gelten. */
          organizerId?: string
          /** Veröffentlicht? Unbekannt ⇒ ja. */
          published?: boolean
          /**
           * Materialanbieter, deren Einladung wartet oder angenommen ist (ADR-0142, wie
           * `AccessContext.Event.invitedProviders`): dort wirkt ihr OWN, nach einer Ablehnung nicht
           * mehr. Unbekannt ⇒ der eigene gilt als eingeladen; ob er schon arbeiten darf, sagt
           * `invitationAllows` an der Fläche.
           */
          invitedProviders?: string[]
      }
    | {kind: 'organizer'; organizerId: string}
    | {kind: 'platform'}

type Cap = 'EVENT' | 'ORGANIZER' | 'GLOBAL'

const capOf = (grant: GrantDto): Cap =>
    grant.eventId ? 'EVENT' : grant.organizerId ? 'ORGANIZER' : 'GLOBAL'

/** OWN an einer Veranstaltung: Vereinsressourcen nur veröffentlicht, Material nur eingeladen. */
const clubOwnResources: ReadonlySet<Resource> = new Set<Resource>([
    'CLUB',
    'EVENT',
    'REGISTRATION',
    'INVOICE',
    'RESULT',
    'SUBSTITUTION',
])

/** Gilt diese Zuweisung im Kontext? Spiegel von `Access.applies`. */
export const grantApplies = (
    grant: GrantDto,
    context: AccessContext,
    materialProviderId?: string,
): boolean => {
    const cap = capOf(grant)
    if (isPlatformOnly(grant.action, grant.resource) && cap !== 'GLOBAL') return false
    if (isOrganizerOnly(grant.action, grant.resource) && cap === 'EVENT') return false

    let inContext: boolean
    switch (cap) {
        case 'GLOBAL':
            inContext = true
            break
        case 'ORGANIZER':
            inContext =
                context.kind === 'organizer'
                    ? context.organizerId === grant.organizerId
                    : context.kind === 'event'
                      ? context.organizerId === undefined ||
                        context.organizerId === grant.organizerId
                      : false
            break
        case 'EVENT':
            inContext = context.kind === 'event' && context.eventId === grant.eventId
            break
    }
    if (!inContext) return false

    if (grant.scope === 'OWN' && context.kind === 'event') {
        if (grant.resource === 'MATERIAL') {
            return (
                materialProviderId !== undefined &&
                (context.invitedProviders === undefined ||
                    context.invitedProviders.includes(materialProviderId))
            )
        }
        if (clubOwnResources.has(grant.resource)) return context.published ?? true
    }
    return true
}

/** Die im Kontext geltenden Privilegien (je Privileg einmal). Spiegel von `Access.narrow`. */
export const privilegesIn = (
    grants: GrantDto[],
    context: AccessContext,
    materialProviderId?: string,
): PrivilegeDto[] => {
    const seen = new Set<string>()
    const result: PrivilegeDto[] = []
    for (const grant of grants) {
        if (seen.has(grant.privilegeId) || !grantApplies(grant, context, materialProviderId)) {
            continue
        }
        seen.add(grant.privilegeId)
        result.push({
            id: grant.privilegeId,
            action: grant.action,
            resource: grant.resource,
            scope: grant.scope,
        })
    }
    return result
}

const scopeLevel: Record<Scope, number> = {OWN: 1, GLOBAL: 2}

/** Deckt die Liste das Privileg (gleicher oder höherer Scope)? */
export const hasPrivilege = (privileges: PrivilegeDto[], privilege: Privilege): boolean =>
    privileges.some(
        p =>
            p.action === privilege.action &&
            p.resource === privilege.resource &&
            scopeLevel[p.scope] >= scopeLevel[privilege.scope],
    )

/** Höchster Scope eines Privilegs in der Liste. */
export const privilegeScope = (
    privileges: PrivilegeDto[],
    action: Action,
    resource: Resource,
): Scope | undefined =>
    privileges
        .filter(p => p.action === action && p.resource === resource)
        .reduce<
            Scope | undefined
        >((scope, p) => (scope === undefined || scopeLevel[p.scope] > scopeLevel[scope] ? p.scope : scope), undefined)

/**
 * Der Kontext an einer Veranstaltung. Den Ausrichter kennt die Oberfläche aus einer Zuweisung an
 * genau dieser Veranstaltung (`eventOrganizerId`) oder aus der geladenen Veranstaltung.
 */
export const eventContext = (
    grants: GrantDto[],
    eventId: string,
    facts?: {organizerId?: string; published?: boolean; invitedProviders?: string[]},
): AccessContext => ({
    kind: 'event',
    eventId,
    organizerId:
        facts?.organizerId ??
        grants.find(g => g.eventId === eventId && g.eventOrganizerId)?.eventOrganizerId,
    published: facts?.published,
    invitedProviders: facts?.invitedProviders,
})

/**
 * Der Kontext außerhalb einer Veranstaltung (Verwaltung, Vorlagen, Rollen, Konten): wie der Server
 * eine Anfrage ohne Objekt auflöst (ADR-0123) – der gewählte Ausrichter der Kopfzeile, sonst der
 * einzige, an den die Zuweisungen binden, sonst die Plattform (dann wirken nur Zuweisungen ohne
 * Kontext, wie beim Server mit dem einzigen Ausrichter der Installation).
 */
export const outsideContext = (organizerId: string | undefined): AccessContext =>
    organizerId ? {kind: 'organizer', organizerId} : {kind: 'platform'}

/**
 * Betreiber (ADR-0127): eine Zuweisung ohne Kontext mit vollem Plattform-Recht (Spiegel von
 * `PlatformOperators` im Backend). Nur Betreiber sehen den Bereich „Plattform“.
 */
export const isPlatformOperator = (grants: GrantDto[] | undefined): boolean =>
    (grants ?? []).some(
        g =>
            !g.organizerId &&
            !g.eventId &&
            g.scope === 'GLOBAL' &&
            isPlatformOnly(g.action, g.resource),
    )
