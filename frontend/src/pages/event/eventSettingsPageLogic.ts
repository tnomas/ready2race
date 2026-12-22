import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import type {SettingId} from '@components/event/settings/settingsCatalog.ts'
import {
    appSettingsVisible,
    areaLink,
    EVENT_APPS,
    EventAppAccess,
    SettingsSectionId,
    visibleSettingsSections,
} from './eventApps.ts'

/**
 * Reine Regeln der Einstellungsseite `/event/$eventId/settings/$section[/$list]` (Spec 4.1, 4.4):
 * Listen-Unterseiten, die Weiterleitung alter Adressen, der Zustand einer Liste in Worten und der
 * Rückweg `?from=`. Welche Abschnitte es gibt und wer sie sieht, steht im App-Verzeichnis.
 */

/** Einstellungen, die eine Liste sind, und der Abschnitt, in dem ihre Zeile steht. */
export const SETTINGS_LISTS = {
    days: 'planning',
    ratingCategories: 'planning',
    requirements: 'registrations',
    exportBundle: 'results',
    documents: 'publication',
    team: 'team',
    providers: 'providers',
} as const satisfies Record<string, SettingsSectionId>

export type SettingsListId = keyof typeof SETTINGS_LISTS

/** Die Einstellung einer Liste im Katalog: Bezeichnung und Satz der Zeile und der Unterseite. */
export const SETTINGS_LIST_SETTING = {
    days: 'planning.eventDays',
    ratingCategories: 'planning.ratingCategories',
    requirements: 'registrations.requirements',
    exportBundle: 'results.exportBundle',
    documents: 'publication.documents',
    team: 'team.team',
    providers: 'providers.providers',
} as const satisfies Record<SettingsListId, SettingId>

/** Die Liste der Adresse, wenn es sie in diesem Abschnitt gibt, sonst `null` (dann der Abschnitt). */
export function resolveSettingsList(
    section: SettingsSectionId,
    list: unknown,
): SettingsListId | null {
    if (typeof list !== 'string' || !Object.prototype.hasOwnProperty.call(SETTINGS_LISTS, list))
        return null
    const id = list as SettingsListId
    return SETTINGS_LISTS[id] === section ? id : null
}

/** Link auf einen Abschnitt. */
export const settingsSectionLink = (eventId: string, section: SettingsSectionId): CrumbLink => ({
    to: '/event/$eventId/settings/$section',
    params: {eventId, section},
})

/** Link auf eine Listen-Unterseite. */
export const settingsListLink = (eventId: string, list: SettingsListId): CrumbLink => ({
    to: '/event/$eventId/settings/$section/$list',
    params: {eventId, section: SETTINGS_LISTS[list], list},
})

/** Link auf die Übersicht (`/settings`): erster sichtbarer Abschnitt bzw. Navigation. */
export const settingsOverviewLink = (eventId: string): CrumbLink => ({
    to: '/event/$eventId/settings',
    params: {eventId},
})

export type LegacySettingsInput = {
    /** `?settings=<app>[.<abschnitt>]` der Seitenfläche (bis E2). */
    settings?: unknown
    /** `&pane=device`: Reiter „Dieses Gerät“. */
    pane?: unknown
    /** `?tab=settings` des Bereichs „Einstellungen“ (bis 14.11.2026) mit Anker `hash`. */
    tab?: unknown
    hash?: string
}

const leitstandSetup = (eventId: string, setup: 'course' | 'basics'): CrumbLink => ({
    to: '/event/$eventId/timing/leitstand',
    params: {eventId},
    search: {setup},
})

/**
 * Wohin eine alte Adresse der Einstellungen führt (Lesezeichen, Mails), oder `null`, wenn die
 * Adresse keine ist. Zeitnahme und Livestream führen wie bisher in ihren Arbeitsplatz im Zustand
 * „Einrichten“ – nur wer dort einrichten darf, sonst auf die Übersicht. Ob die Person den Abschnitt
 * sieht, entscheidet erst die Seite (`resolveSettingsSection`).
 */
export function legacySettingsRedirect(
    eventId: string,
    input: LegacySettingsInput,
    access: EventAppAccess,
): CrumbLink | null {
    if (input.tab === 'settings') {
        const anchor = decodeURIComponent((input.hash ?? '').replace(/^#/, '')).replace(
            /^event-settings-/,
            '',
        )
        switch (anchor) {
            case 'rating-categories':
                return settingsListLink(eventId, 'ratingCategories')
            case 'requirements':
                return settingsListLink(eventId, 'requirements')
            case 'documents':
                return settingsListLink(eventId, 'documents')
            case 'material':
                return settingsSectionLink(eventId, 'providers')
            case 'timing':
                return leitstandSetup(eventId, 'basics')
            default:
                return settingsSectionLink(eventId, 'raceDay')
        }
    }
    if (input.pane === 'device') return settingsSectionLink(eventId, 'device')
    if (typeof input.settings !== 'string' || input.settings === '') return null
    const [appId, sectionId] = input.settings.split('.', 2)
    const app = EVENT_APPS.find(a => a.id === appId)
    const settings = app?.settings
    if (app === undefined || settings === undefined) return settingsOverviewLink(eventId)
    if (settings.kind === 'target') {
        return appSettingsVisible(app, access)
            ? areaLink(eventId, settings.target)
            : settingsOverviewLink(eventId)
    }
    const named = settings.sections.find(s => s.id === sectionId)
    const section = named ?? visibleSettingsSections(app, access)[0]
    return section ? settingsSectionLink(eventId, section.id) : settingsOverviewLink(eventId)
}

export type SettingsListSummary = {key: string; params: Record<string, string | number>}

/**
 * Der Zustand einer Liste in Worten für ihre Zeile im Abschnitt (Spec 4.4). `count` fehlt, solange
 * geladen wird; Tage nennen ihre Spanne (ISO, formatiert wird in der Zeile), Bedingungen die
 * aktiven, Anbieter, wer dabei ist (`active`) und wessen Antwort fehlt (`waiting`). Mehrzahl über
 * i18next (`count`).
 */
export function settingsListSummary(
    list: SettingsListId,
    input: {count?: number; active?: number; waiting?: number; dates?: readonly string[]},
): SettingsListSummary {
    const base = 'settings.list.summary'
    const count = input.count
    if (count === undefined) return {key: `${base}.loading`, params: {}}
    if (count === 0) return {key: `${base}.${list}.none`, params: {}}
    if (list === 'days') {
        const dates = [...(input.dates ?? [])].sort()
        if (count === 1 && dates.length > 0)
            return {key: `${base}.days.one`, params: {date: dates[0]}}
        return {
            key: `${base}.days.many`,
            params: {count, from: dates[0] ?? '', to: dates[dates.length - 1] ?? ''},
        }
    }
    if (list === 'requirements')
        return {key: `${base}.requirements.count`, params: {count, active: input.active ?? 0}}
    if (list === 'providers' && input.active !== undefined) {
        const waiting = input.waiting ?? 0
        if (waiting > 0)
            return {
                key: `${base}.providers.waiting`,
                params: {count: waiting, active: input.active},
            }
        if (input.active === 0) return {key: `${base}.providers.declined`, params: {}}
        return {key: `${base}.providers.count`, params: {count: input.active}}
    }
    return {key: `${base}.${list}.count`, params: {count}}
}

/** Der Rückweg `?from=`: Pfad, Search und Anker der aktuellen Adresse ohne die Basis des Routers. */
export function fromOf(href: string, basepath: string): string {
    const base = basepath.replace(/\/+$/, '')
    if (base === '' || !href.startsWith(base)) return href
    const rest = href.slice(base.length)
    return rest === '' ? '/' : rest.startsWith('/') ? rest : `/${rest}`
}

/**
 * Zerlegt einen Rückweg; nur eigene Pfade (`/…`), nie eine fremde Adresse (`//…`, `/\…`, `https:`).
 */
export function splitFrom(raw: unknown): {pathname: string; search: string; hash: string} | null {
    if (typeof raw !== 'string' || !raw.startsWith('/')) return null
    if (raw.startsWith('//') || raw.startsWith('/\\')) return null
    const hashAt = raw.indexOf('#')
    const beforeHash = hashAt < 0 ? raw : raw.slice(0, hashAt)
    const hash = hashAt < 0 ? '' : raw.slice(hashAt + 1)
    const searchAt = beforeHash.indexOf('?')
    return {
        pathname: searchAt < 0 ? beforeHash : beforeHash.slice(0, searchAt),
        search: searchAt < 0 ? '' : beforeHash.slice(searchAt),
        hash,
    }
}
