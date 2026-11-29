import {describe, expect, test} from 'vitest'
import deTranslations from './de/translations.json'
import enTranslations from './en/translations.json'
import daTranslations from './da/translations.json'
import {
    SETTINGS_CATALOG,
    SETTINGS_WORKPLACE_CATALOG,
} from '@components/event/settings/settingsCatalog.ts'

/**
 * Die Texte der Einstellungen (Spec 4.7): Ein Satz sagt, was für die Menschen an der Regatta
 * geschieht – höchstens 90 Zeichen, kein „Server“, auf Deutsch gesiezt oder unpersönlich.
 * Längeres steht in „Mehr dazu“ (`more`), nicht im Satz.
 */

type Tree = {[key: string]: string | Tree}

const flatten = (tree: Tree, prefix: string): [string, string][] =>
    Object.entries(tree).flatMap(([k, v]) =>
        typeof v === 'string' ? [[`${prefix}.${k}`, v]] : flatten(v, `${prefix}.${k}`),
    )

const lookup = (tree: Tree, key: string): string | undefined => {
    let node: string | Tree | undefined = tree
    for (const part of key.split('.')) {
        if (node === undefined || typeof node === 'string') return undefined
        node = node[part]
    }
    return typeof node === 'string' ? node : undefined
}

const LANGS = [
    ['de', deTranslations as unknown as Tree],
    ['en', enTranslations as unknown as Tree],
    ['da', daTranslations as unknown as Tree],
] as const

const de = deTranslations as unknown as Tree
/** Die Einstellungen der Veranstaltung und die des Ausrichters (`organizer.settings.*`). */
const settingsOf = (tree: Tree) => [
    ...flatten(tree.settings as Tree, 'settings'),
    ...flatten((tree.organizer as Tree).settings as Tree, 'organizer.settings'),
]

const catalogKeys = [...SETTINGS_CATALOG, ...SETTINGS_WORKPLACE_CATALOG].flatMap(e => [
    e.labelKey,
    e.effectKey,
])

/** Ein langes eingesetztes Datum („dd.MM.yyyy, HH:mm“) für die abgeleiteten Sätze. */
const LONG_DATE = '28.11.2026, 17:00'

/** Die Sätze einer Einstellung (Deutsch): was unter der Bezeichnung bzw. dem Abschnitt steht. */
const germanSentences = (): [string, string][] => {
    const keys = new Set<string>([
        ...SETTINGS_CATALOG.map(e => e.effectKey),
        ...SETTINGS_WORKPLACE_CATALOG.map(e => e.effectKey),
        ...settingsOf(de)
            .map(([k]) => k)
            .filter(k => k.endsWith('.effect') || k.includes('.registrationPeriod.summary.')),
        'settings.device.hint',
    ])
    return [...keys].map(k => [
        k,
        (lookup(de, k) ?? '').replace(/\{\{\s*(from|to|lateTo)\s*\}\}/g, LONG_DATE),
    ])
}

const DU = /(?<!\p{L})(du|dich|dir|dein\p{L}*|euch|euer|eure\p{L}*)(?!\p{L})/iu
const DU_IMPERATIVE =
    /(?:^|[.!?:;]\s+|–\s+)(Wähle|Gib|Trage|Klicke|Lege|Schalte|Nutze|Öffne|Prüfe|Setze|Füge|Achte|Beachte|Stelle|Gehe|Sieh|Lies|Nimm|Ändere|Speichere|Wechsle|Tippe|Ziehe|Lade|Teile|Suche|Schau)(?!\p{L})/u

describe('Texte der Einstellungen', () => {
    test.each(LANGS)('kein „Server“ in den Texten der Einstellungen (%s)', (_lang, tree) => {
        const offenders = [
            ...settingsOf(tree),
            ...catalogKeys.map(k => [k, lookup(tree, k) ?? ''] as [string, string]),
        ].filter(([, v]) => /server/i.test(v))
        expect(offenders).toEqual([])
    })

    test('kein deutscher Satz einer Einstellung ist länger als 90 Zeichen', () => {
        const tooLong = germanSentences()
            .filter(([, v]) => v.length > 90)
            .map(([k, v]) => `${k} (${v.length})`)
        expect(tooLong).toEqual([])
    })

    test('kein Duzen in den deutschen Texten', () => {
        const texts = [
            ...settingsOf(de),
            ...catalogKeys.map(k => [k, lookup(de, k) ?? ''] as [string, string]),
            // Team, App-Verzeichnis und Verbindung Person–Konto siezen ebenso (Durchsicht 29.11.).
            ...flatten(de.team as Tree, 'team'),
            ...flatten(de.apps as Tree, 'apps'),
            ...flatten(de.personLink as Tree, 'personLink'),
        ]
        const offenders = texts.filter(([, v]) => DU.test(v) || DU_IMPERATIVE.test(v))
        expect(offenders).toEqual([])
    })

    test('die Duz-Regel erkennt, was sie erkennen soll', () => {
        expect(DU_IMPERATIVE.test('Wähle links einen Abschnitt.')).toBe(true)
        expect(DU_IMPERATIVE.test('Erst speichern. Trage dann ein.')).toBe(true)
        expect(DU.test('Hier legst du fest, was dein Verein meldet.')).toBe(true)
        expect(DU_IMPERATIVE.test('Wählen Sie einen Abschnitt.')).toBe(false)
        expect(DU.test('Die Durchführung holt Ergebnisse nach.')).toBe(false)
    })
})

/**
 * Orte, die es seit der Einstellungsseite (ADR-0131) nicht mehr gibt: die Seite „Veranstaltung
 * einrichten“ und das Zahnrad je App. Ein Hinweis, der dorthin schickt, schickt ins Leere.
 */
const REMOVED_PLACES: Record<(typeof LANGS)[number][0], RegExp> = {
    de: /Veranstaltung einrichten|Zahnrad des Regattabüros|⚙ des Regattabüros/,
    en: /Set up event|⚙ of the race office|race office settings \(⚙\)/i,
    da: /Opsæt arrangement|Indret arrangement|regattakontorets ⚙|kapsejladskontorets indstillinger \(⚙\)/i,
}

describe('keine Wege zu entfernten Orten', () => {
    test.each(LANGS)(
        'kein Text nennt „Veranstaltung einrichten“ oder das ⚙ einer App (%s)',
        (lang, tree) => {
            const offenders = flatten(tree, '').filter(([, v]) => REMOVED_PLACES[lang].test(v))
            expect(offenders.map(([k]) => k)).toEqual([])
        },
    )
})
