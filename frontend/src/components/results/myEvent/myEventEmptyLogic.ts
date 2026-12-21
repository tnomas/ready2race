/**
 * Welche verbundenen Personen der Leerzustand von „Mein Event“ anbietet: nur die, die an dieser
 * Veranstaltung gemeldet sind – ein Knopf, der in „keine Teilnahme“ führt, wäre ein totes Ende.
 */
export type LinkedPerson = {
    participantId: string
    firstname: string
    lastname: string
    clubName: string
    events: readonly {eventId: string}[]
}

export const linkedPersonsAtEvent = <T extends LinkedPerson>(
    links: readonly T[] | null | undefined,
    eventId: string,
): T[] => (links ?? []).filter(link => link.events.some(event => event.eventId === eventId))

/**
 * Der Weg ohne Band, den der Leerzustand nennt:
 * - `login`: nicht angemeldet – anmelden und zurückkommen.
 * - `open`: angemeldet und an dieser Veranstaltung verbunden – direkt öffnen.
 * - `notHere`: verbunden, aber keine der Personen ist hier gemeldet.
 * - `askClub`: angemeldet ohne Verbindung – der Verein kann einladen.
 * - `none`: Verbindungen noch nicht geladen oder Abruf gescheitert; dann steht nur der Scan da.
 */
export type WithoutBandPath = 'login' | 'open' | 'notHere' | 'askClub' | 'none'

export const withoutBandPath = (
    loggedIn: boolean,
    links: readonly LinkedPerson[] | null | undefined,
    eventId: string,
): WithoutBandPath => {
    if (!loggedIn) return 'login'
    if (links == null) return 'none'
    if (links.length === 0) return 'askClub'
    return linkedPersonsAtEvent(links, eventId).length > 0 ? 'open' : 'notHere'
}
