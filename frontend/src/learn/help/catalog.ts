import type {EventAreaId, SettingsSectionId} from '../../pages/event/eventApps.ts'

/**
 * Das Verzeichnis der Hilfe (ADR-0136): alles, was nicht von der Sprache abhängt – Kennungen,
 * Gruppen, Ziele in der App, Zuordnung von Rollen zu Anleitungen. Die Texte liegen je Sprache in
 * `content/<sprache>.ts` und werden erst geladen, wenn jemand die Hilfe öffnet.
 *
 * Jede Kennung steht hier genau einmal; die Typen der Inhaltsdateien verlangen zu jeder einen Text,
 * `help.test.ts` prüft Vollständigkeit, Ziele und die eingebundenen Bezeichnungen der Oberfläche.
 */

// --- Rollen -------------------------------------------------------------------------------------

/** In Anzeigereihenfolge: erst wer ohne Konto arbeitet, dann die Arbeitsplätze, dann die Ebenen. */
export const ROLE_IDS = [
    'spectator',
    'athlete',
    'club',
    'helper',
    'raceOffice',
    'management',
    'referee',
    'timing',
    'speaker',
    'director',
    'displays',
    'cash',
    'provider',
    'organizerLead',
    'operator',
] as const
export type RoleId = (typeof ROLE_IDS)[number]

// --- Anleitungen --------------------------------------------------------------------------------

/** Gruppen der Anleitungen, entlang des Lebenszyklus einer Veranstaltung. */
export const GUIDE_GROUPS = [
    'orientation',
    'setup',
    'planning',
    'entries',
    'raceDay',
    'after',
    'personal',
    'organizer',
] as const
export type GuideGroup = (typeof GUIDE_GROUPS)[number]

/**
 * Wohin „Dorthin“ führt. Ziele in einer Veranstaltung (`area`, `settings`, `start`, `leitstand`)
 * gelten für die gerade offene, sonst die zuletzt geöffnete Veranstaltung.
 */
export type HelpTarget =
    | {kind: 'area'; area: EventAreaId}
    | {kind: 'settings'; section: SettingsSectionId}
    | {kind: 'start'}
    /** Der Leitstand im Zustand „Einrichten“ bzw. sein Reiter „Geräte“. */
    | {kind: 'leitstand'; view: 'setup' | 'devices'}
    | {kind: 'route'; to: HelpRoute}
    /** Das eigene Konto bzw. der eigene Verein. */
    | {kind: 'account'}
    | {kind: 'ownClub'}

/** Feste Adressen außerhalb einer Veranstaltung; `public` heißt: auch ohne Anmeldung erreichbar. */
export const HELP_ROUTES = {
    '/': {labelKey: 'navigation.titles.events', public: true},
    '/event': {labelKey: 'apps.frame.allEvents', public: false},
    '/results': {labelKey: 'landing.liveEventsLink', public: true},
    '/login': {labelKey: 'user.login.login', public: true},
    '/registration': {labelKey: 'user.registration.register', public: true},
    '/resetPassword': {labelKey: 'user.resetPassword.resetPassword', public: true},
    '/dashboard': {labelKey: 'navigation.titles.dashboard', public: false},
    '/organizer': {labelKey: 'organizer.area.master', public: false},
    '/organizer/appearance': {labelKey: 'organizer.area.appearance', public: false},
    '/organizer/mails': {labelKey: 'organizer.area.mails', public: false},
    '/organizer/members': {labelKey: 'organizer.area.members', public: false},
    '/organizer/templates': {labelKey: 'organizer.area.templatesOffice', public: false},
    '/organizer/templates/timing': {labelKey: 'organizer.area.templatesTiming', public: false},
    '/organizer/templates/helpers': {labelKey: 'organizer.area.templatesHelpers', public: false},
    '/organizer/data': {labelKey: 'organizer.area.data', public: false},
    '/platform/organizers': {labelKey: 'platform.organizers.title', public: false},
    '/user': {labelKey: 'navigation.titles.users', public: false},
    '/club': {labelKey: 'navigation.titles.clubs', public: false},
    '/material': {labelKey: 'navigation.titles.material', public: false},
    '/material/admin': {labelKey: 'navigation.titles.materialAdmin', public: false},
    '/material/fleet': {labelKey: 'apps.areas.fleet', public: false},
    '/administration': {labelKey: 'navigation.titles.administration', public: false},
    '/app': {labelKey: 'apps.areas.helperApp', public: false},
} as const satisfies Record<string, {labelKey: string; public: boolean}>
export type HelpRoute = keyof typeof HELP_ROUTES

const area = (id: EventAreaId): HelpTarget => ({kind: 'area', area: id})
const settings = (section: SettingsSectionId): HelpTarget => ({kind: 'settings', section})
const route = (to: HelpRoute): HelpTarget => ({kind: 'route', to})

type GuideEntry = {group: GuideGroup; to?: readonly HelpTarget[]}

export const GUIDES = {
    // Orientierung
    'first-steps': {group: 'orientation', to: [{kind: 'start'}]},
    'find-settings': {group: 'orientation', to: [settings('basics')]},
    'quick-jump': {group: 'orientation'},
    // Veranstaltung aufsetzen
    'create-event': {group: 'setup', to: [route('/event')]},
    'reuse-event': {group: 'setup', to: [route('/event')]},
    'test-event': {group: 'setup', to: [route('/event')]},
    apps: {group: 'setup', to: [settings('apps')]},
    'publish-period': {group: 'setup', to: [settings('publication'), settings('registrations')]},
    'team-roles': {group: 'setup', to: [settings('team'), route('/organizer/members')]},
    // Planen
    competitions: {group: 'planning', to: [area('planning')]},
    rounds: {group: 'planning', to: [area('planning')]},
    schedule: {group: 'planning', to: [area('raceDay')]},
    'timing-setup': {group: 'planning', to: [{kind: 'leitstand', view: 'setup'}]},
    devices: {group: 'planning', to: [{kind: 'leitstand', view: 'devices'}]},
    boards: {group: 'planning', to: [area('boards')]},
    livestream: {group: 'planning', to: [area('director')]},
    helpers: {group: 'planning', to: [area('team'), route('/organizer/templates/helpers')]},
    'material-event': {group: 'planning', to: [settings('providers'), settings('offers')]},
    'material-answer': {group: 'planning', to: [route('/material'), settings('offers')]},
    // Meldungen
    'club-account': {group: 'entries', to: [route('/registration')]},
    'club-entry': {group: 'entries', to: [area('clubRegistration')]},
    'club-people': {group: 'entries', to: [{kind: 'ownClub'}]},
    'late-change': {group: 'entries', to: [area('registrations')]},
    'check-entries': {group: 'entries', to: [area('registrations')]},
    finalize: {group: 'entries', to: [area('registrations')]},
    invoices: {group: 'entries', to: [area('cash'), settings('cash')]},
    // Renntag
    'race-day': {group: 'raceDay', to: [area('raceDay')]},
    'referee-dashboard': {group: 'raceDay', to: [area('dashboard')]},
    'timing-post': {group: 'raceDay', to: [area('stations')]},
    'timing-control': {group: 'raceDay', to: [area('leitstand')]},
    'enter-results': {group: 'raceDay', to: [area('raceDay')]},
    clarification: {group: 'raceDay', to: [area('dashboard')]},
    release: {group: 'raceDay', to: [settings('results')]},
    'next-rounds': {group: 'raceDay', to: [settings('raceDay')]},
    delay: {group: 'raceDay', to: [area('raceDay')]},
    speaker: {group: 'raceDay', to: [area('speakerBoard')]},
    'helper-app': {group: 'raceDay', to: [route('/app')]},
    'material-provider': {group: 'raceDay', to: [area('requests'), route('/material/fleet')]},
    // Danach
    'results-certificates': {group: 'after', to: [area('results')]},
    // Für mich
    follow: {group: 'personal', to: [route('/results')]},
    'my-event': {group: 'personal', to: [route('/results')]},
    account: {group: 'personal', to: [{kind: 'account'}, route('/resetPassword')]},
    'person-link': {group: 'personal', to: [{kind: 'account'}]},
    // Ausrichter und Plattform
    'organizer-setup': {
        group: 'organizer',
        to: [route('/organizer'), route('/organizer/templates')],
    },
    platform: {group: 'organizer', to: [route('/platform/organizers'), route('/user')]},
} as const satisfies Record<string, GuideEntry>
export type GuideId = keyof typeof GUIDES
export const GUIDE_IDS = Object.keys(GUIDES) as GuideId[]

// --- Rollen und ihre Aufgaben -------------------------------------------------------------------

type RoleEntry = {
    /** Arbeitet diese Rolle ohne Konto? Dann steht sie für nicht Angemeldete vorn. */
    account: boolean
    /** Die typischen Aufgaben (3–7), in der Reihenfolge, in der sie anfallen. */
    guides: readonly GuideId[]
    /** Die Checkliste des Arbeitsplatzes, wenn es eine gibt. */
    checklist?: ChecklistId
}

export const CHECKLIST_IDS = [
    'week-before',
    'day-before',
    'morning',
    'after-event',
    'desk-office',
    'desk-timing',
    'desk-referee',
    'desk-speaker',
    'desk-director',
    'desk-displays',
    'desk-helpers',
] as const
export type ChecklistId = (typeof CHECKLIST_IDS)[number]

export const ROLES = {
    spectator: {account: false, guides: ['follow', 'my-event', 'account']},
    athlete: {account: false, guides: ['my-event', 'follow', 'person-link', 'account']},
    club: {
        account: true,
        guides: ['club-account', 'club-people', 'club-entry', 'late-change', 'person-link'],
    },
    helper: {
        account: true,
        guides: ['helper-app', 'timing-post', 'account'],
        checklist: 'desk-helpers',
    },
    raceOffice: {
        account: true,
        guides: ['publish-period', 'check-entries', 'late-change', 'finalize', 'material-event'],
        checklist: 'desk-office',
    },
    management: {
        account: true,
        guides: [
            'create-event',
            'competitions',
            'rounds',
            'schedule',
            'race-day',
            'next-rounds',
            'results-certificates',
        ],
        checklist: 'desk-office',
    },
    referee: {
        account: true,
        guides: ['referee-dashboard', 'clarification', 'enter-results', 'release'],
        checklist: 'desk-referee',
    },
    timing: {
        account: true,
        guides: ['timing-setup', 'devices', 'timing-control', 'timing-post', 'enter-results'],
        checklist: 'desk-timing',
    },
    speaker: {account: true, guides: ['speaker', 'follow', 'account'], checklist: 'desk-speaker'},
    director: {
        account: true,
        guides: ['livestream', 'race-day', 'account'],
        checklist: 'desk-director',
    },
    displays: {account: true, guides: ['boards', 'delay', 'release'], checklist: 'desk-displays'},
    cash: {account: true, guides: ['invoices', 'check-entries', 'find-settings']},
    provider: {account: true, guides: ['material-answer', 'material-provider', 'account']},
    organizerLead: {
        account: true,
        guides: ['organizer-setup', 'create-event', 'reuse-event', 'test-event', 'team-roles'],
    },
    operator: {account: true, guides: ['platform', 'organizer-setup', 'team-roles']},
} as const satisfies Record<RoleId, RoleEntry>

// --- Störfälle ----------------------------------------------------------------------------------

type IncidentEntry = {guide?: GuideId; card: boolean}

/** `card`: steht auch auf der gedruckten Notfallkarte. */
export const INCIDENTS = {
    network: {card: true},
    'device-silent': {guide: 'devices', card: true},
    'wrong-call': {guide: 'race-day', card: true},
    'start-missed': {guide: 'race-day', card: true},
    'wrong-time': {guide: 'enter-results', card: true},
    'finished-by-mistake': {guide: 'race-day', card: true},
    'wrong-published': {guide: 'release', card: true},
    'boat-missing': {guide: 'finalize', card: true},
    'session-expired': {guide: 'account', card: true},
    'stale-display': {guide: 'boards', card: true},
    forbidden: {guide: 'team-roles', card: true},
    'organizer-choice': {card: false},
    'app-missing': {guide: 'apps', card: false},
    'club-cannot-enter': {guide: 'publish-period', card: false},
    'next-round-blocked': {guide: 'next-rounds', card: true},
    'mail-missing': {guide: 'account', card: false},
    'provider-away': {guide: 'material-event', card: true},
} as const satisfies Record<string, IncidentEntry>
export type IncidentId = keyof typeof INCIDENTS
export const INCIDENT_IDS = Object.keys(INCIDENTS) as IncidentId[]

// --- Verstehen ----------------------------------------------------------------------------------

export const CONCEPT_IDS = [
    'levels',
    'rights',
    'lifecycle',
    'match-states',
    'numbers',
    'shortcuts',
] as const
export type ConceptId = (typeof CONCEPT_IDS)[number]

export type DiagramId = 'levels' | 'lifecycle' | 'matchStates' | 'scopes'

/** Welches Schaubild ein Thema trägt. */
export const CONCEPT_DIAGRAM: Partial<Record<ConceptId, DiagramId>> = {
    levels: 'levels',
    rights: 'scopes',
    lifecycle: 'lifecycle',
    'match-states': 'matchStates',
}

export const FAQ_IDS = [
    'who-sees-event',
    'organizer-vs-platform',
    'change-after-close',
    'two-numbers',
    'no-menu',
    'test-safely',
    'results-not-public',
    'offline-timing',
    'forgot-password',
    'language',
    'print',
    'no-account-needed',
] as const
export type FaqId = (typeof FAQ_IDS)[number]

/** Wohin eine häufige Frage weiterführt. */
export const FAQ_SEE: Record<FaqId, Slug> = {
    'who-sees-event': 'publish-period',
    'organizer-vs-platform': 'levels',
    'change-after-close': 'late-change',
    'two-numbers': 'numbers',
    'no-menu': 'rights',
    'test-safely': 'test-event',
    'results-not-public': 'release',
    'offline-timing': 'timing-post',
    'forgot-password': 'account',
    language: 'account',
    print: 'checklists',
    'no-account-needed': 'my-event',
}

// --- Adressen -----------------------------------------------------------------------------------

/** Sammelseiten ohne eigenes Verzeichnis. */
export const PAGE_IDS = ['trouble', 'emergency-card', 'checklists', 'glossary', 'faq'] as const
export type PageId = (typeof PAGE_IDS)[number]

export type RoleSlug = `role-${RoleId}`
export type ChecklistSlug = `checklist-${ChecklistId}`
/** Was hinter `/help/<slug>` steht. */
export type Slug = GuideId | ConceptId | PageId | RoleSlug | ChecklistSlug

export type Entry =
    | {kind: 'guide'; id: GuideId}
    | {kind: 'concept'; id: ConceptId}
    | {kind: 'role'; id: RoleId}
    | {kind: 'checklist'; id: ChecklistId}
    | {kind: 'page'; id: PageId}

const includes = <T extends string>(list: readonly T[], value: string): value is T =>
    (list as readonly string[]).includes(value)

/** Frühere Adressen der 16 Artikel; sie führen weiter zu ihrem Nachfolger. */
const LEGACY: Record<string, Slug> = {
    start: 'first-steps',
    event: 'create-event',
    races: 'competitions',
    entries: 'finalize',
    day: 'race-day',
    timing: 'timing-setup',
    results: 'results-certificates',
    team: 'team-roles',
    displays: 'boards',
    material: 'material-provider',
    cash: 'invoices',
}

export function entryOf(slug: string): Entry | null {
    const resolved = LEGACY[slug] ?? slug
    if (includes(GUIDE_IDS, resolved)) return {kind: 'guide', id: resolved}
    if (includes(CONCEPT_IDS, resolved)) return {kind: 'concept', id: resolved}
    if (includes(PAGE_IDS, resolved)) return {kind: 'page', id: resolved}
    if (resolved.startsWith('role-')) {
        const id = resolved.slice(5)
        if (includes(ROLE_IDS, id)) return {kind: 'role', id}
    }
    if (resolved.startsWith('checklist-')) {
        const id = resolved.slice(10)
        if (includes(CHECKLIST_IDS, id)) return {kind: 'checklist', id}
    }
    return null
}

export const slugOf = (entry: Entry): Slug => {
    switch (entry.kind) {
        case 'role':
            return `role-${entry.id}`
        case 'checklist':
            return `checklist-${entry.id}`
        default:
            return entry.id
    }
}

export const ALL_SLUGS: Slug[] = [
    ...GUIDE_IDS,
    ...CONCEPT_IDS,
    ...PAGE_IDS,
    ...ROLE_IDS.map((id): RoleSlug => `role-${id}`),
    ...CHECKLIST_IDS.map((id): ChecklistSlug => `checklist-${id}`),
]

/** Die Rollen, zu deren Aufgaben eine Anleitung gehört. */
export const rolesOfGuide = (guide: GuideId): RoleId[] =>
    ROLE_IDS.filter(role => (ROLES[role].guides as readonly GuideId[]).includes(guide))

export const guidesOfGroup = (group: GuideGroup): GuideId[] =>
    GUIDE_IDS.filter(id => GUIDES[id].group === group)

export const targetsOf = (guide: GuideId): readonly HelpTarget[] =>
    (GUIDES[guide] as GuideEntry).to ?? []
