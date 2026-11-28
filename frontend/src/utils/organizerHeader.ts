import type {GrantDto, OrganizerOptionDto} from '@api/types.gen.ts'

/**
 * Ausrichter-Kontext der Verwaltung (ADR-0123, ADR-0127).
 *
 * Wer mehr als einen Ausrichter erreicht (Betreiber, Mitglied mehrerer), wählt ihn in der Verwaltung aus;
 * die Auswahl merkt dieser Browser (`organizer.selected`) und reist als Kopfzeile `X-Organizer` mit jeder
 * Anfrage. Wer genau einen erreicht, wählt nichts, und die Oberfläche sendet nichts - der Server bestimmt
 * den Ausrichter dann selbst. Ohne gültige Auswahl bei mehreren gibt es keinen stillen Rückfall auf den
 * ersten: Der Bereich „Ausrichter“ bietet die Auswahl an.
 */
export const ORGANIZER_HEADER = 'X-Organizer'

/** Merkt die Auswahl des Ausrichters in diesem Browser. */
export const ORGANIZER_STORAGE_KEY = 'organizer.selected'

/** Ein erreichbarer Ausrichter; Name und Kurzadresse fehlen bei einem Backend vor C3. */
export type OrganizerOption = {id: string; name?: string; shortName?: string}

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
 * Die Ausrichter, für die das Konto in der Verwaltung arbeiten kann: aus der Sitzung (`organizers`, Betreiber
 * alle), bei einem Backend ohne das Feld aus den Bindungen der Zuweisungen.
 */
export const reachableOrganizers = (
    login: {organizers?: OrganizerOptionDto[]; grants?: GrantDto[]} | undefined,
): OrganizerOption[] =>
    login?.organizers !== undefined
        ? login.organizers.map(o => ({id: o.id, name: o.name, shortName: o.shortName}))
        : organizersOfGrants(login?.grants).map(id => ({id}))

/**
 * Der gewählte Ausrichter der Verwaltung: bei genau einem dieser, bei mehreren die gemerkte Auswahl, solange
 * sie erreichbar ist, sonst keiner.
 */
export const selectedOrganizer = (
    reachable: readonly OrganizerOption[],
    stored: string | null,
): string | undefined => {
    if (reachable.length === 1) return reachable[0].id
    return stored !== null && reachable.some(o => o.id === stored) ? stored : undefined
}

/** Der Wert der Kopfzeile: nur bei mehreren erreichbaren Ausrichtern und gültiger Auswahl. */
export const organizerHeaderValue = (
    reachable: readonly OrganizerOption[],
    stored: string | null,
): string | undefined => (reachable.length > 1 ? selectedOrganizer(reachable, stored) : undefined)

/** Mehrere erreichbar, keiner gewählt: Der Bereich „Ausrichter“ zeigt die Auswahl statt der Seite. */
export const needsOrganizerChoice = (
    reachable: readonly OrganizerOption[],
    stored: string | null,
): boolean => reachable.length > 1 && selectedOrganizer(reachable, stored) === undefined

export const readStoredOrganizer = (): string | null => {
    try {
        return localStorage.getItem(ORGANIZER_STORAGE_KEY)
    } catch {
        return null
    }
}

/** Die eine Stelle, die die Auswahl schreibt (aufgerufen nur von `selectOrganizer` im `UserProvider`). */
export const writeStoredOrganizer = (organizerId: string): void => {
    try {
        localStorage.setItem(ORGANIZER_STORAGE_KEY, organizerId)
    } catch {
        // Ohne Speicher gilt die Auswahl nur bis zum Neuladen.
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
