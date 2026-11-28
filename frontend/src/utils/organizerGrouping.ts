import type {OrganizerOption} from './organizerHeader.ts'

/**
 * Gruppiert Veranstaltungen nach Ausrichter (Design 5.2 und 6.6, ADR-0127): im Menü „Veranstaltung ▾“ und
 * auf der Wurzel, sobald sie mehr als einen Ausrichter betreffen. Bei einem Ausrichter gibt es keine Gruppen
 * (`null`) – die Ansicht bleibt wie bisher.
 */
export type OrganizerGroup<T> = {
    /** `null`: Ausrichter unbekannt (nicht in der Namensliste) – „Weitere“ am Ende. */
    organizer: OrganizerOption | null
    items: T[]
}

export const groupByOrganizer = <T>(
    items: readonly T[],
    organizerOf: (item: T) => string | undefined,
    organizers: readonly OrganizerOption[],
): OrganizerGroup<T>[] | null => {
    const ids = new Set(items.map(organizerOf).filter((id): id is string => id !== undefined))
    if (ids.size <= 1) return null

    const known = new Map(organizers.map(o => [o.id, o]))
    const groups = new Map<string, OrganizerGroup<T>>()
    const rest: T[] = []
    for (const item of items) {
        const id = organizerOf(item)
        const organizer = id !== undefined ? known.get(id) : undefined
        if (id === undefined || organizer === undefined) {
            rest.push(item)
            continue
        }
        const group = groups.get(id) ?? {organizer, items: []}
        group.items.push(item)
        groups.set(id, group)
    }
    const ordered = [...groups.values()].sort((a, b) =>
        (a.organizer?.name ?? '').localeCompare(b.organizer?.name ?? ''),
    )
    return rest.length > 0 ? [...ordered, {organizer: null, items: rest}] : ordered
}
