import {describe, expect, test} from 'vitest'
import deTranslations from '@i18n/de/translations.json'
import enTranslations from '@i18n/en/translations.json'
import daTranslations from '@i18n/da/translations.json'
import {areaLink} from '../../../pages/event/eventApps.ts'
import type {SettingsNavGroup, SettingsSectionId} from '../../../pages/event/eventApps.ts'
import {
    SETTINGS_CATALOG,
    SETTINGS_WORKPLACE_CATALOG,
    settingsCatalogEntry,
} from './settingsCatalog.ts'
import {
    foldSearchText,
    searchSettings,
    settingsCatalogFor,
    settingsHitLink,
    settingsHitPlaceKeys,
    settingsWorkplacesOf,
} from './settingsSearchLogic.ts'

type Tree = {[key: string]: string | Tree}

const lookup = (tree: Tree, key: string): string | undefined => {
    let node: string | Tree | undefined = tree
    for (const part of key.split('.')) {
        if (node === undefined || typeof node === 'string') return undefined
        node = node[part]
    }
    return typeof node === 'string' ? node : undefined
}

const de = (key: string) => lookup(deTranslations as Tree, key) ?? key

const ALL_SECTIONS: readonly SettingsSectionId[] = [
    'basics',
    'publication',
    'apps',
    'providers',
    'team',
    'planning',
    'registrations',
    'raceDay',
    'results',
    'cash',
    'checks',
    'displays',
    'offers',
    'device',
]

/** Ein Wörterbuch nur für die Rangfolge: drei Einträge, die je in einem anderen Feld treffen. */
const fakeT = (key: string): string =>
    ({
        'l.a': 'Rennen',
        'e.a': 'Etwas anderes.',
        'l.b': 'Etwas',
        'e.b': 'Gilt für jedes Rennen.',
        'l.c': 'Noch etwas',
        'e.c': 'Ganz anders.',
    })[key] ?? key

describe('foldSearchText', () => {
    test('Groß/Klein, Umlaute und ihre Ersatzschreibung sind gleich', () => {
        expect(foldSearchText('Gebühren')).toBe(foldSearchText('gebuehren'))
        expect(foldSearchText('Gebühren')).toBe(foldSearchText('GEBUHREN'))
        expect(foldSearchText('Öffentlich')).toBe(foldSearchText('oeffentlich'))
        expect(foldSearchText('Größe')).toBe(foldSearchText('groesse'))
        expect(foldSearchText('Größe')).toBe(foldSearchText('grosse'))
    })
})

describe('searchSettings', () => {
    test('leere Eingabe ergibt keine Treffer', () => {
        expect(searchSettings('', ALL_SECTIONS, de)).toEqual([])
        expect(searchSettings('   ', ALL_SECTIONS, de)).toEqual([])
    })

    test('findet über die Bezeichnung', () => {
        const hits = searchSettings('meldezeitraum', ALL_SECTIONS, de)
        expect(hits[0]).toMatchObject({id: 'registrations.registrationPeriod', match: 'label'})
    })

    test('findet über ein Stichwort, das nicht in der Bezeichnung steht', () => {
        expect(searchSettings('Deadline', ALL_SECTIONS, de).map(h => h.id)).toContain(
            'registrations.registrationPeriod',
        )
        expect(searchSettings('iban', ALL_SECTIONS, de)[0]?.id).toBe('cash.bankAccount')
    })

    test('Umlaute und Ersatzschreibung finden dasselbe', () => {
        const umlaut = searchSettings('Veröffentlicht', ALL_SECTIONS, de).map(h => h.id)
        const ersatz = searchSettings('veroeffentlicht', ALL_SECTIONS, de).map(h => h.id)
        expect(umlaut).toContain('publication.published')
        expect(ersatz).toEqual(umlaut)
        expect(searchSettings('PRAFIX', ALL_SECTIONS, de)[0]?.id).toBe('cash.invoicePrefix')
    })

    test('Bezeichnung vor Satz vor Stichwort', () => {
        const catalog = [
            {id: 'c', section: 'cash', labelKey: 'l.c', effectKey: 'e.c', keywords: ['Rennen']},
            {id: 'b', section: 'cash', labelKey: 'l.b', effectKey: 'e.b'},
            {id: 'a', section: 'cash', labelKey: 'l.a', effectKey: 'e.a'},
        ] as const
        const hits = searchSettings('rennen', ['cash'], fakeT, [], catalog, [])
        expect(hits.map(h => [h.id, h.match])).toEqual([
            ['a', 'label'],
            ['b', 'effect'],
            ['c', 'keyword'],
        ])
    })

    test('ein Treffer am Wortanfang schlägt einen mitten im Wort', () => {
        const ids = searchSettings('takt', ALL_SECTIONS, de).map(h => h.id)
        expect(ids.indexOf('raceDay.autoRefresh')).toBeLessThan(ids.indexOf('cash.contact'))
        expect(ids).toContain('cash.contact')
    })

    test('nur Abschnitte, die die Person sieht', () => {
        expect(searchSettings('iban', ['cash'], de).map(h => h.id)).toContain('cash.bankAccount')
        expect(searchSettings('iban', ['planning', 'registrations'], de)).toEqual([])
        expect(searchSettings('Meldeschluss', ['cash'], de)).toEqual([])
    })

    test('Arbeitsplätze nur, wenn die Person sie einrichten darf', () => {
        expect(searchSettings('Posten', ALL_SECTIONS, de).map(h => h.id)).not.toContain(
            'workplace.leitstand',
        )
        const hits = searchSettings('Posten', ALL_SECTIONS, de, ['leitstand'])
        const hit = hits.find(h => h.id === 'workplace.leitstand')
        expect(hit?.target).toEqual({kind: 'workplace', workplace: 'leitstand'})
    })

    test('ein Treffer nennt Abschnitt und Ziel', () => {
        const [hit] = searchSettings('Rechnungspräfix', ['cash'], de)
        expect(hit).toMatchObject({
            id: 'cash.invoicePrefix',
            label: 'Rechnungspräfix',
            target: {kind: 'section', section: 'cash'},
        })
    })
})

describe('SETTINGS_CATALOG', () => {
    const entries = [...SETTINGS_CATALOG, ...SETTINGS_WORKPLACE_CATALOG]

    test('jede Kennung genau einmal', () => {
        const ids = entries.map(e => e.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    test('jeder Eintrag gehört zu einem bekannten Abschnitt', () => {
        for (const e of SETTINGS_CATALOG) expect(ALL_SECTIONS).toContain(e.section)
    })

    test('jeder Abschnitt hat mindestens einen Eintrag', () => {
        for (const s of ALL_SECTIONS) expect(SETTINGS_CATALOG.some(e => e.section === s)).toBe(true)
    })

    test.each([
        ['de', deTranslations],
        ['en', enTranslations],
        ['da', daTranslations],
    ])('jeder Eintrag hat Bezeichnung und Satz auf %s', (_lang, translations) => {
        for (const e of entries) {
            expect(lookup(translations as Tree, e.labelKey), e.labelKey).toBeTruthy()
            expect(lookup(translations as Tree, e.effectKey), e.effectKey).toBeTruthy()
        }
    })

    test('settingsCatalogEntry findet den Eintrag', () => {
        expect(settingsCatalogEntry('cash.bankAccount').section).toBe('cash')
    })
})

describe('Ort und Ziel eines Treffers', () => {
    const groups: SettingsNavGroup[] = [
        {
            id: 'raceOffice',
            labelKey: 'apps.ids.raceOffice.name',
            entries: [{kind: 'section', id: 'cash', editable: true}],
        },
        {
            id: 'workplaces',
            labelKey: 'settings.nav.groups.workplaces',
            entries: [
                {kind: 'workplace', workplace: 'leitstand', labelKey: 'x'},
                {kind: 'workplace', workplace: 'director', labelKey: 'y'},
            ],
        },
    ]

    test('die Arbeitsplätze der Navigation', () => {
        expect(settingsWorkplacesOf(groups)).toEqual(['leitstand', 'director'])
        expect(settingsWorkplacesOf(groups.slice(0, 1))).toEqual([])
    })

    test('Ort: Gruppe und Abschnitt', () => {
        const [cash] = searchSettings('IBAN', ['cash'], de)
        expect(settingsHitPlaceKeys(cash!, groups)).toEqual([
            'apps.ids.raceOffice.name',
            'settings.sections.cash',
        ])
        const [workplace] = searchSettings('Wirecast', [], de, ['director'])
        expect(settingsHitPlaceKeys(workplace!, groups)).toEqual(['settings.nav.groups.workplaces'])
    })

    test('Ziel: Abschnitt mit Sprungziel und Rückweg, Arbeitsplatz im Zustand „Einrichten“', () => {
        const [cash] = searchSettings('IBAN', ['cash'], de)
        expect(settingsHitLink('e1', cash!, {from: '/event/e1', focus: 'alt'})).toEqual({
            to: '/event/$eventId/settings/$section',
            params: {eventId: 'e1', section: 'cash'},
            search: {from: '/event/e1', provider: undefined, focus: 'cash.bankAccount'},
        })
        const [workplace] = searchSettings('Wirecast', [], de, ['director'])
        expect(settingsHitLink('e1', workplace!, {})).toEqual(
            areaLink('e1', {kind: 'workplace', workplace: 'director', setup: true}),
        )
    })
})

describe('settingsCatalogFor – „Dieses Gerät“ je App', () => {
    const deviceIds = (apps: Parameters<typeof settingsCatalogFor>[0]) =>
        settingsCatalogFor(apps)
            .filter(e => e.section === 'device')
            .map(e => e.id)

    test('wer nur das Dashboard bedient, findet die Zeitplan-Schalter nicht', () => {
        expect(deviceIds(['referee'])).toEqual(['device.refereeDashboard'])
        const hits = searchSettings('Fenster', ['device'], de, [], settingsCatalogFor(['referee']))
        expect(hits.map(h => h.id)).not.toContain('device.newWindow')
    })

    test('wer den Renntag bedient, findet nur die Zeitplan-Schalter', () => {
        expect(deviceIds(['raceOffice'])).toEqual(['device.shortLabels', 'device.newWindow'])
    })

    test('beide Apps: alles; andere Abschnitte bleiben unberührt', () => {
        expect(deviceIds(['raceOffice', 'referee'])).toHaveLength(3)
        expect(settingsCatalogFor([]).filter(e => e.section !== 'device')).toEqual(
            SETTINGS_CATALOG.filter(e => e.section !== 'device'),
        )
    })
})
