import {describe, expect, it} from 'vitest'
import deT from '../../i18n/de/translations.json'
import enT from '../../i18n/en/translations.json'
import daT from '../../i18n/da/translations.json'
import de from './content/de.ts'
import en from './content/en.ts'
import da from './content/da.ts'
import type {HelpContent} from './content/types.ts'
import {
    ALL_SLUGS,
    CHECKLIST_IDS,
    CONCEPT_IDS,
    entryOf,
    FAQ_IDS,
    FAQ_SEE,
    GUIDE_GROUPS,
    GUIDE_IDS,
    GUIDES,
    INCIDENT_IDS,
    ROLE_IDS,
    ROLES,
    slugOf,
    targetsOf,
} from './catalog.ts'
import {contextSlug} from './context.ts'
import {eventIdOfPath, resolveTarget, targetLabelKey} from './links.ts'
import {heldRoles, orderedRoles, RoleFacts} from './roles.ts'
import {anchorOf, buildIndex, labelKeysIn, normalize, searchHelp} from './search.ts'

type Tree = {[key: string]: string | Tree}
const lookup = (tree: Tree, key: string): string | undefined => {
    let node: string | Tree | undefined = tree
    for (const part of key.split('.')) {
        if (typeof node !== 'object') return undefined
        node = node[part]
    }
    return typeof node === 'string' ? node : undefined
}

const languages: [string, HelpContent, Tree][] = [
    ['de', de, deT as Tree],
    ['en', en, enT as Tree],
    ['da', da, daT as Tree],
]

/** Jeder Text eines Inhalts, flach – für Prüfungen über alles. */
const stringsOf = (value: unknown, out: string[] = []): string[] => {
    if (typeof value === 'string') out.push(value)
    else if (Array.isArray(value)) value.forEach(v => stringsOf(v, out))
    else if (value && typeof value === 'object')
        Object.values(value).forEach(v => stringsOf(v, out))
    return out
}

/** Die Gestalt eines Inhalts ohne seine Texte: Schlüssel und Längen. */
const shapeOf = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(shapeOf)
    if (value && typeof value === 'object')
        return Object.fromEntries(
            Object.entries(value)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, v]) => [k, shapeOf(v)]),
        )
    return typeof value
}

const index = (content: HelpContent, tree: Tree) =>
    buildIndex(content, key => lookup(tree, key) ?? key)

describe('Inhalte je Sprache', () => {
    it.each(languages)('%s: jeder Eintrag des Katalogs hat seinen Text', (_, content) => {
        expect(Object.keys(content.guides).sort()).toEqual([...GUIDE_IDS].sort())
        expect(Object.keys(content.roles).sort()).toEqual([...ROLE_IDS].sort())
        expect(Object.keys(content.incidents).sort()).toEqual([...INCIDENT_IDS].sort())
        expect(Object.keys(content.checklists).sort()).toEqual([...CHECKLIST_IDS].sort())
        expect(Object.keys(content.concepts).sort()).toEqual([...CONCEPT_IDS].sort())
        expect(Object.keys(content.faq).sort()).toEqual([...FAQ_IDS].sort())
        expect(Object.keys(content.groups).sort()).toEqual([...GUIDE_GROUPS].sort())
        for (const id of GUIDE_IDS) {
            expect(content.guides[id].steps.length, id).toBeGreaterThanOrEqual(2)
            expect(content.guides[id].steps.length, id).toBeLessThanOrEqual(8)
        }
        for (const id of ROLE_IDS) expect(content.roles[id].pitfalls.length, id).toBeGreaterThan(0)
        for (const id of INCIDENT_IDS)
            expect(content.incidents[id].now.length, id).toBeGreaterThan(1)
        for (const id of GUIDE_IDS) expect(content.guides[id].summary.trim(), id).not.toBe('')
    })

    it.each(languages.slice(1))('%s hat dieselbe Gestalt wie de', (_, content) => {
        const without = ({glossary, synonyms, ...rest}: HelpContent) => {
            // Glossar und Synonyme sind je Sprache eigenes Suchvokabular; nur ihre Größe ist gleich.
            expect(glossary.length).toBe(de.glossary.length)
            expect(synonyms.length).toBeGreaterThan(10)
            return rest
        }
        const strip = (c: HelpContent) => {
            const rest = without(c)
            // Stichwörter dürfen je Sprache fehlen oder dazukommen.
            return JSON.parse(
                JSON.stringify(rest, (key, value) => (key === 'keywords' ? undefined : value)),
            )
        }
        expect(shapeOf(strip(content))).toEqual(shapeOf(strip(de)))
    })

    it.each(languages)(
        '%s: jede Bezeichnung der Oberfläche gibt es in allen Sprachen',
        (_, content) => {
            const keys = new Set(stringsOf(content).flatMap(labelKeysIn))
            expect(keys.size).toBeGreaterThan(50)
            const missing = [...keys].flatMap(key =>
                languages
                    .filter(([, , tree]) => lookup(tree, key) === undefined)
                    .map(([l]) => `${l}: ${key}`),
            )
            expect(missing).toEqual([])
        },
    )

    it.each(languages)('%s: dieselben Bezeichnungen an derselben Stelle wie de', (_, content) => {
        for (const id of GUIDE_IDS)
            expect(
                content.guides[id].steps.map(step => labelKeysIn(step).sort()),
                id,
            ).toEqual(de.guides[id].steps.map(step => labelKeysIn(step).sort()))
    })

    it.each(languages)(
        '%s: Glossar ist sortiert und hat eindeutige Sprungmarken',
        (language, content) => {
            const terms = content.glossary.map(entry => entry.term)
            expect(terms).toEqual([...terms].sort(new Intl.Collator(language).compare))
            const anchors = terms.map(anchorOf)
            expect(new Set(anchors).size).toBe(anchors.length)
        },
    )

    it('duzt im Deutschen nicht und nennt weder Server noch Feldnamen', () => {
        const all = stringsOf(de).join('\n')
        expect(all).not.toMatch(/\b(du|dein|deine|dir|dich)\b/i)
        expect(all).not.toMatch(/Server/)
        expect(all).not.toMatch(/[a-z]+_[a-z]+/)
    })
})

describe('Katalog', () => {
    it('jede Adresse der Hilfe führt zu ihrem Eintrag und zurück', () => {
        for (const slug of ALL_SLUGS) {
            const entry = entryOf(slug)
            expect(entry, slug).not.toBeNull()
            expect(slugOf(entry!)).toBe(slug)
        }
        expect(new Set(ALL_SLUGS).size).toBe(ALL_SLUGS.length)
        expect(entryOf('gibt-es-nicht')).toBeNull()
    })

    it('frühere Adressen führen weiter, „levels“ bleibt das Thema der drei Ebenen', () => {
        expect(entryOf('start')).toEqual({kind: 'guide', id: 'first-steps'})
        expect(entryOf('day')).toEqual({kind: 'guide', id: 'race-day'})
        expect(entryOf('glossary')).toEqual({kind: 'page', id: 'glossary'})
        expect(entryOf('trouble')).toEqual({kind: 'page', id: 'trouble'})
        expect(entryOf('levels')).toEqual({kind: 'concept', id: 'levels'})
    })

    it('jede Rolle hat drei bis sieben Aufgaben, jede Anleitung gehört zu einer Rolle oder Gruppe', () => {
        for (const id of ROLE_IDS) {
            expect(ROLES[id].guides.length, id).toBeGreaterThanOrEqual(3)
            expect(ROLES[id].guides.length, id).toBeLessThanOrEqual(7)
        }
        for (const id of GUIDE_IDS) expect(GUIDE_GROUPS).toContain(GUIDES[id].group)
        for (const id of FAQ_IDS) expect(entryOf(FAQ_SEE[id]), id).not.toBeNull()
    })
})

describe('Dorthin', () => {
    const inEvent = {loggedIn: true, eventId: 'e1', userId: 'u1', clubId: 'c1'}

    it('jedes Ziel hat in einer Veranstaltung einen Link und eine Bezeichnung in allen Sprachen', () => {
        for (const id of GUIDE_IDS)
            for (const target of targetsOf(id)) {
                const resolved = resolveTarget(target, inEvent)
                if (
                    target.kind === 'route' &&
                    (target.to === '/login' || target.to === '/registration')
                ) {
                    expect(resolved).toBeNull()
                    continue
                }
                expect(resolved?.state, id).toBe('link')
                for (const [language, , tree] of languages)
                    expect(lookup(tree, targetLabelKey(target)), `${language} ${id}`).toBeDefined()
            }
    })

    it('ohne Veranstaltung nennt es den fehlenden Schritt, ohne Anmeldung nur öffentliche Wege', () => {
        const outside = {loggedIn: true, eventId: null, userId: 'u1'}
        expect(resolveTarget({kind: 'area', area: 'raceDay'}, outside)?.state).toBe('needsEvent')
        expect(resolveTarget({kind: 'route', to: '/organizer'}, outside)?.state).toBe('link')
        expect(resolveTarget({kind: 'ownClub'}, outside)).toBeNull()
        const anonymous = {loggedIn: false, eventId: null}
        expect(resolveTarget({kind: 'area', area: 'raceDay'}, anonymous)?.state).toBe('needsLogin')
        expect(resolveTarget({kind: 'route', to: '/organizer'}, anonymous)?.state).toBe(
            'needsLogin',
        )
        expect(resolveTarget({kind: 'route', to: '/results'}, anonymous)?.state).toBe('link')
    })

    it('Arbeitsplätze öffnen im eigenen Fenster', () => {
        const leitstand = resolveTarget({kind: 'leitstand', view: 'setup'}, inEvent)
        expect(leitstand).toMatchObject({state: 'link', newWindow: true})
        const settings = resolveTarget({kind: 'settings', section: 'team'}, inEvent)
        expect(settings).toMatchObject({state: 'link', newWindow: false})
    })

    it('liest die Veranstaltung aus der Adresse', () => {
        expect(eventIdOfPath('/event/abc/settings/team')).toBe('abc')
        expect(eventIdOfPath('/event')).toBeNull()
        expect(eventIdOfPath('/help/levels')).toBeNull()
    })
})

describe('Thema zur Seite', () => {
    const office = {loggedIn: true, clubView: false}
    const club = {loggedIn: true, clubView: true}
    it.each([
        ['/', {}, office, 'first-steps'],
        ['/event', {}, office, 'create-event'],
        ['/event/e', {tab: 'schedule'}, office, 'race-day'],
        ['/event/e', {tab: 'invoices'}, office, 'invoices'],
        ['/event/e/settings/team', {}, office, 'team-roles'],
        ['/event/e/settings/apps', {}, office, 'apps'],
        ['/event/e/competition/c', {tab: 'setup'}, office, 'rounds'],
        ['/event/e/liveDashboard', {}, office, 'referee-dashboard'],
        ['/event/e/timing/leitstand', {setup: 'course'}, office, 'timing-setup'],
        ['/event/e/timing/leitstand', {tab: 'devices'}, office, 'devices'],
        ['/event/e/timing/leitstand', {}, office, 'timing-control'],
        ['/event/e/streamPanel', {}, office, 'livestream'],
        ['/event/e/material', {}, office, 'material-provider'],
        ['/material', {}, office, 'material-answer'],
        ['/material/fleet', {}, office, 'material-provider'],
        ['/event/e/settings/providers', {}, office, 'material-event'],
        ['/organizer', {}, office, 'organizer-setup'],
        ['/organizer/members', {}, office, 'team-roles'],
        ['/platform/organizers', {}, office, 'platform'],
        ['/structure', {}, office, 'levels'],
        ['/club/c', {}, club, 'club-people'],
        ['/event/e/register', {}, club, 'club-entry'],
        ['/app/scanner', {}, office, 'helper-app'],
        ['/speaker/e', {}, office, 'speaker'],
        ['/unbekannt', {}, office, 'first-steps'],
    ] as const)('%s %o → %s', (path, search, facts, slug) => {
        expect(contextSlug(path, search, facts)).toBe(slug)
    })

    it('ohne Anmeldung trifft die Startseite die Zuschauer, die Ergebnisse das Verfolgen', () => {
        const anonymous = {loggedIn: false, clubView: false}
        expect(contextSlug('/', {}, anonymous)).toBe('role-spectator')
        expect(contextSlug('/results', {}, anonymous)).toBe('follow')
        expect(contextSlug('/login', {}, anonymous)).toBe('account')
        expect(contextSlug('/registration', {}, anonymous)).toBe('club-account')
    })

    it('liefert für jede Adresse ein Thema, das es gibt', () => {
        const paths = [
            '/',
            '/event/e',
            '/event/e/x/y',
            '/a/b/c',
            '/user',
            '/user/u',
            '/material/fleet',
        ]
        for (const path of paths)
            for (const tab of [undefined, 'registrations', 'results', 'unbekannt'])
                expect(ALL_SLUGS).toContain(contextSlug(path, {tab}, office))
    })
})

describe('Ich bin …', () => {
    const facts = (over: Partial<RoleFacts>): RoleFacts => ({
        loggedIn: true,
        scope: () => undefined,
        platformWide: () => false,
        ...over,
    })

    it('ohne Anmeldung stehen die Rollen ohne Konto vorn', () => {
        const {own, others} = orderedRoles(facts({loggedIn: false}))
        expect(own).toEqual(['spectator', 'athlete'])
        expect(others).toHaveLength(ROLE_IDS.length - 2)
    })

    it('ein Vereinskonto sieht den Verein vorn', () => {
        expect(orderedRoles(facts({clubId: 'c'})).own).toEqual(['club'])
    })

    it('die Zeitnahme sieht nur die Zeitnahme', () => {
        const timing = facts({
            scope: (_action, resource) =>
                resource === 'TIMING' || resource === 'APP_TIMING' ? 'GLOBAL' : undefined,
        })
        expect(heldRoles(timing)).toEqual(['timing'])
    })

    it('wer alles darf, sieht die umfassenden Rollen statt aller dreizehn', () => {
        const all = facts({scope: () => 'GLOBAL', platformWide: () => true})
        expect(heldRoles(all)).toEqual(['operator', 'organizerLead', 'management'])
        const {own, others} = orderedRoles(all)
        expect([...own, ...others].sort()).toEqual([...ROLE_IDS].sort())
    })
})

describe('Suche', () => {
    const deIndex = index(de, deT as Tree)
    const top = (query: string, n = 5) =>
        searchHelp(deIndex, query, de.synonyms)
            .slice(0, n)
            .map(doc => doc.hash ?? doc.slug)

    it('findet den Leitfaden für die Jahresübernahme im Schnellsprung', () => {
        expect(top('Jahresübernahme', 4)).toContain('reuse-event')
    })
    it('findet „Veranstalter“ beim Ausrichter und bei den drei Ebenen', () => {
        const found = top('Veranstalter', 8)
        expect(found).toContain('levels')
        expect(found).toContain(anchorOf('Ausrichter'))
    })

    it('findet „Ausrichter“ ebenso', () => {
        expect(top('Ausrichter', 8)).toContain('levels')
    })

    it('führt von „Bahn“ zur Startnummer', () => {
        const found = top('Bahn', 6)
        expect(found).toContain('numbers')
        expect(found).toContain(anchorOf('Startnummer'))
    })

    it('findet „Startnummer“ zuerst beim Thema der zwei Nummern', () => {
        expect(top('Startnummer', 3)).toContain('numbers')
    })

    it('findet „Passwort“ beim Konto und in den häufigen Fragen', () => {
        const found = top('Passwort', 6)
        expect(found).toContain('account')
        expect(found).toContain('forgot-password')
    })

    it('verzeiht Tippfehler und fehlende Umlaute', () => {
        expect(top('Starnummer', 6)).toContain('numbers')
        expect(top('Zeitnhame einrichten', 6)).toContain('timing-setup')
        expect(top('klarung', 8)).toContain('clarification')
        expect(normalize('Übungsregatta Maß')).toBe('ubungsregatta mass')
    })

    it('verlangt bei mehreren Wörtern jedes, und findet nichts zu Unsinn', () => {
        expect(top('netz weg')).toContain('network')
        expect(searchHelp(deIndex, 'xyzzyqq', de.synonyms)).toEqual([])
        expect(searchHelp(deIndex, '  ', de.synonyms)).toEqual([])
    })

    it('alte Begriffe führen zum heutigen: Übungsregatta, Renngemeinschaft, aktivieren', () => {
        expect(top('Übungsregatta', 6)).toContain('test-event')
        expect(top('Renngemeinschaft', 4)).toContain(anchorOf('Vereinskette'))
        expect(top('aktivieren', 8)).toContain(anchorOf('Aufrufen'))
    })

    it.each(languages)(
        '%s: jede Anleitung ist über ihren Titel der erste Treffer',
        (_, content, tree) => {
            const idx = index(content, tree)
            for (const id of GUIDE_IDS) {
                const first = searchHelp(idx, content.guides[id].title, content.synonyms)[0]
                expect(first?.slug, id).toBe(id)
            }
        },
    )

    it.each([
        ['en', en, enT as Tree, ['organiser', 'lane', 'password']],
        ['da', da, daT as Tree, ['arrangør', 'bane', 'adgangskode']],
    ] as const)('%s: die Kernbegriffe finden etwas', (_, content, tree, words) => {
        const idx = index(content, tree)
        for (const word of words)
            expect(searchHelp(idx, word, content.synonyms).length, word).toBeGreaterThan(0)
    })
})
