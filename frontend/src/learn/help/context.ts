import type {Slug} from './catalog.ts'

/**
 * Welches Thema zu der Seite passt, auf der jemand das Fragezeichen öffnet (ADR-0136). Jede Adresse
 * der App trifft ein Thema; unbekannte fallen auf „Erste Schritte“.
 */
export type ContextSearch = {tab?: unknown; setup?: unknown}
export type ContextFacts = {
    /** Vereinskonto ohne Rechte der Veranstaltung: Dieselben Reiter bedeuten dort die Vereinssicht. */
    clubView: boolean
    loggedIn: boolean
}

const SETTINGS: Record<string, Slug> = {
    basics: 'find-settings',
    publication: 'publish-period',
    apps: 'apps',
    providers: 'material-event',
    team: 'team-roles',
    planning: 'competitions',
    registrations: 'publish-period',
    raceDay: 'next-rounds',
    results: 'release',
    cash: 'invoices',
    checks: 'referee-dashboard',
    displays: 'boards',
    offers: 'material-provider',
    device: 'find-settings',
}

const EVENT_TABS: Record<string, [office: Slug, club: Slug]> = {
    competitions: ['competitions', 'club-entry'],
    registrations: ['check-entries', 'club-entry'],
    participants: ['check-entries', 'club-people'],
    invoices: ['invoices', 'club-entry'],
    schedule: ['race-day', 'follow'],
    organization: ['helpers', 'helpers'],
    results: ['results-certificates', 'follow'],
}

const COMPETITION_TABS: Record<string, [office: Slug, club: Slug]> = {
    general: ['competitions', 'club-entry'],
    registrations: ['check-entries', 'club-entry'],
    teams: ['check-entries', 'club-entry'],
    setup: ['rounds', 'club-entry'],
    timing: ['timing-setup', 'club-entry'],
    execution: ['race-day', 'follow'],
    places: ['results-certificates', 'follow'],
}

export function contextSlug(path: string, search: ContextSearch, facts: ContextFacts): Slug {
    const parts = path.split('/').filter(Boolean)
    const tab = typeof search.tab === 'string' ? search.tab : undefined
    const pick = (pair: [Slug, Slug] | undefined, fallback: Slug): Slug =>
        pair ? pair[facts.clubView ? 1 : 0] : fallback

    switch (parts[0]) {
        case undefined:
            return facts.loggedIn ? 'first-steps' : 'role-spectator'
        case 'help':
            return 'first-steps'
        case 'login':
        case 'resetPassword':
            return 'account'
        case 'registration':
        case 'invitation':
            return 'club-account'
        case 'personLink':
            return 'person-link'
        case 'materialProviderClaim':
            return 'material-answer'
        case 'dashboard':
            return 'first-steps'
        case 'structure':
            return 'levels'
        case 'o':
            return 'role-spectator'
        case 'results':
            return parts.length > 3 ? 'my-event' : 'follow'
        case 'speaker':
            return 'speaker'
        case 'board':
            return 'boards'
        case 'app':
            return parts[1] === 'timing' ? 'timing-post' : 'helper-app'
        case 'organizer':
            if (parts[1] === 'members') return 'team-roles'
            if (parts[1] === 'templates' && parts[2] === 'timing') return 'timing-setup'
            if (parts[1] === 'templates' && parts[2] === 'helpers') return 'helpers'
            return 'organizer-setup'
        case 'platform':
        case 'administration':
            return 'platform'
        case 'user':
            return parts.length > 1 ? 'account' : 'platform'
        case 'role':
        case 'config':
            return 'team-roles'
        case 'club':
            return facts.clubView ? 'club-people' : 'platform'
        case 'material':
            // `/material` ist die Auswahl des Anbieters: Dort stehen die offenen Einladungen.
            if (parts[1] === undefined) return 'material-answer'
            return parts[1] === 'admin' ? 'platform' : 'material-provider'
        case 'invoices':
            return 'invoices'
        case 'event':
            break
        default:
            return 'first-steps'
    }

    // Ab hier: in einer Veranstaltung (`/event/$eventId/...`) oder in der Veranstaltungsliste.
    if (parts.length < 2) return 'create-event'
    const segment = parts[2]
    switch (segment) {
        case undefined:
            return tab === undefined ? 'first-steps' : pick(EVENT_TABS[tab], 'first-steps')
        case 'settings':
        case 'setup':
            return SETTINGS[parts[3] ?? 'basics'] ?? 'find-settings'
        case 'register':
        case 'registration':
            return 'club-entry'
        case 'info':
            return 'boards'
        case 'streamScenes':
        case 'streamPanel':
        case 'stream':
            return 'livestream'
        case 'liveDashboard':
            return 'referee-dashboard'
        case 'material':
            return 'material-provider'
        case 'eventDay':
            return 'schedule'
        case 'competition':
            return pick(COMPETITION_TABS[tab ?? 'general'], 'competitions')
        case 'timing':
            if (parts[3] === 'leitstand') {
                if (search.setup !== undefined) return 'timing-setup'
                return tab === 'devices' ? 'devices' : 'timing-control'
            }
            return 'timing-post'
        default:
            return 'first-steps'
    }
}
