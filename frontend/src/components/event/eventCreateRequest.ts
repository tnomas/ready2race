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
export function eventDraft(source: Pick<EventDto, 'apps' | 'location'>): EventCreateForm {
    return {
        name: '',
        description: '',
        location: source.location ?? '',
        challengeEvent: false,
        challengeResultType: 'DISTANCE',
        apps: (source.apps ?? ACTIVATABLE_APPS).filter(id => id !== 'raceOffice'),
    }
}
