import {parseScheduleFocus} from './scheduleFocus'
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
    run?: string
    notice?: true
}

/** Für `eventIndexRoute.validateSearch`. */
export const validateEventIndexSearch = (search: Record<string, unknown>): EventIndexSearch => ({
    tab: isEventTabKey(search.tab) ? search.tab : undefined,
    day: parseScheduleDay(search.day),
    run: search.tab === 'schedule' ? parseScheduleFocus(search.run) : undefined,
    notice: search.notice === true || search.notice === 'true' ? true : undefined,
})

/**
 * Search der Einstellungsseite `/event/$eventId/settings[/…]` (Spec 4.1):
 * - `from`: Rückweg an die Stelle, von der man kam (eigener Pfad, geprüft in `splitFrom`),
 * - `provider`: der gewählte Materialanbieter eines Kontos ohne eigene Zuordnung (Angebote).
 */
export type EventSettingsSearch = {
    from?: string
    provider?: string
    /** Kennung einer Einstellung aus dem Katalog: Treffer der Suche, die Zeile ist hervorgehoben. */
    focus?: string
}

/** Was beim Wechsel innerhalb der Einstellungen mitreist (Rückweg, Anbieter) – nie das Sprungziel. */
export const settingsCarry = (search: EventSettingsSearch): EventSettingsSearch => ({
    from: search.from,
    provider: search.provider,
})

/** Für `eventSettingsRoute.validateSearch`. */
export const validateEventSettingsSearch = (
    search: Record<string, unknown>,
): EventSettingsSearch => ({
    from: typeof search.from === 'string' && search.from !== '' ? search.from : undefined,
    provider:
        typeof search.provider === 'string' && search.provider !== '' ? search.provider : undefined,
    focus: typeof search.focus === 'string' && search.focus !== '' ? search.focus : undefined,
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
