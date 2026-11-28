/**
 * Vorlagen und Kataloge im Bereich „Ausrichter“ (Design 7.3, ADR-0127): „Vorlagen: Regattabüro“ mit Reitern,
 * „Vorlagen: Zeitnahme“, „Vorlagen: Helfer“ und „Daten“ als eigene Seiten. Ersetzt die Seite „Vorlagen &
 * Stammdaten“ (`/config`); deren Adressen leitet [legacyConfigTarget] um.
 */

/** Reiter von „Vorlagen: Regattabüro“ in Anzeigereihenfolge. */
export const OFFICE_TABS = [
    'competition-templates',
    'competition-elements',
    'event-elements',
    'finance',
    'defaults',
] as const
export type OfficeTab = (typeof OFFICE_TABS)[number]

/** Übersetzungsschlüssel von Reiterbeschriftung und Erklärsatz. */
export const OFFICE_TAB_TEXT_KEYS = {
    'competition-templates': {
        label: 'configuration.tabs.competitionTemplates',
        description: 'configuration.tabs.description.competitionTemplates',
    },
    'competition-elements': {
        label: 'configuration.tabs.competitionElements',
        description: 'configuration.tabs.description.competitionElements',
    },
    'event-elements': {
        label: 'configuration.tabs.eventElements',
        description: 'configuration.tabs.description.eventElements',
    },
    finance: {
        label: 'configuration.tabs.finance',
        description: 'configuration.tabs.description.finance',
    },
    defaults: {
        label: 'configuration.tabs.globalSettings',
        description: 'configuration.tabs.description.globalSettings',
    },
} as const satisfies Record<OfficeTab, {label: string; description: string}>

export const isOfficeTab = (value: unknown): value is OfficeTab =>
    typeof value === 'string' && (OFFICE_TABS as readonly string[]).includes(value)

export type OfficeTemplatesSearch = {tab?: OfficeTab}

/** Für die Route: unbekannte Reiter fallen weg (die Seite zeigt dann den ersten). */
export const validateOfficeTemplatesSearch = (
    search: Record<string, unknown>,
): OfficeTemplatesSearch => ({tab: isOfficeTab(search.tab) ? search.tab : undefined})

/** Wohin eine Vorlagen-Adresse führt. */
export type TemplatesTarget =
    | {to: '/organizer/templates'; search: {tab: OfficeTab}}
    | {to: '/organizer/templates/timing'}
    | {to: '/organizer/templates/helpers'}
    | {to: '/organizer/data'}

/**
 * Alte Adresse `/config?tab=…#anker` → neuer Ort. Der Anker sagt eindeutiger als der Reiter, wohin ein
 * Link wollte (`#startlists` → Zeitnahme, `#worktypes` → Helfer); unbekannte Reiter landen auf dem ersten.
 */
export const legacyConfigTarget = (
    tab: unknown,
    hash: string | null | undefined,
): TemplatesTarget => {
    const anchor = hash ? decodeURIComponent(hash.startsWith('#') ? hash.slice(1) : hash) : ''
    if (anchor === 'startlists') return {to: '/organizer/templates/timing'}
    if (anchor === 'worktypes') return {to: '/organizer/templates/helpers'}
    switch (tab) {
        case 'competition-templates':
        case 'competition-elements':
        case 'event-elements':
            return {to: '/organizer/templates', search: {tab}}
        case 'organisation':
            return {to: '/organizer/templates', search: {tab: 'finance'}}
        case 'global-settings':
            return {to: '/organizer/templates', search: {tab: 'defaults'}}
        case 'lists-timing':
            return {to: '/organizer/templates/timing'}
        case 'export-data':
            return {to: '/organizer/data'}
        default:
            return {to: '/organizer/templates', search: {tab: OFFICE_TABS[0]}}
    }
}
