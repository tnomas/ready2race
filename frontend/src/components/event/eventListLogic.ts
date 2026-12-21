import type {EventDto} from '@api/types.gen.ts'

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
