import {EventDateWindow, groupEventsByPhase} from './results/publicEventsLogic.ts'

/**
 * Was die Startseite für Besucher zeigt (reine Entscheidungen, die Seite rendert nur): welche
 * vergangenen Veranstaltungen unter „Zuletzt" stehen, wann Laden, Fehler oder der Leerzustand
 * erscheinen, welche Karte die eine gefüllte Hauptaktion trägt und wie die Seite heißt.
 */

/** So viele vergangene Veranstaltungen stehen unter „Zuletzt"; alle weiteren unter `/results`. */
export const RECENT_EVENTS_LIMIT = 3

/**
 * Die jüngsten vergangenen Veranstaltungen (Ende absteigend, gleiche Tage nach Name), höchstens
 * [limit]. Was schon bei den laufenden und kommenden steht ([shownIds]), erscheint nicht doppelt.
 */
export const recentPastEvents = <T extends {id: string}>(
    events: readonly T[],
    windowOf: (event: T) => EventDateWindow,
    nameOf: (event: T) => string,
    today: string,
    shownIds: ReadonlySet<string> = new Set(),
    limit: number = RECENT_EVENTS_LIMIT,
): T[] =>
    groupEventsByPhase(events, windowOf, nameOf, today)
        .past.filter(event => !shownIds.has(event.id))
        .slice(0, limit)

export type LandingView = 'loading' | 'error' | 'empty' | 'events'

/**
 * Zustand der Startseite aus ihren zwei Abrufen: den laufenden und kommenden Veranstaltungen
 * ([current]) und den vergangenen für „Zuletzt" ([recent]). Der Leerzustand erscheint nur, wenn es
 * weder kommende noch vergangene gibt; ein gescheiterter Abruf der vergangenen zählt als „keine"
 * (der Abschnitt entfällt still), ein gescheiterter Abruf der kommenden ist der Fehler der Seite.
 */
export const landingView = (
    current: {pending: boolean; failed: boolean; count: number},
    recent: {pending: boolean; count: number},
): LandingView => {
    if (current.count > 0) return 'events'
    if (current.pending) return 'loading'
    if (current.failed) return 'error'
    if (recent.count > 0) return 'events'
    if (recent.pending) return 'loading'
    return 'empty'
}

/**
 * Die Karte mit der einen gefüllten Hauptaktion der Ansicht: die erste laufende Veranstaltung
 * (Ergebnisse & Live), sonst die erste mit offener Meldung (Melden). Gibt es keine von beiden,
 * bleibt jede Aktion umrandet. [ordered] ist die Reihenfolge auf der Seite.
 */
export const primaryEventId = <T extends {id: string}>(
    ordered: readonly T[],
    isLive: (event: T) => boolean,
    registrationOpen: (event: T) => boolean,
): string | null => (ordered.find(isLive) ?? ordered.find(registrationOpen))?.id ?? null

/**
 * Überschrift der Startseite: der Name des Ausrichters, wenn die Installation genau einen mit
 * Veröffentlichungen hat – sonst `null`, und die Seite trägt ihren allgemeinen Titel.
 */
export const landingTitle = (organizers: readonly {name: string}[] | null | undefined) =>
    organizers?.length === 1 && organizers[0].name.trim() !== '' ? organizers[0].name : null
