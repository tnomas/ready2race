import {describe, expect, test} from 'vitest'
import {Action, Privilege, Resource, Scope} from '@api/types.gen.ts'
import {
    appSettingsVisible,
    deviceSettingsVisible,
    EVENT_APPS,
    EventAppAccess,
    EventAppId,
    settingsSectionEditable,
    visibleEventApps,
    visibleSettingsSections,
} from './eventApps.ts'
import {
    landingCarry,
    legacySettingsTarget,
    parseSettingsParam,
    settingsParam,
    settingsWaitsForLanding,
    settingsWorkplaceTarget,
} from './appSettingsLogic.ts'

const p = (action: Action, resource: Resource, scope: Scope = 'GLOBAL'): Privilege => ({
    action,
    resource,
    scope,
})
const level: Record<Scope, number> = {OWN: 0, GLOBAL: 1}
const accessOf = (granted: Privilege[]): EventAppAccess => ({
    loggedIn: true,
    checkPrivilege: q =>
        granted.some(
            g =>
                g.action === q.action &&
                g.resource === q.resource &&
                level[g.scope] >= level[q.scope],
        ),
    getPrivilegeScope: (action, resource) =>
        granted.find(g => g.action === action && g.resource === resource)?.scope,
})

// Wie die Admin-Rolle seit B3a: U EVENT und alle Rechte je App (ADR-0117).
const ALL: Resource[] = [
    'EVENT',
    'REGISTRATION',
    'INVOICE',
    'RESULT',
    'LIVE_DASHBOARD',
    'BOARD',
    'STREAM',
    'TIMING',
    'COMPETITION',
    'EXECUTION',
    'TASK',
]
const admin = accessOf([
    ...ALL.flatMap(r => [p('READ', r), p('UPDATE', r), p('CREATE', r)]),
    p('READ', 'MATERIAL'),
    p('UPDATE', 'MATERIAL'),
    p('READ', 'USER'),
])
const registrationOffice = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'REGISTRATION'),
    p('UPDATE', 'REGISTRATION'),
])
// Die Jobs wie in backend/…/role/entity/Job.kt (Stand B3b, 20.11.2026).
const finance = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'REGISTRATION'),
    p('READ', 'INVOICE'),
    p('CREATE', 'INVOICE'),
    p('UPDATE', 'INVOICE'),
])
const judge = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'LIVE_DASHBOARD'),
    p('UPDATE', 'LIVE_DASHBOARD'),
])
const judgeReading = accessOf([p('READ', 'EVENT'), p('READ', 'LIVE_DASHBOARD')])
const timekeeper = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING'), p('UPDATE', 'TIMING')])
const announcer = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('READ', 'RESULT')])
const displays = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('UPDATE', 'BOARD')])
const executionOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EXECUTION')])
const eventOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EVENT')])
const provider = accessOf([p('READ', 'MATERIAL', 'OWN'), p('UPDATE', 'MATERIAL', 'OWN')])
const readOnly = accessOf([p('READ', 'EVENT')])

const app = (id: EventAppId) => EVENT_APPS.find(a => a.id === id)!
const sectionIds = (id: EventAppId, access: EventAppAccess) =>
    visibleSettingsSections(app(id), access).map(s => s.id)
const editable = (id: EventAppId, access: EventAppAccess) =>
    visibleSettingsSections(app(id), access)
        .filter(s => settingsSectionEditable(s, access))
        .map(s => s.id)

describe('Abschnitte der Einstellungen je Rolle', () => {
    test('Admin sieht und ändert alle Abschnitte des Regattabüros, dazu „Dieses Gerät"', () => {
        expect(sectionIds('raceOffice', admin)).toEqual([
            'planning',
            'registrations',
            'raceDay',
            'results',
            'cash',
        ])
        expect(editable('raceOffice', admin)).toHaveLength(5)
        expect(deviceSettingsVisible(app('raceOffice'), admin)).toBe(true)
    })

    test('Meldestelle richtet „Meldungen" selbst ein (UPDATE REGISTRATION)', () => {
        expect(sectionIds('raceOffice', registrationOffice)).toEqual(['registrations'])
        expect(editable('raceOffice', registrationOffice)).toEqual(['registrations'])
        expect(deviceSettingsVisible(app('raceOffice'), registrationOffice)).toBe(false)
    })

    test('Kasse richtet „Kasse" ein und liest „Meldungen"', () => {
        expect(sectionIds('raceOffice', finance)).toEqual(['registrations', 'cash'])
        expect(editable('raceOffice', finance)).toEqual(['cash'])
        expect(appSettingsVisible(app('raceOffice'), finance)).toBe(true)
    })

    test('Renntag allein (UPDATE EXECUTION): Abschnitt Renntag und „Dieses Gerät"', () => {
        expect(sectionIds('raceOffice', executionOnly)).toEqual(['raceDay'])
        expect(editable('raceOffice', executionOnly)).toEqual(['raceDay'])
        expect(deviceSettingsVisible(app('raceOffice'), executionOnly)).toBe(true)
    })

    test('UPDATE EVENT allein richtet die Veranstaltung ein, aber keine App', () => {
        expect(appSettingsVisible(app('raceOffice'), eventOnly)).toBe(false)
        expect(appSettingsVisible(app('boards'), eventOnly)).toBe(false)
        expect(appSettingsVisible(app('referee'), eventOnly)).toBe(false)
    })

    test('Schiedsrichter richtet den Prüfungsschweregrad ein (UPDATE LIVE_DASHBOARD)', () => {
        expect(sectionIds('referee', judge)).toEqual(['checks'])
        expect(editable('referee', judge)).toEqual(['checks'])
        expect(deviceSettingsVisible(app('referee'), judge)).toBe(true)
        expect(sectionIds('referee', judgeReading)).toEqual(['checks'])
        expect(editable('referee', judgeReading)).toEqual([])
    })

    test('Lesesicht des Regattabüros hat kein Zahnrad', () => {
        const raceOffice = visibleEventApps(judge).find(a => a.id === 'raceOffice')!
        expect(appSettingsVisible(raceOffice, judge)).toBe(false)
        expect(appSettingsVisible(app('raceOffice'), readOnly)).toBe(false)
    })

    test('Zeitnahme richtet man im Leitstand ein (Recht der App: UPDATE TIMING)', () => {
        expect(app('timing').settings).toEqual(
            expect.objectContaining({
                kind: 'target',
                target: {kind: 'workplace', workplace: 'leitstand', setup: true},
            }),
        )
        // Seit B3b trägt der Job Zeitnahme U TIMING: er richtet seine App selbst ein.
        expect(appSettingsVisible(app('timing'), timekeeper)).toBe(true)
        expect(appSettingsVisible(app('timing'), admin)).toBe(true)
        expect(sectionIds('timing', admin)).toEqual([])
        const capturing = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING')])
        expect(appSettingsVisible(app('timing'), capturing)).toBe(false)
        // U EVENT allein öffnet die Einrichtung nicht (der Server verlangt U TIMING).
        expect(appSettingsVisible(app('timing'), eventOnly)).toBe(false)
    })

    test('Anzeigen richtet „Pausen auf Anzeigen" ein; der Sprecher hat dort kein Zahnrad', () => {
        expect(sectionIds('boards', displays)).toEqual(['displays'])
        expect(editable('boards', displays)).toEqual(['displays'])
        expect(sectionIds('boards', announcer)).toEqual([])
        expect(appSettingsVisible(app('boards'), announcer)).toBe(false)
    })

    test('jeder Abschnitt nennt, wer ihn ändert', () => {
        for (const a of EVENT_APPS) {
            if (a.settings?.kind !== 'sheet') continue
            for (const s of a.settings.sections) expect(s.readOnlyNoteKey, s.id).toBeTruthy()
        }
    })

    test('Materialvermietung: Anbieter sieht Angebote, Einladen nur mit UPDATE EVENT', () => {
        expect(sectionIds('material', provider)).toEqual(['offers'])
        expect(editable('material', provider)).toEqual(['offers'])
        // Anbieter einladen steht auf „Veranstaltung einrichten" (Befund R-45).
        expect(sectionIds('material', admin)).toEqual(['offers'])
        expect(editable('material', admin)).toEqual(['offers'])
    })

    test('Livestream richtet man in der Regie ein; Lesende sehen kein Zahnrad', () => {
        expect(app('livestream').settings).toEqual(
            expect.objectContaining({
                kind: 'target',
                target: {kind: 'workplace', workplace: 'director', setup: true},
            }),
        )
        expect(appSettingsVisible(app('livestream'), admin)).toBe(true)
        const director = accessOf([p('READ', 'EVENT'), p('READ', 'STREAM'), p('UPDATE', 'STREAM')])
        expect(appSettingsVisible(app('livestream'), director)).toBe(true)
        expect(appSettingsVisible(app('livestream'), readOnly)).toBe(false)
        expect(appSettingsVisible(app('livestream'), accessOf([p('UPDATE', 'EVENT')]))).toBe(false)
    })

    test('?settings= einer App mit Arbeitsplatz führt dorthin, sonst in die Seitenfläche', () => {
        expect(settingsWorkplaceTarget({app: 'timing'})).toEqual({
            kind: 'workplace',
            workplace: 'leitstand',
            setup: true,
        })
        expect(settingsWorkplaceTarget({app: 'livestream'})?.kind).toBe('workplace')
        expect(settingsWorkplaceTarget({app: 'raceOffice', section: 'raceDay'})).toBeNull()
    })

    test('Sprecher und Helfer haben kein Zahnrad im Rahmen', () => {
        expect(app('speaker').settings).toBeUndefined()
        expect(app('helpers').settings).toBeUndefined()
    })
})

describe('Adresse der Seitenfläche', () => {
    test('liest App, Abschnitt und Reiter', () => {
        expect(parseSettingsParam('raceOffice.raceDay')).toEqual({
            app: 'raceOffice',
            section: 'raceDay',
        })
        expect(parseSettingsParam('referee', 'device')).toEqual({app: 'referee', pane: 'device'})
        expect(parseSettingsParam('raceOffice.unbekannt')).toEqual({app: 'raceOffice'})
        expect(parseSettingsParam('nix')).toBeNull()
        expect(parseSettingsParam(undefined)).toBeNull()
    })

    test('schreibt sie zurück', () => {
        expect(settingsParam({app: 'raceOffice', section: 'cash'})).toBe('raceOffice.cash')
        expect(settingsParam({app: 'referee'})).toBe('referee')
    })
})

describe('alte Adressen ?tab=settings#…', () => {
    test('führen auf das zuständige Zahnrad über dem passenden Arbeitsbild', () => {
        expect(legacySettingsTarget('#execution')).toEqual({
            kind: 'sheet',
            tab: 'schedule',
            settings: 'raceOffice.raceDay',
        })
        expect(legacySettingsTarget('rating-categories')).toEqual({
            kind: 'sheet',
            tab: 'competitions',
            settings: 'raceOffice.planning',
        })
        expect(legacySettingsTarget('#event-settings-timing')).toEqual({kind: 'timingSetup'})
        expect(legacySettingsTarget('#requirements')).toMatchObject({
            settings: 'raceOffice.registrations',
        })
        expect(legacySettingsTarget('#material')).toEqual({kind: 'setup'})
    })

    test('Dokumente führen auf „Veranstaltung einrichten"', () => {
        expect(legacySettingsTarget('#documents')).toEqual({kind: 'setup'})
    })

    test('ohne Anker: Regattabüro über dem Renntag', () => {
        expect(legacySettingsTarget(undefined)).toMatchObject({settings: 'raceOffice.raceDay'})
        expect(legacySettingsTarget('#quatsch')).toMatchObject({tab: 'schedule'})
    })

    test('jedes Ziel ist eine gültige Adresse der Fläche', () => {
        for (const hash of ['rating-categories', 'execution', 'requirements']) {
            const target = legacySettingsTarget(hash)
            expect(target.kind === 'sheet' && parseSettingsParam(target.settings)).toBeTruthy()
        }
    })
})

describe('settingsWaitsForLanding', () => {
    const base = {onStartPage: true, workplaceSetup: false, appsKnown: true, redirects: false}

    test('Startseite ohne Weiterleitung: die Fläche öffnet sofort', () => {
        expect(settingsWaitsForLanding(base)).toBe(false)
    })

    test('Startseite mit Weiterleitung: erst landen, dann öffnen', () => {
        expect(settingsWaitsForLanding({...base, redirects: true})).toBe(true)
    })

    test('Apps der Veranstaltung noch unbekannt: warten, ob weitergeleitet wird', () => {
        expect(settingsWaitsForLanding({...base, appsKnown: false})).toBe(true)
    })

    test('in einem Bereich oder beim Sprung ins Einrichten wird nicht gewartet', () => {
        expect(settingsWaitsForLanding({...base, onStartPage: false, redirects: true})).toBe(false)
        expect(settingsWaitsForLanding({...base, workplaceSetup: true, appsKnown: false})).toBe(
            false,
        )
    })
})

describe('landingCarry', () => {
    test('nimmt ?settings= und ?pane= in die Weiterleitung mit', () => {
        expect(landingCarry({settings: 'raceOffice.cash', pane: 'device'})).toEqual({
            settings: 'raceOffice.cash',
            pane: 'device',
        })
    })

    test('ohne Parameter nimmt sie nichts mit', () => {
        expect(landingCarry({})).toEqual({})
    })
})
