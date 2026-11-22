import type {GrantDto} from '@api/types.gen.ts'

/**
 * Ausrichter-Kontext der Anfragen ohne Veranstaltung (ADR-0123).
 *
 * Der Server bestimmt den Ausrichter einer Anfrage ohne Objekt selbst, solange er eindeutig ist (eine
 * Zuweisung, ein Ausrichter in der Installation). Erst wenn das Konto mehreren Ausrichtern angehört,
 * nennt die Oberfläche ihn in der Kopfzeile `X-Organizer` - sonst sendet sie nichts.
 */
export const ORGANIZER_HEADER = 'X-Organizer'

/** Merkt die Auswahl des Ausrichters in diesem Browser. */
export const ORGANIZER_STORAGE_KEY = 'organizer.selected'

/** Die Ausrichter, an die das Konto über Zuweisungen gebunden ist (beim Ausrichter oder an seinen Veranstaltungen). */
export const organizersOfGrants = (grants: GrantDto[] | undefined): string[] => {
    const ids = new Set<string>()
    for (const grant of grants ?? []) {
        const organizer = grant.organizerId ?? grant.eventOrganizerId
        if (organizer) ids.add(organizer)
    }
    return [...ids].sort()
}

/**
 * Der Wert der Kopfzeile: `undefined`, solange das Konto höchstens einen Ausrichter hat; sonst die
 * gemerkte Auswahl, wenn sie noch gilt, sonst der erste Ausrichter.
 */
export const organizerHeaderValue = (
    grants: GrantDto[] | undefined,
    stored: string | null,
): string | undefined => {
    const organizers = organizersOfGrants(grants)
    if (organizers.length <= 1) return undefined
    return stored && organizers.includes(stored) ? stored : organizers[0]
}

export const readStoredOrganizer = (): string | null => {
    try {
        return localStorage.getItem(ORGANIZER_STORAGE_KEY)
    } catch {
        return null
    }
}

/**
 * Hat der Server die Anfrage abgelehnt, weil kein Ausrichter bestimmbar war (400 `ORGANIZER_REQUIRED`,
 * ADR-0123)? Das betrifft Konten ohne eindeutigen Ausrichter (Betreiber, mehrere Ausrichter) in einer
 * Installation mit mehreren Ausrichtern; die Oberfläche zeigt dann einen eigenen Hinweis.
 */
export const isOrganizerRequired = (status: number, body: unknown): boolean =>
    status === 400 &&
    typeof body === 'object' &&
    body !== null &&
    (body as {errorCode?: unknown}).errorCode === 'ORGANIZER_REQUIRED'
