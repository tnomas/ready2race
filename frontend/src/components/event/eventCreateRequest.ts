import {ACTIVATABLE_APPS} from '../../pages/event/eventApps'
import {EventDto, CreateEventRequest, EventAppKey, MatchResultType} from '@api/types.gen.ts'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {nextApps} from './settings/eventAppsSectionLogic.ts'

/** Was der knappe Anlegen-Dialog abfragt (ADR-0116). */
export type EventCreateForm = {
    name: string
    description: string
    location: string
    challengeEvent: boolean
    challengeResultType: MatchResultType
    /** Die gewählten Apps (ADR-0125); das Regattabüro ist immer dabei. */
    apps: EventAppKey[]
}

/**
 * Der Request zum Anlegen einer Veranstaltung: nur, was der Dialog abfragt. Die Vorgaben aller
 * übrigen Einstellungen (unveröffentlicht, Pausen nicht auf Anzeigen, Ergebnisse erst beendeter
 * Läufe, …) setzt der Server (ADR-0119); geändert wird danach am Ort der Einstellung.
 */
export const createEventRequest = (form: EventCreateForm): CreateEventRequest => ({
    name: form.name,
    description: takeIfNotEmpty(form.description),
    location: takeIfNotEmpty(form.location),
    challengeEvent: form.challengeEvent,
    challengeResultType: form.challengeEvent ? form.challengeResultType : undefined,
    apps: nextApps(form.apps, 'raceOffice', true),
})

// Nur die hier genannten Stammdaten dürfen in den neuen Entwurf gelangen.
type DraftSource = Pick<EventDto, 'apps' | 'location' | 'description'>
export type DraftSelection = {
    location: boolean
    description: boolean
    apps: boolean | readonly EventAppKey[]
}
export function eventDraft(
    source: DraftSource,
    selection: DraftSelection = {location: true, description: false, apps: true},
): EventCreateForm {
    const apps = selection.apps
    return {
        name: '',
        description: selection.description ? (source.description ?? '') : '',
        location: selection.location ? (source.location ?? '') : '',
        challengeEvent: false,
        challengeResultType: 'DISTANCE',
        apps: apps
            ? ACTIVATABLE_APPS.filter(
                  id =>
                      id !== 'raceOffice' &&
                      (source.apps?.includes(id) ?? true) &&
                      (apps === true || apps.includes(id)),
              )
            : [],
    }
}

export function hasDraftFields(source: DraftSource) {
    return (
        !!source.location?.trim() ||
        !!source.description?.trim() ||
        eventDraft(source).apps.length > 0
    )
}

/** Jahreszahlen nur zum Gegenlesen hervorheben. Keine automatische Datumsverschiebung. */
export function descriptionYears(description: string) {
    return [...new Set(description.match(/\b(?:19|20)\d{2}\b/g) ?? [])]
}
