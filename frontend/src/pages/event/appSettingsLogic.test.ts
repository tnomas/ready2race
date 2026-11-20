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
    legacySettingsTarget,
    parseSettingsParam,
    settingsParam,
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
const finance = accessOf([p('READ', 'EVENT'), p('READ', 'INVOICE'), p('CREATE', 'INVOICE')])
const judge = accessOf([p('READ', 'EVENT'), p('READ', 'LIVE_DASHBOARD')])
const timekeeper = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING')])
const announcer = accessOf([p('READ', 'EVENT'), p('READ', 'BOARD'), p('UPDATE', 'BOARD')])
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

    test('Meldestelle sieht nur „Meldungen", ohne Bedienelemente', () => {
        expect(sectionIds('raceOffice', registrationOffice)).toEqual(['registrations'])
        expect(editable('raceOffice', registrationOffice)).toEqual([])
        expect(deviceSettingsVisible(app('raceOffice'), registrationOffice)).toBe(false)
    })

    test('Kasse sieht nur „Kasse", lesend', () => {
        expect(sectionIds('raceOffice', finance)).toEqual(['cash'])
        expect(editable('raceOffice', finance)).toEqual([])
        expect(appSettingsVisible(app('raceOffice'), finance)).toBe(true)
    })

    test('Schiedsrichter: Zahnrad mit „Dieses Gerät", Prüfungsschweregrad nur lesend', () => {
        expect(sectionIds('referee', judge)).toEqual(['checks'])
        expect(editable('referee', judge)).toEqual([])
        expect(deviceSettingsVisible(app('referee'), judge)).toBe(true)
        expect(appSettingsVisible(app('referee'), judge)).toBe(true)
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
        expect(appSettingsVisible(app('timing'), timekeeper)).toBe(false)
        expect(appSettingsVisible(app('timing'), admin)).toBe(true)
        expect(sectionIds('timing', admin)).toEqual([])
        // Ab B3b trägt der Job Zeitnahme U TIMING: dann richtet er seine App selbst ein.
        const timingLead = accessOf([
            p('READ', 'EVENT'),
            p('UPDATE', 'APP_TIMING'),
            p('UPDATE', 'TIMING'),
        ])
        expect(appSettingsVisible(app('timing'), timingLead)).toBe(true)
        // U EVENT allein öffnet die Einrichtung nicht mehr (der Server verlangt U TIMING).
        const eventOnly = accessOf([p('READ', 'EVENT'), p('UPDATE', 'EVENT')])
        expect(appSettingsVisible(app('timing'), eventOnly)).toBe(false)
    })

    test('Anzeigen: Sprecher sieht „Pausen auf Anzeigen" lesend', () => {
        expect(sectionIds('boards', announcer)).toEqual(['displays'])
        expect(editable('boards', announcer)).toEqual([])
    })

    test('Materialvermietung: Anbieter sieht Angebote, Einladen nur mit UPDATE EVENT', () => {
        expect(sectionIds('material', provider)).toEqual(['offers'])
        expect(editable('material', provider)).toEqual(['offers'])
        expect(sectionIds('material', admin)).toEqual(['offers', 'providers'])
        expect(editable('material', admin)).toEqual(['offers', 'providers'])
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
        expect(legacySettingsTarget('#material')).toEqual({
            kind: 'sheet',
            settings: 'material.providers',
        })
    })

    test('Dokumente führen auf „Veranstaltung einrichten"', () => {
        expect(legacySettingsTarget('#documents')).toEqual({kind: 'setup'})
    })

    test('ohne Anker: Regattabüro über dem Renntag', () => {
        expect(legacySettingsTarget(undefined)).toMatchObject({settings: 'raceOffice.raceDay'})
        expect(legacySettingsTarget('#quatsch')).toMatchObject({tab: 'schedule'})
    })

    test('jedes Ziel ist eine gültige Adresse der Fläche', () => {
        for (const hash of ['rating-categories', 'execution', 'requirements', 'material']) {
            const target = legacySettingsTarget(hash)
            expect(target.kind === 'sheet' && parseSettingsParam(target.settings)).toBeTruthy()
        }
    })
})
