import {getEvent, updateEvent} from '@api/sdk.gen.ts'
import {EventDto, UpdateEventRequest} from '@api/types.gen.ts'
import {eventDtoToUpdateRequest} from '@components/event/eventUpdateRequest.ts'

/**
 * Die EINE Stelle, über die Einstellungen der Veranstaltung geschrieben werden (ADR-0116).
 *
 * `PUT /event/{id}` kennt kein Teil-Update: Wer ein Feld ändert, schickt alle anderen mit. Bis
 * Stufe A3a trugen zwei Formulare („Veranstaltung bearbeiten" und „Einstellungen") die Werte des
 * jeweils anderen aus ihrem Ladestand mit — wer in einem Fenster speicherte, setzte still zurück,
 * was ein anderes Fenster inzwischen geändert hatte. Hier wird deshalb **vor jedem Schreiben frisch
 * gelesen** und nur das geänderte Feld ersetzt; Schreibvorgänge derselben Veranstaltung laufen
 * nacheinander, damit zwei schnelle Schalter sich nicht überholen.
 *
 * Stufe B3 teilt `PUT /event` in Abschnitte mit eigenem Recht; dann ändert sich nur diese Datei.
 */

/** Die Felder, die Einstellungen ändern dürfen (alles am Update-Request). */
export type EventSettingsPatch = Partial<UpdateEventRequest>

export type EventSettingsApi = {
    read: (eventId: string) => Promise<{data?: EventDto; error?: unknown}>
    write: (eventId: string, body: UpdateEventRequest) => Promise<{error?: unknown}>
}

export type EventSettingsResult =
    | {ok: true; event: EventDto}
    | {ok: false; stage: 'read' | 'write'; error: unknown}

const defaultApi: EventSettingsApi = {
    read: eventId => getEvent({path: {eventId}}),
    write: (eventId, body) => updateEvent({path: {eventId}, body}),
}

/** Der Request aus dem frischen Stand und dem Patch — nur die Felder des Patch ändern sich. */
export const applyEventSettingsPatch = (
    fresh: EventDto,
    patch: EventSettingsPatch,
): UpdateEventRequest => ({...eventDtoToUpdateRequest(fresh), ...patch})

/** Der Stand nach dem Schreiben, ohne erneuten Abruf: frisch gelesen plus Patch. */
const mergedDto = (fresh: EventDto, patch: EventSettingsPatch): EventDto =>
    ({...fresh, ...patch}) as EventDto

const queues = new Map<string, Promise<unknown>>()

/**
 * Schreibt die Felder des [patch] in die Veranstaltung: frisch lesen, Patch anwenden, schreiben.
 * Aufrufe für dieselbe Veranstaltung warten aufeinander.
 */
export function writeEventSettings(
    eventId: string,
    patch: EventSettingsPatch,
    api: EventSettingsApi = defaultApi,
): Promise<EventSettingsResult> {
    const previous = queues.get(eventId) ?? Promise.resolve()
    const run = previous.then(async (): Promise<EventSettingsResult> => {
        const {data: fresh, error: readError} = await api.read(eventId)
        if (readError || !fresh) return {ok: false, stage: 'read', error: readError}
        const {error: writeError} = await api.write(eventId, applyEventSettingsPatch(fresh, patch))
        if (writeError) return {ok: false, stage: 'write', error: writeError}
        return {ok: true, event: mergedDto(fresh, patch)}
    })
    // Ein Fehler hält die Warteschlange nicht an.
    const settled = run.catch(() => undefined)
    queues.set(eventId, settled)
    void settled.then(() => {
        if (queues.get(eventId) === settled) queues.delete(eventId)
    })
    return run
}
