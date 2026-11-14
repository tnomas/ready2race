import {describe, expect, test} from 'vitest'
import {Action, Privilege, Resource, Scope} from '@api/types.gen.ts'
import deTranslations from '@i18n/de/translations.json'
import enTranslations from '@i18n/en/translations.json'
import daTranslations from '@i18n/da/translations.json'
import {
    appEntryArea,
    appPrimaryArea,
    areaLink,
    EVENT_APPS,
    EventAppAccess,
    eventLocation,
    locateInEvent,
    MAX_AREAS_PER_APP,
    resolveEventTab,
    startPageRedirect,
    visibleEventApps,
    workplaceBackLink,
} from './eventApps.ts'

// --- Testgerüst: dieselbe Rechte-Logik wie UserProvider (GLOBAL schließt OWN ein) --------------

const scopeLevel: Record<Scope, number> = {OWN: 0, GLOBAL: 1}

const p = (action: Action, resource: Resource, scope: Scope = 'GLOBAL'): Privilege => ({
    action,
    resource,
    scope,
})

const accessOf = (granted: Privilege[], extra: {clubId?: string} = {}): EventAppAccess => ({
    loggedIn: true,
    ...extra,
    checkPrivilege: privilege =>
        granted.some(
            g =>
                g.action === privilege.action &&
                g.resource === privilege.resource &&
                scopeLevel[g.scope] >= scopeLevel[privilege.scope],
        ),
    getPrivilegeScope: (action, resource) =>
        granted
            .filter(g => g.action === action && g.resource === resource)
            .reduce<
                Scope | undefined
            >((scope, g) => (scope === undefined || scopeLevel[g.scope] > scopeLevel[scope] ? g.scope : scope), undefined),
})

// Die Jobs wie in backend/…/role/entity/Job.kt (Stand 14.11.2026).
const RESOURCES: Resource[] = [
    'EVENT',
    'REGISTRATION',
    'INVOICE',
    'RESULT',
    'LIVE_DASHBOARD',
    'BOARD',
    'STREAM',
    'USER',
    'CLUB',
    'MATERIAL',
    'ROLE',
]
const admin = accessOf([
    ...RESOURCES.flatMap(r => [p('READ', r), p('UPDATE', r), p('CREATE', r)]),
    p('UPDATE', 'APP_TIMING'),
    p('UPDATE', 'APP_QR_MANAGEMENT'),
    p('UPDATE', 'APP_COMPETITION_CHECK'),
    p('UPDATE', 'APP_EVENT_REQUIREMENT'),
    p('UPDATE', 'APP_CATERER'),
])
const competitionManagement = accessOf([
    p('READ', 'EVENT'),
    p('UPDATE', 'EVENT'),
    p('READ', 'REGISTRATION'),
    p('READ', 'INVOICE'),
    p('READ', 'RESULT'),
    p('UPDATE', 'RESULT'),
    p('READ', 'LIVE_DASHBOARD'),
    p('READ', 'BOARD'),
    p('READ', 'STREAM'),
    p('UPDATE', 'APP_TIMING'),
    p('UPDATE', 'APP_QR_MANAGEMENT'),
    p('READ', 'USER'),
])
const registrationOffice = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'REGISTRATION'),
    p('UPDATE', 'REGISTRATION'),
])
const finance = accessOf([
    p('READ', 'EVENT'),
    p('CREATE', 'INVOICE'),
    p('READ', 'INVOICE'),
    p('READ', 'REGISTRATION'),
])
const judge = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'LIVE_DASHBOARD'),
    p('UPDATE', 'LIVE_DASHBOARD'),
    p('READ', 'RESULT'),
])
const timekeeper = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING')])
const announcer = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('UPDATE', 'BOARD')])
const streamDirector = accessOf([p('READ', 'EVENT'), p('READ', 'STREAM'), p('UPDATE', 'STREAM')])
const helperCheckIn = accessOf([p('UPDATE', 'APP_COMPETITION_CHECK')])
const materialProvider = accessOf([p('READ', 'MATERIAL', 'OWN'), p('UPDATE', 'MATERIAL', 'OWN')])
const clubRep = accessOf(
    [
        p('READ', 'CLUB', 'OWN'),
        p('READ', 'EVENT', 'OWN'),
        p('READ', 'REGISTRATION', 'OWN'),
        p('CREATE', 'REGISTRATION', 'OWN'),
        p('READ', 'INVOICE', 'OWN'),
    ],
    {clubId: 'c1'},
)
const anonymous: EventAppAccess = {
    loggedIn: false,
    checkPrivilege: () => false,
    getPrivilegeScope: () => undefined,
}

const appIds = (access: EventAppAccess) => visibleEventApps(access).map(a => a.id)
const areaIds = (access: EventAppAccess, appId: string) =>
    visibleEventApps(access)
        .find(a => a.id === appId)
        ?.visibleAreas.map(a => a.id)

describe('App-Verzeichnis: Aufbau', () => {
    test('keine App hat mehr als fünf Bereiche', () => {
        for (const a of EVENT_APPS) expect(a.areas.length).toBeLessThanOrEqual(MAX_AREAS_PER_APP)
    })

    test('jeder Name, jede Beschreibung und jeder Bereich ist in de, en und da übersetzt', () => {
        const lookup = (tree: unknown, key: string) =>
            key
                .split('.')
                .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree)
        for (const tree of [deTranslations, enTranslations, daTranslations]) {
            for (const a of EVENT_APPS) {
                expect(typeof lookup(tree, a.nameKey), a.nameKey).toBe('string')
                expect(typeof lookup(tree, a.descriptionKey), a.descriptionKey).toBe('string')
                for (const ar of a.areas)
                    expect(typeof lookup(tree, ar.labelKey), ar.labelKey).toBe('string')
            }
        }
    })
})

describe('App-Verzeichnis: wer sieht welche App', () => {
    test('Administration sieht alle Apps außer der Vereinssicht', () => {
        expect(appIds(admin)).toEqual([
            'raceOffice',
            'referee',
            'timing',
            'boards',
            'speaker',
            'livestream',
            'helpers',
            'material',
        ])
        expect(areaIds(admin, 'raceOffice')).toEqual([
            'planning',
            'registrations',
            'raceDay',
            'results',
            'cash',
        ])
    })

    test('Wettkampfleitung sieht das ganze Regattabüro', () => {
        expect(areaIds(competitionManagement, 'raceOffice')).toEqual([
            'planning',
            'registrations',
            'raceDay',
            'results',
            'cash',
        ])
    })

    test('Meldestelle sieht nur das Regattabüro mit „Meldungen" und landet direkt dort', () => {
        expect(appIds(registrationOffice)).toEqual(['raceOffice'])
        expect(areaIds(registrationOffice, 'raceOffice')).toEqual(['registrations'])
        expect(startPageRedirect(registrationOffice)?.id).toBe('registrations')
    })

    test('Kasse sieht Meldungen und Kasse, sonst nichts', () => {
        expect(appIds(finance)).toEqual(['raceOffice'])
        expect(areaIds(finance, 'raceOffice')).toEqual(['registrations', 'cash'])
    })

    test('Schiedsrichter: nur die App Schiedsrichter, ohne Regattabüro, Anzeigen oder Helfer', () => {
        expect(appIds(judge)).toEqual(['referee'])
        expect(startPageRedirect(judge)?.id).toBe('dashboard')
    })

    test('Job Zeitnahme sieht seine App (früher fehlte die Kachel ohne UPDATE EVENT)', () => {
        expect(appIds(timekeeper)).toEqual(['timing'])
        expect(areaIds(timekeeper, 'timing')).toEqual(['stations', 'mobileCapture'])
        expect(startPageRedirect(timekeeper)?.id).toBe('stations')
    })

    test('Sprecher sieht Anzeigen und Sprecher, Regie nur Livestream', () => {
        expect(appIds(announcer)).toEqual(['boards', 'speaker'])
        expect(startPageRedirect(announcer)).toBeNull()
        expect(appIds(streamDirector)).toEqual(['livestream'])
        expect(startPageRedirect(streamDirector)?.id).toBe('scenes')
    })

    test('Helfer ohne Verwaltungsrecht landet in der Helfer-App', () => {
        expect(appIds(helperCheckIn)).toEqual(['helpers'])
        expect(startPageRedirect(helperCheckIn)?.id).toBe('helperApp')
    })

    test('Materialanbieter landet in der Materialvermietung bei den Anfragen', () => {
        expect(appIds(materialProvider)).toEqual(['material'])
        expect(areaIds(materialProvider, 'material')).toEqual([
            'requests',
            'assignment',
            'damages',
            'fleet',
        ])
        expect(startPageRedirect(materialProvider)?.id).toBe('requests')
    })

    test('Vereinsvertretung hat nur ihre eigene Sicht', () => {
        expect(appIds(clubRep)).toEqual(['club'])
        expect(areaIds(clubRep, 'club')).toEqual([
            'clubRegistration',
            'clubParticipants',
            'clubCompetitions',
            'clubInvoices',
            'clubResults',
        ])
        expect(startPageRedirect(clubRep)?.id).toBe('clubRegistration')
    })

    test('Unangemeldete sehen keine App', () => {
        expect(appIds(anonymous)).toEqual([])
    })
})

describe('App-Verzeichnis: Ortung aus der Adresse', () => {
    test('eventLocation liest Veranstaltung, Unterseite und Reiter', () => {
        expect(eventLocation('/event/e1', {tab: 'schedule'})).toEqual({
            eventId: 'e1',
            segment: null,
            tab: 'schedule',
        })
        expect(eventLocation('/base/event/e1/competition/c1', '?tab=setup', '/base')).toEqual({
            eventId: 'e1',
            segment: 'competition',
            tab: 'setup',
        })
        expect(eventLocation('/event')).toBeNull()
        expect(eventLocation('/results/event/e1')).toBeNull()
        expect(eventLocation('/event/e1/stream/s1')).toBeNull()
    })

    test('Reiter, Unterseiten und Material-Reiter finden ihre App', () => {
        expect(locateInEvent({segment: null, tab: 'participants'}, admin)).toMatchObject({
            app: {id: 'raceOffice'},
            area: {id: 'registrations'},
        })
        expect(locateInEvent({segment: 'competition', tab: 'setup'}, admin)?.area?.id).toBe(
            'planning',
        )
        expect(locateInEvent({segment: 'timing', tab: null}, admin)?.app.id).toBe('timing')
        expect(locateInEvent({segment: 'material', tab: null}, materialProvider)?.area?.id).toBe(
            'requests',
        )
        expect(
            locateInEvent({segment: 'material', tab: 'damages'}, materialProvider)?.area?.id,
        ).toBe('damages')
    })

    test('Zahnrad-Ziele gehören zur App, ohne eigenen Bereich', () => {
        expect(locateInEvent({segment: null, tab: 'settings'}, admin)).toMatchObject({
            app: {id: 'raceOffice'},
            area: null,
        })
        expect(
            locateInEvent({segment: 'material', tab: 'settings'}, materialProvider),
        ).toMatchObject({
            app: {id: 'material'},
            area: null,
        })
    })

    test('derselbe Reiter gehört der Vereinsvertretung zur Vereinssicht', () => {
        expect(locateInEvent({segment: null, tab: 'competitions'}, clubRep)?.area?.id).toBe(
            'clubCompetitions',
        )
        expect(locateInEvent({segment: 'register', tab: null}, clubRep)?.area?.id).toBe(
            'clubRegistration',
        )
    })

    test('alte und nicht erlaubte Reiter fallen auf die Startseite', () => {
        expect(resolveEventTab('betrieb', admin)).toBeNull()
        expect(resolveEventTab('general', admin)).toBeNull()
        expect(resolveEventTab('schedule', judge)).toBeNull()
        expect(resolveEventTab('schedule', admin)).toBe('schedule')
        expect(resolveEventTab(undefined, admin)).toBeNull()
    })
})

describe('App-Verzeichnis: Ziele', () => {
    test('häufigste Handlung: Renntag, Leitstand, Regie; sonst der erste sichtbare Bereich', () => {
        const byId = (access: EventAppAccess, id: string) =>
            visibleEventApps(access).find(a => a.id === id)!
        expect(appPrimaryArea(byId(admin, 'raceOffice')).id).toBe('raceDay')
        expect(appPrimaryArea(byId(finance, 'raceOffice')).id).toBe('registrations')
        expect(appPrimaryArea(byId(admin, 'timing')).id).toBe('leitstand')
        expect(appPrimaryArea(byId(timekeeper, 'timing')).id).toBe('stations')
        expect(appPrimaryArea(byId(admin, 'livestream')).id).toBe('director')
    })

    test('Einstieg einer App bevorzugt einen Bereich im Rahmen', () => {
        const timing = visibleEventApps(admin).find(a => a.id === 'timing')!
        expect(appEntryArea(timing).id).toBe('stations')
        const livestream = visibleEventApps(admin).find(a => a.id === 'livestream')!
        expect(appEntryArea(livestream).id).toBe('scenes')
    })

    test('Links der Bereiche', () => {
        expect(areaLink('e1', {kind: 'tab', tab: 'schedule'})).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e1'},
            search: {tab: 'schedule'},
        })
        expect(areaLink('e1', {kind: 'page', page: 'material', materialTab: 'damages'})).toEqual({
            to: '/event/$eventId/material',
            params: {eventId: 'e1'},
            search: {tab: 'damages'},
        })
    })

    test('Rückweg der Arbeitsplätze in ihre App, sonst Startseite', () => {
        expect(workplaceBackLink('e1', 'leitstand', admin)).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e1'},
            search: {tab: 'stations'},
        })
        expect(workplaceBackLink('e1', 'director', admin).to).toBe('/event/$eventId/streamScenes')
        expect(workplaceBackLink('e1', 'speaker', admin)).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e1'},
        })
    })
})
