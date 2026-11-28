import {getCurrentOrganizer, updateOrganizer} from '@api/sdk.gen.ts'
import type {OrganizerDto, OrganizerRequest} from '@api/types.gen.ts'
import {createKeyedQueue} from '@components/event/settings/keyedQueue.ts'
import {networkError} from '@utils/request.ts'
import {OrganizerField, organizerFieldRequest} from './organizerSettingsLogic.ts'

/**
 * Die eine Stelle, über die die Stammdaten des Ausrichters geschrieben werden (Name, Kurzadresse,
 * Absender). `PUT /organizer/{id}` ersetzt sie als Ganzes; jedes Feld der Seite speichert aber für
 * sich beim Verlassen. Schrieb jedes Feld aus dem Stand, mit dem die Seite geladen war, setzte das
 * zweite von zwei kurz nacheinander verlassenen Feldern das erste still zurück (das Neuladen nach
 * dem ersten war noch nicht da). Deshalb wie `writeTimingConfig`: frisch lesen, nur das Feld
 * ersetzen, je Ausrichter nacheinander schreiben.
 */
export type OrganizerApi = {
    read: () => Promise<{data?: OrganizerDto; error?: unknown}>
    write: (organizerId: string, body: OrganizerRequest) => Promise<{error?: unknown}>
}

export type OrganizerWriteResult = {ok: true} | {ok: false; error: unknown}

// Netzfehler wirft der Client; hier werden sie zur Marke wie bei `runRequest`.
const caught = async <T>(call: () => Promise<T>): Promise<T | {error: unknown}> => {
    try {
        return await call()
    } catch (e) {
        return {error: networkError(e)}
    }
}

const defaultApi: OrganizerApi = {
    read: () => caught(() => getCurrentOrganizer()),
    write: (organizerId, body) => caught(() => updateOrganizer({path: {organizerId}, body})),
}

const enqueue = createKeyedQueue()

export function writeOrganizerField(
    organizerId: string,
    field: OrganizerField,
    value: string,
    api: OrganizerApi = defaultApi,
): Promise<OrganizerWriteResult> {
    return enqueue(organizerId, async (): Promise<OrganizerWriteResult> => {
        const {data: fresh, error: readError} = await api.read()
        if (!fresh) return {ok: false, error: readError}
        // Inzwischen ein anderer Ausrichter gewählt: nichts über dessen Stammdaten schreiben.
        if (fresh.id !== organizerId) return {ok: false, error: {wrongOrganizer: true}}
        const {error} = await api.write(organizerId, organizerFieldRequest(fresh, field, value))
        return error === undefined ? {ok: true} : {ok: false, error}
    })
}
