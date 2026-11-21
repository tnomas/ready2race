import {
    updateEventCashSettings,
    updateEventDisplaysSettings,
    updateEventPlanningSettings,
    updateEventRaceDaySettings,
    updateEventRegistrationSettings,
    updateEventResultsSettings,
    updateEventSetup,
} from '@api/sdk.gen.ts'
import {EventDto} from '@api/types.gen.ts'
import {createKeyedQueue} from './keyedQueue.ts'
import {
    EventSettingsBodies,
    EventSettingsPatch,
    EventSettingsSectionKey,
    splitEventSettingsPatch,
} from './eventSettingsSections.ts'

export type {EventSettingsPatch} from './eventSettingsSections.ts'

/**
 * Die EINE Stelle, über die Einstellungen der Veranstaltung geschrieben werden (ADR-0116, ADR-0120).
 *
 * Der Server nimmt sie in sieben Abschnitten an, je Abschnitt mit eigenem Recht (ADR-0119): die
 * Meldestelle schreibt Meldungen, die Kasse die Kasse, „Veranstaltung einrichten" die Stammdaten.
 * Der Patch wird nach `eventSettingsSections.ts` aufgeteilt; jeder Abschnitt bekommt nur seine
 * geänderten Felder (Teil-Update), geleert wird über `clear`. Frisch lesen vor dem Schreiben ist
 * damit nicht mehr nötig – niemand schickt Felder mit, die er nicht geändert hat. Schreibvorgänge
 * derselben Veranstaltung laufen weiter nacheinander.
 */

export type EventSettingsApi = {
    [S in EventSettingsSectionKey]: (
        eventId: string,
        body: EventSettingsBodies[S],
    ) => Promise<{error?: unknown}>
}

export type EventSettingsResult =
    | {ok: true}
    | {
          ok: false
          section: EventSettingsSectionKey
          error: unknown
          /** Abschnitte, die vor dem Fehler schon geschrieben wurden (der Server hat sie). */
          written: EventSettingsSectionKey[]
      }

const defaultApi: EventSettingsApi = {
    setup: (eventId, body) => updateEventSetup({path: {eventId}, body}),
    planning: (eventId, body) => updateEventPlanningSettings({path: {eventId}, body}),
    registration: (eventId, body) => updateEventRegistrationSettings({path: {eventId}, body}),
    raceDay: (eventId, body) => updateEventRaceDaySettings({path: {eventId}, body}),
    results: (eventId, body) => updateEventResultsSettings({path: {eventId}, body}),
    cash: (eventId, body) => updateEventCashSettings({path: {eventId}, body}),
    displays: (eventId, body) => updateEventDisplaysSettings({path: {eventId}, body}),
}

/**
 * Der Stand nach dem Schreiben, ohne erneuten Abruf: bisheriger Stand plus das, was der Server
 * übernommen hat – je Abschnitt dieselbe Aufteilung wie beim Schreiben (ein leeres Feld, das der
 * Abschnitt nicht leeren kann, bleibt). Mit [sections] nur die Felder dieser Abschnitte.
 */
export const applyEventSettingsPatch = (
    event: EventDto,
    patch: EventSettingsPatch,
    sections?: readonly EventSettingsSectionKey[],
): EventDto => {
    const next: Record<string, unknown> = {...event}
    for (const write of splitEventSettingsPatch(patch)) {
        if (sections && !sections.includes(write.section)) continue
        const {clear, ...fields} = write.body as Record<string, unknown> & {clear?: string[]}
        Object.assign(next, fields)
        for (const field of clear ?? []) next[field] = undefined
    }
    return next as EventDto
}

const enqueue = createKeyedQueue()

const send = <S extends EventSettingsSectionKey>(
    api: EventSettingsApi,
    section: S,
    eventId: string,
    body: EventSettingsBodies[S],
) => api[section](eventId, body)

/**
 * Schreibt die Felder des [patch] in ihre Abschnitte. Aufrufe für dieselbe Veranstaltung warten
 * aufeinander; ein Fehler bricht ab und nennt den Abschnitt.
 */
export function writeEventSettings(
    eventId: string,
    patch: EventSettingsPatch,
    api: EventSettingsApi = defaultApi,
): Promise<EventSettingsResult> {
    return enqueue(eventId, async (): Promise<EventSettingsResult> => {
        const written: EventSettingsSectionKey[] = []
        for (const write of splitEventSettingsPatch(patch)) {
            const {error} = await send(api, write.section, eventId, write.body)
            if (error) return {ok: false, section: write.section, error, written}
            written.push(write.section)
        }
        return {ok: true}
    })
}
