import type {EventDto, GrantDto} from '@api/types.gen.ts'

/** Der Stand einer Veranstaltung in der Liste: Testveranstaltung schlägt alles, sonst öffentlich oder Entwurf. */
export const eventListState = (
    event: Pick<EventDto, 'test' | 'published'>,
): 'test' | 'published' | 'draft' => (event.test ? 'test' : event.published ? 'published' : 'draft')

/**
 * Eine echte Veranstaltung mit Meldungen löscht der Server nicht (409, ADR-0135). Das steht schon
 * in der Liste fest, also fragt die Oberfläche gar nicht erst „Wirklich löschen?“.
 */
export const deleteBlocked = (event: Pick<EventDto, 'test' | 'registrationCount'>): boolean =>
    !event.test && (event.registrationCount ?? 0) > 0

/** Ob ein Tag (`yyyy-MM-dd`) vor heute liegt; leer oder unlesbar zählt nicht als vergangen. */
export function isPastDay(day: string, now = new Date()): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
    const pad = (n: number) => String(n).padStart(2, '0')
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
    return day < today
}

/**
 * Ob das Konto an genau dieser Veranstaltung eine Rolle hält. Zuweisungen beim Ausrichter oder
 * plattformweit zählen nicht: Wer überall arbeitet, braucht keine Marke an jeder Zeile.
 */
export const worksAtEvent = (grants: readonly GrantDto[] | undefined, eventId: string): boolean =>
    (grants ?? []).some(grant => grant.eventId === eventId)
