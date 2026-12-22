import {describe, expect, test} from 'vitest'
import {Action, Privilege, Resource, Scope} from '@api/types.gen.ts'
import deTranslations from '@i18n/de/translations.json'
import enTranslations from '@i18n/en/translations.json'
import daTranslations from '@i18n/da/translations.json'
import type {EventAppAccess} from './eventApps.ts'
import {
    fromOf,
    legacySettingsRedirect,
    resolveSettingsList,
    SETTINGS_LISTS,
    settingsListSummary,
    splitFrom,
} from './eventSettingsPageLogic.ts'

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

const leitung = accessOf([
    p('READ', 'EVENT'),
    p('UPDATE', 'EVENT'),
    p('UPDATE', 'COMPETITION'),
    p('READ', 'REGISTRATION'),
    p('UPDATE', 'REGISTRATION'),
    p('UPDATE', 'EXECUTION'),
    p('UPDATE', 'RESULT'),
    p('READ', 'INVOICE'),
    p('UPDATE', 'INVOICE'),
    p('READ', 'LIVE_DASHBOARD'),
    p('UPDATE', 'LIVE_DASHBOARD'),
    p('UPDATE', 'TIMING'),
    p('READ', 'STREAM'),
    p('UPDATE', 'STREAM'),
])
const finance = accessOf([
    p('READ', 'EVENT'),
    p('READ', 'INVOICE'),
    p('UPDATE', 'INVOICE'),
    p('READ', 'REGISTRATION'),
])
const capturing = accessOf([p('READ', 'EVENT'), p('UPDATE', 'APP_TIMING')])

const section = (s: string) => ({
    to: '/event/$eventId/settings/$section',
    params: {eventId: 'e1', section: s},
})
const list = (s: string, l: string) => ({
    to: '/event/$eventId/settings/$section/$list',
    params: {eventId: 'e1', section: s, list: l},
})
const overview = {to: '/event/$eventId/settings', params: {eventId: 'e1'}}

describe('Listen-Unterseiten', () => {
    test('jede Liste gehört zu genau einem Abschnitt', () => {
        expect(SETTINGS_LISTS).toEqual({
            days: 'planning',
            ratingCategories: 'planning',
            requirements: 'registrations',
            exportBundle: 'results',
            documents: 'publication',
            team: 'team',
            providers: 'providers',
        })
    })

    test('eine Liste gilt nur in ihrem Abschnitt; unbekannte Kennungen fallen weg', () => {
        expect(resolveSettingsList('planning', 'days')).toBe('days')
        expect(resolveSettingsList('cash', 'days')).toBeNull()
        expect(resolveSettingsList('planning', 'quatsch')).toBeNull()
        expect(resolveSettingsList('planning', undefined)).toBeNull()
    })
})

describe('alte Adressen ?settings=…', () => {
    test('App mit Abschnitt führt in den Abschnitt', () => {
        expect(legacySettingsRedirect('e1', {settings: 'raceOffice.cash'}, finance)).toEqual(
            section('cash'),
        )
        expect(legacySettingsRedirect('e1', {settings: 'material.offers'}, leitung)).toEqual(
            section('offers'),
        )
    })

    test('App ohne Abschnitt führt in ihren ersten Abschnitt, den die Person sieht', () => {
        expect(legacySettingsRedirect('e1', {settings: 'raceOffice'}, leitung)).toEqual(
            section('planning'),
        )
        expect(legacySettingsRedirect('e1', {settings: 'raceOffice'}, finance)).toEqual(
            section('registrations'),
        )
        // Sieht sie keinen: die Übersicht entscheidet (erster sichtbarer oder Startseite).
        expect(legacySettingsRedirect('e1', {settings: 'boards'}, finance)).toEqual(overview)
    })

    test('&pane=device führt nach „Dieses Gerät“', () => {
        expect(
            legacySettingsRedirect('e1', {settings: 'referee', pane: 'device'}, leitung),
        ).toEqual(section('device'))
        expect(
            legacySettingsRedirect('e1', {settings: 'raceOffice.cash', pane: 'device'}, leitung),
        ).toEqual(section('device'))
    })

    test('Zeitnahme und Livestream wie heute in den Arbeitsplatz – nur mit dem Recht des Zahnrads', () => {
        expect(legacySettingsRedirect('e1', {settings: 'timing'}, leitung)).toEqual({
            to: '/event/$eventId/timing/leitstand',
            params: {eventId: 'e1'},
            search: {setup: 'course'},
        })
        expect(legacySettingsRedirect('e1', {settings: 'livestream'}, leitung)).toEqual({
            to: '/event/$eventId/streamPanel',
            params: {eventId: 'e1'},
            search: {setup: 'scene'},
        })
        expect(legacySettingsRedirect('e1', {settings: 'timing'}, capturing)).toEqual(overview)
    })

    test('unbekannte App: Übersicht; ohne Parameter: keine Weiterleitung', () => {
        expect(legacySettingsRedirect('e1', {settings: 'quatsch'}, leitung)).toEqual(overview)
        expect(legacySettingsRedirect('e1', {}, leitung)).toBeNull()
        expect(legacySettingsRedirect('e1', {tab: 'schedule'}, leitung)).toBeNull()
    })
})

describe('alte Adressen ?tab=settings#…', () => {
    const old = (hash?: string) => legacySettingsRedirect('e1', {tab: 'settings', hash}, leitung)
    test('Anker führen an die Liste bzw. den Abschnitt', () => {
        expect(old('#rating-categories')).toEqual(list('planning', 'ratingCategories'))
        expect(old('#event-settings-requirements')).toEqual(list('registrations', 'requirements'))
        expect(old('#documents')).toEqual(list('publication', 'documents'))
        expect(old('#material')).toEqual(section('providers'))
        expect(old('#execution')).toEqual(section('raceDay'))
    })

    test('Zeitnahme: Leitstand › Einrichten › Grundlagen (wie heute)', () => {
        expect(old('#event-settings-timing')).toEqual({
            to: '/event/$eventId/timing/leitstand',
            params: {eventId: 'e1'},
            search: {setup: 'basics'},
        })
    })

    test('ohne oder mit unbekanntem Anker: Renntag', () => {
        expect(old(undefined)).toEqual(section('raceDay'))
        expect(old('#quatsch')).toEqual(section('raceDay'))
    })
})

describe('Zustand einer Liste in Worten', () => {
    test('vor dem Laden', () => {
        expect(settingsListSummary('days', {}).key).toBe('settings.list.summary.loading')
    })

    test('Tage: keiner, einer, Spanne über die sortierten Daten', () => {
        expect(settingsListSummary('days', {count: 0, dates: []})).toEqual({
            key: 'settings.list.summary.days.none',
            params: {},
        })
        expect(settingsListSummary('days', {count: 1, dates: ['2026-08-14']})).toEqual({
            key: 'settings.list.summary.days.one',
            params: {date: '2026-08-14'},
        })
        expect(
            settingsListSummary('days', {
                count: 3,
                dates: ['2026-08-16', '2026-08-14', '2026-08-15'],
            }),
        ).toEqual({
            key: 'settings.list.summary.days.many',
            params: {count: 3, from: '2026-08-14', to: '2026-08-16'},
        })
    })

    test('Bedingungen zählen die aktiven mit', () => {
        expect(settingsListSummary('requirements', {count: 5, active: 2})).toEqual({
            key: 'settings.list.summary.requirements.count',
            params: {count: 5, active: 2},
        })
    })

    test('übrige Listen: keine bzw. Anzahl', () => {
        for (const l of [
            'ratingCategories',
            'requirements',
            'exportBundle',
            'documents',
            'team',
            'providers',
        ] as const) {
            expect(settingsListSummary(l, {count: 0}).key).toBe(`settings.list.summary.${l}.none`)
        }
        expect(settingsListSummary('team', {count: 4})).toEqual({
            key: 'settings.list.summary.team.count',
            params: {count: 4},
        })
    })

    test('Anbieter: wer dabei ist, wessen Antwort fehlt, oder dass alle abgelehnt haben', () => {
        expect(settingsListSummary('providers', {count: 3, active: 2, waiting: 0})).toEqual({
            key: 'settings.list.summary.providers.count',
            params: {count: 2},
        })
        expect(settingsListSummary('providers', {count: 3, active: 1, waiting: 2})).toEqual({
            key: 'settings.list.summary.providers.waiting',
            params: {count: 2, active: 1},
        })
        expect(settingsListSummary('providers', {count: 1, active: 0, waiting: 0})).toEqual({
            key: 'settings.list.summary.providers.declined',
            params: {},
        })
    })

    test('jeder Schlüssel steht in de, en und da (mit Mehrzahl)', () => {
        const lookup = (tree: unknown, key: string) =>
            key
                .split('.')
                .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree)
        const keys = [
            settingsListSummary('days', {}).key,
            settingsListSummary('days', {count: 0, dates: []}).key,
            settingsListSummary('days', {count: 1, dates: ['2026-08-14']}).key,
        ]
        const counted: string[] = []
        for (const l of Object.keys(SETTINGS_LISTS) as (keyof typeof SETTINGS_LISTS)[]) {
            if (l === 'days') continue
            keys.push(settingsListSummary(l, {count: 0}).key)
            counted.push(settingsListSummary(l, {count: 2, active: 1}).key)
        }
        for (const tree of [deTranslations, enTranslations, daTranslations]) {
            for (const key of keys) expect(typeof lookup(tree, key), key).toBe('string')
            for (const key of [...counted, 'settings.list.summary.days.many'])
                for (const suffix of ['_one', '_other'])
                    expect(typeof lookup(tree, key + suffix), key + suffix).toBe('string')
        }
    })
})

describe('Rückweg ?from=', () => {
    test('der Pfad ohne Basis wird gemerkt', () => {
        expect(fromOf('/event/e1?tab=invoices', '/')).toBe('/event/e1?tab=invoices')
        expect(fromOf('/r2r/event/e1?tab=invoices', '/r2r')).toBe('/event/e1?tab=invoices')
        expect(fromOf('/r2r', '/r2r/')).toBe('/')
    })

    test('nur eigene Pfade werden zum Rückweg', () => {
        expect(splitFrom('/event/e1?tab=invoices#x')).toEqual({
            pathname: '/event/e1',
            search: '?tab=invoices',
            hash: 'x',
        })
        expect(splitFrom('/event/e1')).toEqual({pathname: '/event/e1', search: '', hash: ''})
        expect(splitFrom('//evil.example/x')).toBeNull()
        expect(splitFrom('https://evil.example/')).toBeNull()
        expect(splitFrom('/\\evil.example')).toBeNull()
        expect(splitFrom('')).toBeNull()
        expect(splitFrom(42)).toBeNull()
    })
})
