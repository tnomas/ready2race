import {describe, expect, test} from 'vitest'
import {Action, Privilege, Resource, Scope} from '@api/types.gen.ts'
import deTranslations from '@i18n/de/translations.json'
import enTranslations from '@i18n/en/translations.json'
import daTranslations from '@i18n/da/translations.json'
import type {EventAppKey} from '@api/types.gen.ts'
import {
    ACTIVATABLE_APPS,
    appEntryArea,
    appPrimaryArea,
    appReadOnly,
    appSettingsVisible,
    areaReadOnly,
    areaCarryFrom,
    areaLink,
    EVENT_APPS,
    EventAppAccess,
    eventLocation,
    inactiveAppAt,
    isAppActive,
    locateInEvent,
    MAX_AREAS_PER_APP,
    resolveEventTab,
    startPageRedirect,
    switchEventLink,
    visibleEventApps,
    appSwitcherEntries,
    areaNameKey,
    soleWorkplace,
    workplaceOf,
    WORKPLACE_NAME_KEYS,
    timingStationsLink,
    roleOfInactiveApp,
    resolveSettingsSection,
    settingsLinkFor,
    settingsNav,
    SettingsNavGroup,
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

// Die Jobs wie in backend/…/role/entity/Job.kt (Stand B3b, 20.11.2026).
const APP_RIGHTS: Resource[] = [
    'COMPETITION',
    'REGISTRATION',
    'EXECUTION',
    'RESULT',
    'INVOICE',
    'LIVE_DASHBOARD',
    'TIMING',
    'BOARD',
    'STREAM',
    'TASK',
]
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
    'TIMING',
    'COMPETITION',
    'EXECUTION',
    'TASK',
    'TEMPLATE',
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
    // Seit B3a trägt die Wettkampfleitung alle Rechte je App (ADR-0117).
    ...APP_RIGHTS.map(r => p('UPDATE', r)),
    p('READ', 'TEMPLATE'),
    p('UPDATE', 'TEMPLATE'),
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
    p('UPDATE', 'INVOICE'),
    p('READ', 'REGISTRATION'),
])
const judge = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'LIVE_DASHBOARD'),
    p('UPDATE', 'LIVE_DASHBOARD'),
    p('READ', 'RESULT'),
])
const timekeeper = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING'), p('UPDATE', 'TIMING')])
const capturing = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING')])
const announcer = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('READ', 'RESULT')])
const displays = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('UPDATE', 'BOARD')])
const executionOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EXECUTION')])
const competitionOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'COMPETITION')])
const eventOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EVENT')])
const helperCoordination = accessOf([
    p('READ', 'EVENT'),
    p('UPDATE', 'TASK'),
    p('READ', 'USER'),
    p('UPDATE', 'APP_COMPETITION_CHECK'),
])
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
const readOnly = accessOf([p('READ', 'EVENT')])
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
const readOnlyIds = (access: EventAppAccess, appId: string) =>
    visibleEventApps(access)
        .find(a => a.id === appId)
        ?.visibleAreas.filter(a => areaReadOnly(a, access))
        .map(a => a.id)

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

    test('Meldestelle hält „Meldungen" und liest Planung, Renntag, Ergebnisse', () => {
        expect(appIds(registrationOffice)).toEqual(['raceOffice'])
        expect(areaIds(registrationOffice, 'raceOffice')).toEqual([
            'planning',
            'registrations',
            'raceDay',
            'results',
        ])
        expect(readOnlyIds(registrationOffice, 'raceOffice')).toEqual([
            'planning',
            'raceDay',
            'results',
        ])
        expect(startPageRedirect(registrationOffice)?.id).toBe('registrations')
    })

    test('Kasse landet in „Kasse", nicht in „Meldungen" (O2)', () => {
        expect(appIds(finance)).toEqual(['raceOffice'])
        expect(areaIds(finance, 'raceOffice')).toEqual([
            'planning',
            'registrations',
            'raceDay',
            'results',
            'cash',
        ])
        const office = visibleEventApps(finance)[0]
        expect(appEntryArea(office, finance).id).toBe('cash')
        expect(startPageRedirect(finance)?.id).toBe('cash')
    })

    test('Schiedsrichter: landet im Dashboard, das Regattabüro steht lesend daneben', () => {
        expect(appIds(judge)).toEqual(['raceOffice', 'referee'])
        expect(appReadOnly(visibleEventApps(judge)[0], judge)).toBe(true)
        expect(appReadOnly(visibleEventApps(judge)[1], judge)).toBe(false)
        expect(startPageRedirect(judge)?.id).toBe('dashboard')
        expect(resolveEventTab('schedule', judge)).toBe('schedule')
        expect(resolveEventTab('registrations', judge)).toBeNull()
    })

    test('Job Zeitnahme steigt im Leitstand ein, nur APP_TIMING auf der Posten-Seite (W2)', () => {
        expect(appIds(timekeeper)).toEqual(['raceOffice', 'timing'])
        // Posten öffnen, teilen und die mobile Erfassung liegen im Leitstand unter „Geräte“.
        expect(areaIds(timekeeper, 'timing')).toEqual(['leitstand'])
        expect(startPageRedirect(timekeeper)?.id).toBe('leitstand')
        // Nur erfassen (APP_TIMING): die Posten-Seite, kein Leitstand.
        expect(areaIds(capturing, 'timing')).toEqual(['stations'])
        expect(startPageRedirect(capturing)?.id).toBe('stations')
    })

    test('Sprecher liest Anzeigen und landet am Sprecher-Board; Anzeigen bedient die Anzeigen', () => {
        expect(appIds(announcer)).toEqual(['raceOffice', 'boards', 'speaker'])
        expect(readOnlyIds(announcer, 'boards')).toEqual(['boards'])
        expect(startPageRedirect(announcer)?.id).toBe('speakerBoard')
        expect(appIds(displays)).toEqual(['raceOffice', 'boards', 'speaker'])
        expect(readOnlyIds(displays, 'boards')).toEqual([])
        expect(startPageRedirect(displays)).toBeNull()
        expect(appIds(streamDirector)).toEqual(['raceOffice', 'livestream'])
        expect(startPageRedirect(streamDirector)?.id).toBe('director')
    })

    test('nur READ EVENT: lesendes Regattabüro, Einstieg im Renntag, ohne Zahnrad', () => {
        expect(appIds(readOnly)).toEqual(['raceOffice'])
        expect(readOnlyIds(readOnly, 'raceOffice')).toEqual(['planning', 'raceDay', 'results'])
        expect(startPageRedirect(readOnly)?.id).toBe('raceDay')
        expect(appSettingsVisible(visibleEventApps(readOnly)[0], readOnly)).toBe(false)
    })

    test('das Zahnrad verlangt einen schreibend gehaltenen Bereich', () => {
        expect(appSettingsVisible(visibleEventApps(judge)[0], judge)).toBe(false)
        expect(
            appSettingsVisible(visibleEventApps(registrationOffice)[0], registrationOffice),
        ).toBe(true)
        expect(appSettingsVisible(visibleEventApps(admin)[0], admin)).toBe(true)
    })

    test('Wettkampfleitung hält Planung, Renntag und Ergebnisse schreibend', () => {
        expect(readOnlyIds(competitionManagement, 'raceOffice')).toEqual([])
    })

    test('je Bereich sein Recht: Renntag mit EXECUTION, Planung mit COMPETITION', () => {
        expect(readOnlyIds(executionOnly, 'raceOffice')).toEqual(['planning', 'results'])
        expect(startPageRedirect(executionOnly)?.id).toBe('raceDay')
        expect(readOnlyIds(competitionOnly, 'raceOffice')).toEqual(['raceDay', 'results'])
        expect(startPageRedirect(competitionOnly)?.id).toBe('planning')
        // UPDATE EVENT allein bedient keinen Bereich mehr (es richtet die Veranstaltung ein).
        expect(readOnlyIds(eventOnly, 'raceOffice')).toEqual(['planning', 'raceDay', 'results'])
    })

    test('Helfer-Koordination sieht Team und Helfer-App', () => {
        expect(areaIds(helperCoordination, 'helpers')).toEqual(['team', 'helperApp'])
        expect(startPageRedirect(helperCoordination)?.id).toBe('team')
    })

    test('Helfer ohne Verwaltungsrecht bleibt auf der Startseite (Helfer-App hat eigene Sitzung)', () => {
        expect(appIds(helperCheckIn)).toEqual(['helpers'])
        expect(areaIds(helperCheckIn, 'helpers')).toEqual(['helperApp'])
        // Keine Weiterleitung in die PWA: dort wartete nur deren Anmeldemaske.
        expect(startPageRedirect(helperCheckIn)).toBeNull()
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

    // Nachgezogen aus dem entfallenen eventSections.test.ts (Unterseiten → Bereich, Adressen
    // außerhalb), jetzt gegen Apps statt Lebenszyklus-Bereiche.
    test.each([
        ['eventDay', 'raceOffice', 'planning'],
        ['registration', 'raceOffice', 'registrations'],
        ['register', 'raceOffice', 'registrations'],
        ['liveDashboard', 'referee', 'dashboard'],
        ['info', 'boards', 'boards'],
        ['streamPanel', 'livestream', 'director'],
    ])('Unterseite %s gehört zu %s › %s', (segment, appId, areaId) => {
        expect(locateInEvent({segment, tab: null}, admin)).toMatchObject({
            app: {id: appId},
            area: {id: areaId},
        })
    })

    test('unbekannte Unterseiten und Reiter gehören zu keiner App', () => {
        expect(locateInEvent({segment: 'unbekannt', tab: null}, admin)).toBeNull()
        expect(locateInEvent({segment: 'constructor', tab: null}, admin)).toBeNull()
        expect(locateInEvent({segment: null, tab: 'constructor'}, admin)).toBeNull()
        expect(locateInEvent({segment: null, tab: null}, admin)).toBeNull()
        // Der Reiter einer Unterseite ist kein Bereich (Wettkampfseite hat eigene Reiter).
        expect(locateInEvent({segment: 'competition', tab: 'settings'}, admin)?.area?.id).toBe(
            'planning',
        )
    })

    test('Adressen außerhalb einer Veranstaltung', () => {
        for (const path of [
            '/',
            '/event/',
            '/dashboard',
            '/speaker/event/e1',
            '/board/e1/b1',
            '/app/timing',
        ]) {
            expect(eventLocation(path)).toBeNull()
        }
        expect(eventLocation('/other/event/e1', undefined, '/base')).toBeNull()
        expect(eventLocation('/base/event/e1', undefined, '/base')?.eventId).toBe('e1')
        expect(eventLocation('/event/e1/timing/station-1/anzeige')?.segment).toBe('timing')
    })

    test('der alte Bereich „Einstellungen" ist kein Reiter mehr', () => {
        expect(locateInEvent({segment: null, tab: 'settings'}, admin)).toBeNull()
        expect(resolveEventTab('settings', admin)).toBeNull()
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
        expect(resolveEventTab('invoices', judge)).toBeNull()
        expect(resolveEventTab('schedule', admin)).toBe('schedule')
        expect(resolveEventTab(undefined, admin)).toBeNull()
    })
})

describe('App-Verzeichnis: Ziele', () => {
    test('häufigste Handlung: Renntag, Leitstand, Regie; sonst der erste sichtbare Bereich', () => {
        const byId = (access: EventAppAccess, id: string) =>
            visibleEventApps(access).find(a => a.id === id)!
        expect(appPrimaryArea(byId(admin, 'raceOffice'), admin).id).toBe('raceDay')
        expect(appPrimaryArea(byId(finance, 'raceOffice'), finance).id).toBe('cash')
        expect(appPrimaryArea(byId(admin, 'timing'), admin).id).toBe('leitstand')
        expect(appPrimaryArea(byId(timekeeper, 'timing'), timekeeper).id).toBe('leitstand')
        expect(appPrimaryArea(byId(capturing, 'timing'), capturing).id).toBe('stations')
        expect(appPrimaryArea(byId(admin, 'livestream'), admin).id).toBe('director')
    })

    test('Regattabüro in der Vorbereitung führt zu Planung bzw. Meldungen (R-2)', () => {
        const office = visibleEventApps(admin).find(a => a.id === 'raceOffice')!
        expect(appPrimaryArea(office, admin, 'planning').id).toBe('planning')
        expect(appPrimaryArea(office, admin, 'registration').id).toBe('registrations')
        expect(appPrimaryArea(office, admin, 'raceDay').id).toBe('raceDay')
        // Die Kasse bleibt bei ihrem Bereich, auch in der Vorbereitung.
        const cash = visibleEventApps(finance).find(a => a.id === 'raceOffice')!
        expect(appPrimaryArea(cash, finance, 'planning').id).toBe('cash')
    })

    test('Einstieg einer App bevorzugt einen Bereich im Rahmen', () => {
        // Die Zeitnahme hat keinen mehr (W2): Einstieg ist der Leitstand.
        const timing = visibleEventApps(admin).find(a => a.id === 'timing')!
        expect(appEntryArea(timing, admin).id).toBe('leitstand')
        const helpers = visibleEventApps(admin).find(a => a.id === 'helpers')!
        expect(appEntryArea(helpers, admin).id).toBe('team')
        // Livestream hat nur die Regie (Arbeitsplatz): die Szenen richtet man dort ein.
        const livestream = visibleEventApps(admin).find(a => a.id === 'livestream')!
        expect(appEntryArea(livestream, admin).id).toBe('director')
    })

    test('Einrichten-Zustand der Arbeitsplätze in der Adresse', () => {
        expect(areaLink('e1', {kind: 'workplace', workplace: 'leitstand', setup: true})).toEqual({
            to: '/event/$eventId/timing/leitstand',
            params: {eventId: 'e1'},
            search: {setup: 'course'},
        })
        expect(areaLink('e1', {kind: 'workplace', workplace: 'director', setup: true})).toEqual({
            to: '/event/$eventId/streamPanel',
            params: {eventId: 'e1'},
            search: {setup: 'scene'},
        })
        expect(areaLink('e1', {kind: 'workplace', workplace: 'director'})).toEqual({
            to: '/event/$eventId/streamPanel',
            params: {eventId: 'e1'},
        })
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

    test('der gewählte Anbieter reist zwischen Material-Bereichen und in die Flotte mit', () => {
        const carry = areaCarryFrom({tab: 'requests', provider: 'p1'})
        expect(carry).toEqual({provider: 'p1'})
        expect(
            areaLink('e1', {kind: 'page', page: 'material', materialTab: 'assignment'}, carry),
        ).toEqual({
            to: '/event/$eventId/material',
            params: {eventId: 'e1'},
            search: {tab: 'assignment', provider: 'p1'},
        })
        expect(areaLink('e1', {kind: 'external', external: 'fleet'}, carry)).toEqual({
            to: '/material/fleet',
            search: {provider: 'p1'},
        })
        // Andere Ziele bleiben unberührt; ohne Anbieter reist nichts mit.
        expect(areaLink('e1', {kind: 'tab', tab: 'schedule'}, carry)).toEqual(
            areaLink('e1', {kind: 'tab', tab: 'schedule'}),
        )
        expect(areaCarryFrom({tab: 'requests'})).toEqual({})
        expect(areaCarryFrom(undefined)).toEqual({})
    })

    test('Wechsel der Veranstaltung bleibt im Bereich, sonst Startseite', () => {
        const place = locateInEvent({segment: 'competition', tab: null}, admin)
        expect(switchEventLink('e2', place)).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e2'},
            search: {tab: 'competitions'},
        })
        const timing = locateInEvent({segment: 'timing', tab: null}, admin)
        expect(switchEventLink('e2', {app: timing!.app, area: null})).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e2'},
        })
        expect(switchEventLink('e2', null)).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e2'},
        })
    })

    test('Arbeitsplätze im App-Umschalter: eigene Gruppe, Apps im Rahmen darüber (Spec 5.1)', () => {
        const {apps, workplaces} = appSwitcherEntries(competitionManagement)
        expect(workplaces.map(w => w.workplace)).toEqual(['leitstand', 'speaker', 'director'])
        // Sprecher und Livestream haben nur einen Arbeitsplatz: oben erscheinen sie nicht.
        expect(apps.map(a => a.app.id)).not.toContain('speaker')
        expect(apps.map(a => a.app.id)).not.toContain('livestream')
        // Die Zeitnahme hat keine Seiten im Rahmen mehr (W2): nur unten, als Leitstand.
        expect(apps.map(a => a.app.id)).not.toContain('timing')
        // Kein Eintrag oben führt in einen Arbeitsplatz.
        expect(apps.every(a => workplaceOf(a.entry.target) === null)).toBe(true)

        // Nur Posten (APP_TIMING): die Posten-Seite statt des Leitstands, oben nichts der Zeitnahme.
        const capture = appSwitcherEntries(capturing)
        expect(capture.workplaces.map(w => w.workplace)).toEqual(['stations'])
        expect(capture.apps.map(a => a.app.id)).not.toContain('timing')
        const director = appSwitcherEntries(streamDirector)
        expect(director.workplaces.map(w => w.workplace)).toEqual(['director'])
        expect(director.apps.map(a => a.app.id)).not.toContain('livestream')
    })

    test('workplaceOf: nur Ziele vom Typ Arbeitsplatz', () => {
        expect(workplaceOf({kind: 'workplace', workplace: 'leitstand', setup: true})).toBe(
            'leitstand',
        )
        expect(workplaceOf({kind: 'workplace', workplace: 'speaker'})).toBe('speaker')
        expect(workplaceOf({kind: 'tab', tab: 'schedule'})).toBeNull()
        expect(workplaceOf({kind: 'external', external: 'helperApp'})).toBeNull()
        const speakerArea = EVENT_APPS.flatMap(a => a.areas).find(a => a.id === 'speakerBoard')!
        expect(areaNameKey(speakerArea)).toBe('workplace.names.speaker')
        const stationsArea = EVENT_APPS.flatMap(a => a.areas).find(a => a.id === 'stations')!
        expect(areaNameKey(stationsArea)).toBe('workplace.names.stations')
        const teamArea = EVENT_APPS.flatMap(a => a.areas).find(a => a.id === 'team')!
        expect(areaNameKey(teamArea)).toBe('apps.areas.team')
    })

    test('soleWorkplace: wer nur einen Arbeitsplatz bedient, bleibt im selben Fenster', () => {
        expect(soleWorkplace(streamDirector)).toBe('director')
        expect(soleWorkplace(announcer)).toBe('speaker')
        // Wer nur die Zeitnahme bedient, landet im Leitstand bzw. auf der Posten-Seite (W2).
        expect(soleWorkplace(timekeeper)).toBe('leitstand')
        expect(soleWorkplace(capturing)).toBe('stations')
        expect(soleWorkplace(admin)).toBeNull()
        expect(soleWorkplace(judge)).toBeNull()
    })
})

describe('App-Verzeichnis: Aktivierung je Veranstaltung (ADR-0125)', () => {
    const only = (access: EventAppAccess, activeApps: EventAppKey[]): EventAppAccess => ({
        ...access,
        activeApps,
    })

    test('die wählbaren Apps sind genau die Apps des Verzeichnisses außer Verein', () => {
        expect([...ACTIVATABLE_APPS]).toEqual(EVENT_APPS.map(a => a.id).filter(id => id !== 'club'))
    })

    test('ohne Angabe (Backend vor C1) ist jede App aktiv', () => {
        expect(appIds(admin)).toEqual(appIds(only(admin, [...ACTIVATABLE_APPS])))
        expect(EVENT_APPS.every(a => isAppActive(a, admin))).toBe(true)
    })

    test('eine abgeschaltete App sieht niemand, das Regattabüro bleibt immer', () => {
        const access = only(admin, ['referee'])
        expect(appIds(access)).toEqual(['raceOffice', 'referee'])
        // Auch eine leere Liste lässt das Regattabüro stehen.
        expect(appIds(only(admin, []))).toEqual(['raceOffice'])
    })

    test('die Vereins-App ist nicht abschaltbar', () => {
        expect(appIds(only(clubRep, []))).toEqual(appIds(clubRep))
    })

    test('aktiviert und sichtbar: Aktivierung gibt niemandem eine App, die er nicht sieht', () => {
        expect(appIds(only(timekeeper, [...ACTIVATABLE_APPS]))).toEqual(appIds(timekeeper))
        expect(appIds(only(timekeeper, ['raceOffice']))).not.toContain('timing')
    })

    test('Startseite: wer nur eine abgeschaltete App bedient, wird nicht in sie geleitet', () => {
        expect(startPageRedirect(only(streamDirector, [...ACTIVATABLE_APPS]))?.id).toBe('director')
        expect(startPageRedirect(only(streamDirector, ['raceOffice']))?.id).not.toBe('director')
    })

    test('tiefer Link in eine abgeschaltete App: nicht aktiviert statt Startseite', () => {
        const access = only(admin, ['raceOffice', 'referee'])
        expect(inactiveAppAt({segment: 'material', tab: 'requests'}, access)?.id).toBe('material')
        expect(inactiveAppAt({segment: 'timing', tab: null}, access)?.id).toBe('timing')
        expect(inactiveAppAt({segment: 'streamPanel', tab: null}, access)?.id).toBe('livestream')
        // Aktive Apps und gemeinsame Reiter des Regattabüros bleiben unberührt.
        expect(inactiveAppAt({segment: 'liveDashboard', tab: null}, access)).toBeNull()
        expect(inactiveAppAt({segment: null, tab: 'competitions'}, access)).toBeNull()
        // Ohne Angabe nie.
        expect(inactiveAppAt({segment: 'material', tab: 'requests'}, admin)).toBeNull()
    })

    test('jeder Bereich jeder abschaltbaren App führt abgeschaltet auf „nicht aktiviert“', () => {
        const misses: string[] = []
        for (const app of EVENT_APPS) {
            if (app.id === 'raceOffice' || app.id === 'club') continue
            const without = only(
                admin,
                ACTIVATABLE_APPS.filter(id => id !== app.id),
            )
            for (const area of app.areas) {
                const t = area.target
                const loc =
                    t.kind === 'tab'
                        ? {segment: null, tab: t.tab}
                        : t.kind === 'page'
                          ? {segment: t.page, tab: t.materialTab ?? null}
                          : null
                if (loc === null) continue
                // Gemeinsame Adressen, die eine aktive App trägt, bleiben bei ihr.
                if (locateInEvent(loc, without) !== null) continue
                if (inactiveAppAt(loc, without)?.id !== app.id) misses.push(`${app.id}/${area.id}`)
            }
        }
        expect(misses).toEqual([])
    })

    test('tiefer Link ohne Recht bleibt, was er war (kein Hinweis auf die App)', () => {
        expect(
            inactiveAppAt({segment: 'streamPanel', tab: null}, only(readOnly, ['raceOffice'])),
        ).toBeNull()
    })
})

describe('Zeitnahme ohne Zwischenseite (W2)', () => {
    const only = (access: EventAppAccess, activeApps: EventAppKey[]): EventAppAccess => ({
        ...access,
        activeApps,
    })

    test('kein Bereich der Zeitnahme im Rahmen; ?tab=stations ist kein Reiter mehr', () => {
        expect(resolveEventTab('stations', admin)).toBeNull()
        expect(locateInEvent({segment: null, tab: 'stations'}, admin)).toBeNull()
        for (const access of [admin, competitionManagement, timekeeper, capturing]) {
            const timing = visibleEventApps(access).find(a => a.id === 'timing')!
            expect(timing.visibleAreas.every(ar => workplaceOf(ar.target) !== null)).toBe(true)
        }
        expect(EVENT_APPS.flatMap(a => a.areas).map(a => a.id)).not.toContain('mobileCapture')
    })

    test('Weiterleitung von ?tab=stations: Leitstand › Geräte, Posten-Seite oder Startseite', () => {
        const devices = {
            to: '/event/$eventId/timing/leitstand',
            params: {eventId: 'e1'},
            search: {tab: 'devices'},
        }
        expect(timingStationsLink('e1', admin)).toEqual(devices)
        expect(timingStationsLink('e1', timekeeper)).toEqual(devices)
        expect(timingStationsLink('e1', capturing)).toEqual({
            to: '/event/$eventId/timing/stations',
            params: {eventId: 'e1'},
        })
        const start = {to: '/event/$eventId', params: {eventId: 'e1'}}
        expect(timingStationsLink('e1', finance)).toEqual(start)
        expect(timingStationsLink('e1', readOnly)).toEqual(start)
        // Abgeschaltete Zeitnahme: auch die Leitung landet auf der Startseite.
        expect(timingStationsLink('e1', only(admin, ['raceOffice']))).toEqual(start)
    })

    test('die Posten-Seite ist ein Arbeitsplatz unter der Zeitnahme', () => {
        expect(areaLink('e1', {kind: 'workplace', workplace: 'stations'})).toEqual({
            to: '/event/$eventId/timing/stations',
            params: {eventId: 'e1'},
        })
        expect(WORKPLACE_NAME_KEYS.stations).toBe('workplace.names.stations')
        expect(locateInEvent({segment: 'timing', tab: null}, capturing)?.area?.id).toBe('stations')
        expect(
            inactiveAppAt({segment: 'timing', tab: null}, only(capturing, ['raceOffice']))?.id,
        ).toBe('timing')
        // Startseite: die Karte führt in den Arbeitsplatz der Person.
        const byId = (access: EventAppAccess) =>
            visibleEventApps(access).find(a => a.id === 'timing')!
        expect(appPrimaryArea(byId(admin), admin).id).toBe('leitstand')
        expect(appPrimaryArea(byId(capturing), capturing).id).toBe('stations')
    })

    test('jeder Arbeitsplatz hat seinen Namen in de, en und da', () => {
        const lookup = (tree: unknown, key: string) =>
            key
                .split('.')
                .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree)
        for (const tree of [deTranslations, enTranslations, daTranslations])
            for (const key of Object.values(WORKPLACE_NAME_KEYS))
                expect(typeof lookup(tree, key), key).toBe('string')
    })

    test('„Zeitnahme einrichten ↗“ nur mit UPDATE TIMING, nie für die Posten-Seite', () => {
        const workplacesOf = (access: EventAppAccess) =>
            settingsNav(access)
                .find(g => g.id === 'workplaces')
                ?.entries.map(e => (e.kind === 'workplace' ? e.workplace : e.id))
        expect(workplacesOf(timekeeper)).toEqual(['leitstand'])
        expect(workplacesOf(capturing)).toBeUndefined()
    })
})

describe('roleOfInactiveApp (Team, ADR-0125)', () => {
    const only = (...apps: EventAppKey[]) => ({activeApps: apps})
    test('Job einer abgeschalteten App ist markiert, einer eingeschalteten nicht', () => {
        expect(roleOfInactiveApp({job: 'TIMEKEEPER'}, only('raceOffice'))).toBe(true)
        expect(roleOfInactiveApp({job: 'TIMEKEEPER'}, only('raceOffice', 'timing'))).toBe(false)
        expect(roleOfInactiveApp({job: 'HELPER_CHECK_IN'}, only('raceOffice'))).toBe(true)
        expect(roleOfInactiveApp({job: 'STREAM_DIRECTOR'}, only('livestream'))).toBe(false)
    })

    test('Jobs ohne eigene App, eigene Rollen und unbekannte Auswahl bleiben unmarkiert', () => {
        expect(roleOfInactiveApp({job: 'FINANCE'}, only())).toBe(false)
        expect(roleOfInactiveApp({job: 'ORGANIZER_MANAGEMENT'}, only())).toBe(false)
        expect(roleOfInactiveApp({}, only())).toBe(false)
        expect(roleOfInactiveApp({job: 'TIMEKEEPER'}, {activeApps: undefined})).toBe(false)
    })
})

describe('Einstellungsseite: Navigation je Rolle (Spec 4.2)', () => {
    const only = (access: EventAppAccess, activeApps: EventAppKey[]): EventAppAccess => ({
        ...access,
        activeApps,
    })
    const ids = (groups: SettingsNavGroup[]) =>
        groups.map(g => [g.id, g.entries.map(e => (e.kind === 'section' ? e.id : e.workplace))])
    const nav = (access: EventAppAccess) => ids(settingsNav(access))
    const editableIds = (access: EventAppAccess) =>
        settingsNav(access).flatMap(g =>
            g.entries.flatMap(e => (e.kind === 'section' && e.editable ? [e.id] : [])),
        )
    const staffReader = accessOf([p('READ', 'EVENT'), p('READ', 'STAFF')])
    const eventOwn = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EVENT', 'OWN')])
    // Job Leitung (Wettkampfleitung, Job.kt): alle App-Rechte, Team, kein MATERIAL.
    const leitung = accessOf([
        ...(['READ', 'UPDATE', 'CREATE', 'DELETE'] as const).map(a => p(a, 'EVENT')),
        ...APP_RIGHTS.map(r => p('UPDATE', r)),
        ...(
            [
                'TEMPLATE',
                'REGISTRATION',
                'INVOICE',
                'RESULT',
                'LIVE_DASHBOARD',
                'BOARD',
                'STREAM',
            ] as const
        ).map(r => p('READ', r)),
        p('READ', 'CLUB'),
        p('UPDATE', 'APP_TIMING'),
        p('READ', 'USER'),
        p('READ', 'STAFF'),
        p('UPDATE', 'STAFF'),
        p('READ', 'ROLE'),
    ])

    test('Leitung sieht die Materialvermietung als eigene Gruppe und ändert beide Abschnitte', () => {
        expect(nav(leitung)).toEqual([
            ['event', ['basics', 'publication', 'apps', 'team']],
            ['raceOffice', ['planning', 'registrations', 'raceDay', 'results', 'cash']],
            ['referee', ['checks']],
            ['boards', ['displays']],
            ['material', ['providers', 'offers']],
            ['workplaces', ['leitstand', 'director']],
            ['device', ['device']],
        ])
        expect(editableIds(leitung)).toEqual([
            'basics',
            'publication',
            'apps',
            'team',
            'planning',
            'registrations',
            'raceDay',
            'results',
            'cash',
            'checks',
            'displays',
            'providers',
            'offers',
            'device',
        ])
        // Unter „Bedarf und Angebote“ meldet der Ausrichter Bedarf und schließt die Vergabe: kein
        // „nur lesen“ in der Navigation (ADR-0142, Stufe 4).
        const offers = settingsNav(leitung)
            .flatMap(g => g.entries)
            .find(e => e.kind === 'section' && e.id === 'offers')
        expect(offers).toEqual({kind: 'section', id: 'offers', editable: true})
    })

    test('Leitung bedient Anfragen und Zuteilung, liest die Schäden, die Flotte gehört dem Anbieter', () => {
        const material = visibleEventApps(leitung).find(a => a.id === 'material')
        expect(material?.visibleAreas.map(a => a.id)).toEqual(['requests', 'assignment', 'damages'])
        expect(material && appReadOnly(material, leitung)).toBe(false)
        expect(
            material?.visibleAreas.filter(a => areaReadOnly(a, leitung)).map(a => a.id),
        ).toEqual(['damages'])
        // Der Anbieter bedient dieselben Bereiche und hat zusätzlich die Flotte.
        const own = visibleEventApps(materialProvider).find(a => a.id === 'material')
        expect(own?.visibleAreas.map(a => a.id)).toEqual([
            'requests',
            'assignment',
            'damages',
            'fleet',
        ])
        expect(own && appReadOnly(own, materialProvider)).toBe(false)
    })

    test('Administration sieht zusätzlich die Angebote der Materialvermietung', () => {
        expect(nav(admin).map(([id]) => id)).toEqual([
            'event',
            'raceOffice',
            'referee',
            'boards',
            'material',
            'workplaces',
            'device',
        ])
    })

    test('Kasse: „Kasse“ ändern, „Meldungen“ lesen – sonst nichts', () => {
        expect(nav(finance)).toEqual([['raceOffice', ['registrations', 'cash']]])
        expect(editableIds(finance)).toEqual(['cash'])
        const registrations = settingsNav(finance)[0].entries[0]
        expect(registrations).toMatchObject({
            kind: 'section',
            editable: false,
            readOnlyNoteKey: 'settings.section.readOnlyBy.registration',
        })
    })

    test('Beobachter (nur READ EVENT) und Sprecher sehen keinen Eintrag', () => {
        expect(nav(readOnly)).toEqual([])
        expect(nav(announcer)).toEqual([])
        expect(nav(anonymous)).toEqual([])
    })

    test('Zeitnahme: nur „Zeitnahme einrichten ↗“; Posten-Erfassung ohne UPDATE TIMING nichts', () => {
        expect(nav(timekeeper)).toEqual([['workplaces', ['leitstand']]])
        expect(nav(capturing)).toEqual([])
        expect(nav(streamDirector)).toEqual([['workplaces', ['director']]])
    })

    test('Schiedsrichter: Prüfungen und „Dieses Gerät“', () => {
        expect(nav(judge)).toEqual([
            ['referee', ['checks']],
            ['device', ['device']],
        ])
    })

    test('UPDATE EVENT allein richtet die Veranstaltung ein, ohne Team', () => {
        // Wer die Veranstaltung voll einrichtet, lädt auch Anbieter ein (Gruppe „Materialvermietung“).
        expect(nav(eventOnly)).toEqual([
            ['event', ['basics', 'publication', 'apps']],
            ['material', ['providers', 'offers']],
        ])
        expect(nav(eventOwn)).toEqual([['event', ['basics', 'publication', 'apps']]])
        expect(editableIds(eventOwn)).toEqual(['basics', 'publication', 'apps'])
    })

    test('READ STAFF allein: Team und die Veranstaltung lesend (wie die alte Seite)', () => {
        expect(nav(staffReader)).toEqual([['event', ['basics', 'publication', 'apps', 'team']]])
        expect(editableIds(staffReader)).toEqual([])
        expect(settingsNav(staffReader)[0].entries[0]).toMatchObject({
            readOnlyNoteKey: 'settings.section.readOnlyBy.event',
        })
    })

    test('abgeschaltete Apps fehlen samt Gruppe; Anbieter nur mit aktiver Materialvermietung', () => {
        const access = only(leitung, ['referee'])
        expect(nav(access)).toEqual([
            ['event', ['basics', 'publication', 'apps', 'team']],
            ['raceOffice', ['planning', 'registrations', 'raceDay', 'results', 'cash']],
            ['referee', ['checks']],
            ['device', ['device']],
        ])
        // Schiedsrichter an einer Veranstaltung ohne seine App: auch „Dieses Gerät“ fehlt.
        expect(nav(only(judge, ['timing']))).toEqual([])
    })

    test('Materialanbieter (OWN): seine Einladung und die Angebote', () => {
        // „Anbieter“ sieht er lesend: Dort steht seine Einladung, die er beantwortet (ADR-0142).
        expect(nav(materialProvider)).toEqual([['material', ['providers', 'offers']]])
    })

    test('jede Gruppe und jeder Eintrag ist in de, en und da übersetzt', () => {
        const lookup = (tree: unknown, key: string) =>
            key
                .split('.')
                .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree)
        for (const tree of [deTranslations, enTranslations, daTranslations]) {
            for (const g of settingsNav(admin)) {
                expect(typeof lookup(tree, g.labelKey), g.labelKey).toBe('string')
                for (const e of g.entries) {
                    const key = e.kind === 'section' ? `settings.sections.${e.id}` : e.labelKey
                    expect(typeof lookup(tree, key), key).toBe('string')
                    if (e.kind === 'section' && e.readOnlyNoteKey)
                        expect(typeof lookup(tree, e.readOnlyNoteKey)).toBe('string')
                }
            }
        }
    })
})

describe('Einstellungsseite: Abschnitt auflösen und Zahnrad', () => {
    test('ein sichtbarer Abschnitt bleibt, ein fremder oder unbekannter wird der erste sichtbare', () => {
        expect(resolveSettingsSection('cash', finance)).toBe('cash')
        expect(resolveSettingsSection('planning', finance)).toBe('registrations')
        expect(resolveSettingsSection('quatsch', finance)).toBe('registrations')
        expect(resolveSettingsSection(undefined, finance)).toBe('registrations')
        expect(resolveSettingsSection('basics', readOnly)).toBeNull()
        // Nur Arbeitsplätze: kein Abschnitt.
        expect(resolveSettingsSection('planning', timekeeper)).toBeNull()
    })

    test('Abschnitt einer abgeschalteten App wird der erste sichtbare', () => {
        expect(resolveSettingsSection('checks', {...admin, activeApps: ['timing']})).toBe('basics')
    })

    test('Zahnrad: Abschnitt des Bereichs, in dem man ist, sonst der erste sichtbare', () => {
        const place = (access: EventAppAccess, tab: string) =>
            locateInEvent({segment: null, tab}, access)
        expect(settingsLinkFor('e1', place(finance, 'invoices'), finance)).toEqual({
            to: '/event/$eventId/settings/$section',
            params: {eventId: 'e1', section: 'cash'},
        })
        expect(settingsLinkFor('e1', place(admin, 'schedule'), admin)?.params).toEqual({
            eventId: 'e1',
            section: 'raceDay',
        })
        expect(settingsLinkFor('e1', null, admin)?.params).toEqual({
            eventId: 'e1',
            section: 'basics',
        })
        const dashboard = locateInEvent({segment: 'liveDashboard', tab: null}, judge)
        expect(settingsLinkFor('e1', dashboard, judge)?.params).toEqual({
            eventId: 'e1',
            section: 'checks',
        })
        // Materialvermietung, zwei Abschnitte am selben Bereich: jeder landet in dem, den er ändert.
        const requests = (access: EventAppAccess) =>
            locateInEvent({segment: 'material', tab: 'requests'}, access)
        expect(settingsLinkFor('e1', requests(materialProvider), materialProvider)?.params).toEqual(
            {eventId: 'e1', section: 'offers'},
        )
        expect(settingsLinkFor('e1', requests(admin), admin)?.params).toEqual({
            eventId: 'e1',
            section: 'providers',
        })
        // Zuteilung hat keinen eigenen Abschnitt: der der App, den die Person ändert.
        const assignment = locateInEvent({segment: 'material', tab: 'assignment'}, materialProvider)
        expect(settingsLinkFor('e1', assignment, materialProvider)?.params).toEqual({
            eventId: 'e1',
            section: 'offers',
        })
        // Zeitnahme: nicht mehr in den Arbeitsplatz, sondern auf die Seite (Übersicht).
        const leitstand = locateInEvent({segment: 'timing', tab: null}, timekeeper)
        expect(settingsLinkFor('e1', leitstand, timekeeper)).toEqual({
            to: '/event/$eventId/settings',
            params: {eventId: 'e1'},
        })
    })

    test('kein Eintrag ⇒ kein Zahnrad', () => {
        expect(settingsLinkFor('e1', null, readOnly)).toBeNull()
        expect(settingsLinkFor('e1', null, announcer)).toBeNull()
    })
})
