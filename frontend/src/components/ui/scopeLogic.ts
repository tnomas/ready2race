/**
 * Die drei Ebenen der Verwaltung (ADR-0113, ADR-0115, ADR-0137): **Plattform** (die Software insgesamt: Konten,
 * Vereine, Personen, Materialanbieter, Mailserver), **Ausrichter** (gilt für alle seine Veranstaltungen: Kataloge,
 * Vorlagen, Vorgaben, eigene Rollen, Auftritt, Rechnungen) und **Veranstaltung**. `device` ist keine Ebene der
 * Daten, sondern „nur in diesem Browser“ (Abschnitt „Dieses Gerät“).
 *
 * Hier steht an einer Stelle, wie die Oberfläche sagt, für wen etwas gilt; angezeigt wird es über `ScopeNote`
 * (am `PageHeader` per `scope`), die Marke der Ebene zeichnet `LevelMark`.
 */
export const DATA_LEVELS = ['platform', 'organizer', 'event'] as const
export type DataLevel = (typeof DATA_LEVELS)[number]
export type ScopeLevel = DataLevel | 'device'

export type ScopeSentenceKey =
    | 'scope.platform'
    | 'scope.organizer'
    | 'scope.organizerNamed'
    | 'scope.event'
    | 'scope.device'

export type ScopeSentence = {key: ScopeSentenceKey; organizer?: string}

type OrganizerRef = {id: string; name?: string | null}

/**
 * Der Name des Ausrichters, wie man ihn in einem Satz nennen kann. Der erste Ausrichter einer Installation
 * heißt von Haus aus wie die Sache selbst („Ausrichter“); „alle Veranstaltungen von Ausrichter“ läse sich
 * wie ein Fehler, deshalb gilt ein Name, der nur das Gattungswort ist, als kein Name.
 */
export const speakableOrganizerName = (
    organizers: readonly OrganizerRef[],
    organizerId: string | undefined,
    genericWords: readonly string[],
): string | undefined => {
    const chosen =
        organizers.find(o => o.id === organizerId) ??
        (organizers.length === 1 ? organizers[0] : undefined)
    const name = chosen?.name?.trim()
    if (!name) return undefined
    const generic = genericWords.some(word => word.trim().toLowerCase() === name.toLowerCase())
    return generic ? undefined : name
}

/** Der eine Satz „für wen gilt das hier“. */
export const scopeSentence = (level: ScopeLevel, organizerName?: string): ScopeSentence => {
    switch (level) {
        case 'platform':
            return {key: 'scope.platform'}
        case 'organizer':
            return organizerName
                ? {key: 'scope.organizerNamed', organizer: organizerName}
                : {key: 'scope.organizer'}
        case 'event':
            return {key: 'scope.event'}
        case 'device':
            return {key: 'scope.device'}
    }
}

/**
 * Wo eine Rollenzuweisung gilt (ADR-0115): an einer Veranstaltung, beim Ausrichter (für alle seine
 * Veranstaltungen) oder ohne Kontext auf der ganzen Plattform.
 */
export const assignmentLevel = (assignment: {
    organizerId?: string | null
    eventId?: string | null
}): DataLevel => (assignment.eventId ? 'event' : assignment.organizerId ? 'organizer' : 'platform')

/**
 * Die Zuweisungen eines Kontos nach Ebene, von der weitesten zur engsten; je Ebene jede Rolle einmal. Ebenen
 * ohne Zuweisung fehlen. Speist „Wo dieses Konto Rollen hat“ auf der Kontoseite.
 */
export const assignmentsByLevel = (
    assignments: readonly {roleId: string; organizerId?: string | null; eventId?: string | null}[],
): {level: DataLevel; roleIds: string[]}[] =>
    DATA_LEVELS.map(level => ({
        level,
        roleIds: [
            ...new Set(assignments.filter(a => assignmentLevel(a) === level).map(a => a.roleId)),
        ],
    })).filter(group => group.roleIds.length > 0)

/** Abschnitte der Einstellungsseite, die nicht die Veranstaltung selbst einstellen. */
export const settingsSectionScope = (sectionId: string | null | undefined): ScopeLevel =>
    sectionId === 'device' ? 'device' : 'event'
