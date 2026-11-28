import {EventTabKey, isEventTabKey} from '../../pages/event/eventApps.ts'
import {parseScheduleDay, ScheduleDay} from './scheduleDay.ts'

/**
 * Search der Veranstaltungsseite `/event/$eventId`:
 * - `tab`: der Reiter eines App-Bereichs (unbekannte Werte fallen weg, auch die alten `general`
 *   und `betrieb` — ohne Reiter zeigt die Seite die Startseite; ob die Person den Reiter sehen
 *   darf, prüft erst `resolveEventTab`, weil die Route die Rechte nicht kennt),
 * - `day`: der gewählte Zeitplan-Tag (`all` oder `YYYY-MM-DD`, siehe scheduleDay.ts),
 * - `notice`: öffnet im Renntag „Hinweis schalten" (Sprung aus Anzeigen und Sprecher).
 */
export type EventIndexSearch = {
    tab?: EventTabKey
    day?: ScheduleDay
    notice?: true
    /** Öffnet die Seitenfläche der Einstellungen: `<app>[.<abschnitt>]` (ADR-0116). */
    settings?: string
    /** `device`: Reiter „Dieses Gerät" der Fläche. */
    pane?: 'device'
}

/** Für `eventIndexRoute.validateSearch`. */
export const validateEventIndexSearch = (search: Record<string, unknown>): EventIndexSearch => ({
    tab: isEventTabKey(search.tab) ? search.tab : undefined,
    day: parseScheduleDay(search.day),
    notice: search.notice === true || search.notice === 'true' ? true : undefined,
    settings:
        typeof search.settings === 'string' && search.settings !== '' ? search.settings : undefined,
    pane: search.pane === 'device' ? 'device' : undefined,
})

/** Reiter der Systemseite (`/administration?tab=…`), in Anzeigereihenfolge. */
/** Mailvorlagen gehören seit B4b dem Ausrichter (Seite „Ausrichter“, ADR-0126). */
export const ADMINISTRATION_TABS = ['smtp', 'theme'] as const
export type AdministrationTab = (typeof ADMINISTRATION_TABS)[number]
export const DEFAULT_ADMINISTRATION_TAB: AdministrationTab = 'smtp'

export const isAdministrationTab = (value: unknown): value is AdministrationTab =>
    typeof value === 'string' && (ADMINISTRATION_TABS as readonly string[]).includes(value)

export type AdministrationSearch = {
    tab?: AdministrationTab
}

/** Für `administrationIndexRoute.validateSearch`: unbekannte Reiter fallen weg. */
export const validateAdministrationSearch = (
    search: Record<string, unknown>,
): AdministrationSearch => ({
    tab: isAdministrationTab(search.tab) ? search.tab : undefined,
})
