import {CreateEventRequest, EventAppKey, MatchResultType} from '@api/types.gen.ts'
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
    /** Als Testveranstaltung anlegen (ADR-0135); steht danach fest. */
    test?: boolean
    /** Erster und letzter Veranstaltungstag (`YYYY-MM-DD`, leer = später einrichten). */
    firstDay?: string
    lastDay?: string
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
    // Nur gesetzt, wenn gewählt: Der Server legt sonst eine echte Veranstaltung an.
    ...(form.test ? {test: true} : {}),
})

/** Mehr Tage legt der Dialog nicht auf einmal an; längere Veranstaltungen ergänzt man unter Planung. */
export const MAX_CREATE_DAYS = 14

/**
 * Die Veranstaltungstage, die der Anlegen-Dialog gleich mit anlegt: jeder Tag vom ersten bis zum
 * letzten (`YYYY-MM-DD`). Ohne ersten Tag keiner; ohne oder mit einem früheren letzten Tag nur der
 * erste. Gerechnet wird in UTC, damit die Sommerzeit keinen Tag verschluckt oder verdoppelt.
 */
export function eventDayDates(firstDay: string, lastDay: string): string[] {
    const first = Date.parse(firstDay + 'T00:00:00Z')
    if (firstDay === '' || Number.isNaN(first)) return []
    const parsedLast = Date.parse(lastDay + 'T00:00:00Z')
    const last =
        lastDay === '' || Number.isNaN(parsedLast) || parsedLast < first ? first : parsedLast
    const count = Math.min(MAX_CREATE_DAYS, Math.round((last - first) / 86_400_000) + 1)
    return Array.from({length: count}, (_, i) =>
        new Date(first + i * 86_400_000).toISOString().slice(0, 10),
    )
}

/** Ob der gewählte Zeitraum länger ist, als der Dialog auf einmal anlegt. */
export const exceedsCreateDays = (firstDay: string, lastDay: string): boolean => {
    const first = Date.parse(firstDay + 'T00:00:00Z')
    const last = Date.parse(lastDay + 'T00:00:00Z')
    if (Number.isNaN(first) || Number.isNaN(last)) return false
    return Math.round((last - first) / 86_400_000) + 1 > MAX_CREATE_DAYS
}
