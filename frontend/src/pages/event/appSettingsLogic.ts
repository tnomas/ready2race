import {AreaTarget, EVENT_APPS, EventAppId, EventTabKey, SettingsSectionId} from './eventApps.ts'

/**
 * Adressen der Einstellungen (ADR-0116). Die Seitenfläche einer App öffnet man über ihr Zahnrad
 * oder per Adresse `?settings=<app>[.<abschnitt>][&pane=device]` auf der Veranstaltungsseite (die
 * Seite öffnet die Fläche und nimmt den Parameter wieder aus der Adresse).
 */

export type SettingsPane = 'event' | 'device'

export type SettingsRequest = {
    app: EventAppId
    section?: SettingsSectionId
    pane?: SettingsPane
}

const APP_IDS = EVENT_APPS.map(a => a.id) as readonly string[]

const sectionsOf = (app: EventAppId): readonly SettingsSectionId[] => {
    const s = EVENT_APPS.find(a => a.id === app)?.settings
    return s?.kind === 'sheet' ? s.sections.map(x => x.id) : []
}

/** `raceOffice.raceDay` → `{app, section}`; Unbekanntes ergibt `null` bzw. keinen Abschnitt. */
export function parseSettingsParam(raw: unknown, pane?: unknown): SettingsRequest | null {
    if (typeof raw !== 'string' || raw === '') return null
    const [app, section] = raw.split('.', 2)
    if (!APP_IDS.includes(app)) return null
    const appId = app as EventAppId
    const known = section !== undefined && sectionsOf(appId).includes(section as SettingsSectionId)
    return {
        app: appId,
        ...(known ? {section: section as SettingsSectionId} : {}),
        ...(pane === 'device' ? {pane: 'device' as const} : {}),
    }
}

/** Gegenstück zu `parseSettingsParam`. */
export const settingsParam = (request: SettingsRequest): string =>
    request.section ? `${request.app}.${request.section}` : request.app

/**
 * Wohin die alten Adressen des Bereichs „Einstellungen" (`?tab=settings#<anker>`) führen: auf das
 * Arbeitsbild, über dem die zuständige Seitenfläche aufgeht, auf „Veranstaltung einrichten"
 * (Dokumente) oder in den Leitstand (Zeitnahme). Ohne oder mit unbekanntem Anker: das Zahnrad des Regattabüros über dem Renntag.
 */
export type LegacySettingsTarget =
    | {kind: 'setup'}
    /** Zeitnahme: Leitstand › Einrichten › Grundlagen (ADR-0118). */
    | {kind: 'timingSetup'}
    | {kind: 'sheet'; tab?: EventTabKey; settings: string}

export function legacySettingsTarget(hash: string | null | undefined): LegacySettingsTarget {
    const raw = decodeURIComponent((hash ?? '').replace(/^#/, '')).replace(/^event-settings-/, '')
    switch (raw) {
        case 'rating-categories':
            return {kind: 'sheet', tab: 'competitions', settings: 'raceOffice.planning'}
        case 'requirements':
            return {kind: 'sheet', tab: 'registrations', settings: 'raceOffice.registrations'}
        case 'timing':
            return {kind: 'timingSetup'}
        case 'documents':
        case 'material':
            return {kind: 'setup'}
        default:
            return {kind: 'sheet', tab: 'schedule', settings: 'raceOffice.raceDay'}
    }
}

/** Sprungziel eines Abschnitts in der Seitenfläche. */
export const sectionAnchor = (section: SettingsSectionId) => `app-settings-${section}`

/**
 * Richtet die App im Arbeitsplatz ein statt in der Seitenfläche (Zeitnahme, Livestream; ADR-0118),
 * führt `?settings=<app>` dorthin: das Ziel ihres Zahnrads. Sonst `null` (Seitenfläche).
 */
export function settingsWorkplaceTarget(request: SettingsRequest): AreaTarget | null {
    const s = EVENT_APPS.find(a => a.id === request.app)?.settings
    return s?.kind === 'target' ? s.target : null
}

/**
 * Wartet `?settings=` auf die Landung der Startseite? Die Seitenfläche gehört zu dem Ort, an dem
 * sie aufgeht; leitet die Startseite in eine App weiter (eine bediente App, ADR-0114), schlösse der
 * Ortswechsel eine schon geöffnete Fläche gleich wieder. Solange die Apps der Veranstaltung noch
 * nicht feststehen, ist offen, ob weitergeleitet wird. Der Sprung ins Einrichten eines
 * Arbeitsplatzes (ADR-0118) hat Vorrang und wartet nie.
 */
export function settingsWaitsForLanding(input: {
    onStartPage: boolean
    workplaceSetup: boolean
    appsKnown: boolean
    redirects: boolean
}): boolean {
    return input.onStartPage && !input.workplaceSetup && (!input.appsKnown || input.redirects)
}

/**
 * Was die Weiterleitung von der Startseite in einen Bereich aus der Adresse mitnimmt:
 * `?settings=`/`?pane=` der Anfrage, damit die Fläche am Ziel aufgeht.
 */
export function landingCarry(search: {settings?: string; pane?: 'device'}): {
    settings?: string
    pane?: 'device'
} {
    return {
        ...(search.settings !== undefined ? {settings: search.settings} : {}),
        ...(search.pane !== undefined ? {pane: search.pane} : {}),
    }
}
