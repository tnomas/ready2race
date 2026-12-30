import {describe, expect, it} from 'vitest'
import {
    buildQuickJumpOptions,
    isEditableTarget,
    isQuickJumpShortcut,
    normalizeQuickJumpText,
    quickJumpContext,
    quickJumpGroup,
    quickJumpMatchRank,
    quickJumpSettingOptions,
    QUICK_JUMP_GROUP_LIMIT,
    quickJumpTarget,
    quickJumpWorkplace,
    QuickJumpKeyInput,
    rankQuickJumpCompetitions,
    rankQuickJumpEvents,
    rankQuickJumpSections,
    shouldSearchQuickJumpEvents,
} from './quickJump.ts'

const key = (overrides: Partial<QuickJumpKeyInput> = {}): QuickJumpKeyInput => ({
    key: '/',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    defaultPrevented: false,
    ...overrides,
})

const element = (tagName: string, role: string | null = null, isContentEditable = false) => ({
    tagName,
    isContentEditable,
    getAttribute: (name: string) => (name === 'role' ? role : null),
})

const competition = (id: string, identifier: string, name: string, shortName?: string) => ({
    id,
    event: 'e1',
    properties: {identifier, name, shortName},
})

describe('normalizeQuickJumpText', () => {
    it('ignoriert Groß-/Kleinschreibung, Akzente und doppelten Leerraum', () => {
        expect(normalizeQuickJumpText('  Über   Wasser ')).toBe('uber wasser')
        expect(normalizeQuickJumpText('Ærø')).toBe('ærø')
    })
})

describe('quickJumpMatchRank', () => {
    it('findet ausgeschriebene Umlaute in beiden Richtungen und bevorzugt den Originaltreffer', () => {
        expect(quickJumpMatchRank('Ueber', ['Über'])).toBe(0.5)
        expect(quickJumpMatchRank('Über', ['Ueber'])).toBe(0.5)
        expect(quickJumpMatchRank('Ueber', ['Ueber'])).toBe(0)
        expect(quickJumpMatchRank('strasse', ['Straße'])).toBe(0.5)
        expect(quickJumpMatchRank('aeroe', ['Ærø'])).toBe(0.5)
        expect(quickJumpMatchRank('12 muenchen', ['12', 'München'])).toBe(4.5)
        expect(quickJumpMatchRank('blau', ['Blaue Boote'])).toBe(1)
    })

    it('reiht genau vor Anfang vor Wortanfang vor enthalten', () => {
        expect(quickJumpMatchRank('jm4x', ['JM4x'])).toBe(0)
        expect(quickJumpMatchRank('jm', ['JM4x'])).toBe(1)
        expect(quickJumpMatchRank('vier', ['Junioren Vierer'])).toBe(2)
        expect(quickJumpMatchRank('m4', ['JM4x'])).toBe(3)
    })

    it('findet mehrere Suchwörter über Felder hinweg', () => {
        expect(quickJumpMatchRank('12 vierer', ['12', 'Junioren Vierer'])).toBe(4)
    })

    it('liefert null ohne Treffer und 0 für leeren Suchbegriff', () => {
        expect(quickJumpMatchRank('xyz', ['JM4x'])).toBeNull()
        expect(quickJumpMatchRank('  ', ['JM4x'])).toBe(0)
        expect(quickJumpMatchRank('a', [undefined, null, ''])).toBeNull()
    })
})

describe('rankQuickJumpSections', () => {
    const tab = (key: 'competitions' | 'schedule' | 'invoices') => ({
        kind: 'tab' as const,
        tab: key,
    })
    const sections = [
        {key: 'planning', label: 'Regattabüro › Planung', target: tab('competitions')},
        {key: 'raceDay', label: 'Regattabüro › Renntag', target: tab('schedule')},
        {key: 'cash', label: 'Regattabüro › Kasse', target: tab('invoices')},
    ]

    it('zeigt ohne Suchbegriff alle Bereiche in Verzeichnis-Reihenfolge', () => {
        expect(rankQuickJumpSections('', 'e1', sections).map(s => s.section)).toEqual([
            'planning',
            'raceDay',
            'cash',
        ])
    })

    it('führt bei einer Aufgabe direkt in den sichtbaren Bereich und behält eindeutige Treffer', () => {
        const cash = {...sections[2], task: 'Offene Rechnungen prüfen'}
        const [result] = rankQuickJumpSections('Rechnungen', 'e1', [cash])
        expect(result.target).toEqual(tab('invoices'))
        expect(result.label).toContain('Offene Rechnungen')
        expect(rankQuickJumpSections('Kasse', 'e1', [cash])[0].label).toBe(cash.label)
        expect(rankQuickJumpSections('Rechnungen', 'e1', sections.slice(0, 2))).toEqual([])
    })

    it('filtert und reiht nach Treffergüte', () => {
        const result = rankQuickJumpSections('renn', 'e1', sections)
        expect(result).toEqual([
            {
                kind: 'section',
                id: 'section:raceDay',
                eventId: 'e1',
                section: 'raceDay',
                label: 'Regattabüro › Renntag',
                target: tab('schedule'),
            },
        ])
        expect(rankQuickJumpSections('regatta', 'e1', sections)).toHaveLength(3)
    })
})

describe('rankQuickJumpCompetitions', () => {
    const list = [
        competition('c10', '10', 'Junioren Vierer', 'JM4x'),
        competition('c2', '2', 'Männer Einer', 'M1x'),
        competition('c1', '1', 'Frauen Einer', 'W1x'),
        competition('c12', '12', 'Mixed Vierer'),
    ]

    it.each(['#10', '# 10', 'Teams# 10', 'Runden # 10'])('findet die Nummer mit %s', query => {
        const hits = rankQuickJumpCompetitions(query, 'e1', list, 'Teams', 'Runden')
        expect(hits.map(hit => hit.competitionId)).toEqual(['c10'])
        if (query.startsWith('Runden')) {
            expect(quickJumpTarget(hits[0], null).search).toEqual({tab: 'setup'})
            expect(rankQuickJumpCompetitions(query, 'e1', list, 'Teams')).toEqual([])
        }
    })
    it('verwirft alte Listen beim Veranstaltungswechsel auch für direkte Rundenbefehle', () => {
        expect(rankQuickJumpCompetitions('10', 'e2', list)).toEqual([])
        expect(rankQuickJumpCompetitions('Runden #10', 'e2', list, undefined, 'Runden')).toEqual([])
        const [hit] = rankQuickJumpCompetitions('Runden #10', 'e1', list, undefined, 'Runden')
        expect(hit.competitionId).toBe('c10')
        expect(quickJumpTarget(hit, null).search).toEqual({tab: 'setup'})
    })
    it('springt nur bei aktivem Rundenbefehl aus der Durchführung direkt in die Planung', () => {
        expect(
            rankQuickJumpCompetitions('Runden#10', 'e1', list, 'Teams', 'Runden')[0].roundsLabel,
        ).toBe('Runden')
        expect(rankQuickJumpCompetitions('Runden#10', 'e1', list, 'Teams')).toEqual([])
        expect(rankQuickJumpCompetitions('Runden 10', 'e1', list, 'Teams')).toEqual([])
        const [hit] = rankQuickJumpCompetitions('RUNDEN   JM4x', 'e1', list, 'Teams', 'Runden')
        expect(hit.competitionId).toBe('c10')
        expect(quickJumpTarget(hit, {eventId: 'e1', competitionTab: 'execution'}).search).toEqual({
            tab: 'setup',
        })
        const [ordinary] = rankQuickJumpCompetitions(
            'Runden',
            'e1',
            [competition('race', '3', 'Drei Runden')],
            undefined,
            'Runden',
        )
        expect(ordinary.roundsLabel).toBeUndefined()
    })

    it('öffnet die Besetzung nur mit freigeschaltetem Suchbefehl und passendem Rennen', () => {
        expect(rankQuickJumpCompetitions('Teams 10', 'e1', list)).toEqual([])
        const [hit] = rankQuickJumpCompetitions('TEAMS 10', 'e1', list, 'Teams')
        expect(hit.competitionId).toBe('c10')
        expect(quickJumpTarget(hit, {eventId: 'e1', competitionTab: 'execution'}).search).toEqual({
            tab: 'teams',
        })
        expect(rankQuickJumpCompetitions('Teams', 'e1', list, 'Teams')).toEqual([])
        expect(rankQuickJumpCompetitions('JM4x', 'e1', list, 'Teams')[0].teamsLabel).toBeUndefined()
    })

    it('liefert ohne Suchbegriff nichts (keine hundert Einträge)', () => {
        expect(rankQuickJumpCompetitions('', 'e1', list)).toEqual([])
    })

    it('findet über Kennung, Kurzname und Name; Kennung genau steht vorn', () => {
        expect(rankQuickJumpCompetitions('1', 'e1', list).map(c => c.competitionId)).toEqual([
            'c1', // genau
            'c10', // beginnt mit 1
            'c12',
            'c2', // „M1x" enthält 1
        ])
        expect(rankQuickJumpCompetitions('jm4', 'e1', list).map(c => c.competitionId)).toEqual([
            'c10',
        ])
        expect(rankQuickJumpCompetitions('einer', 'e1', list).map(c => c.competitionId)).toEqual([
            'c1',
            'c2',
        ])
    })

    it('baut eine lesbare Beschriftung ohne leere Teile', () => {
        const [mixed] = rankQuickJumpCompetitions('mixed', 'e1', list)
        expect(mixed.label).toBe('12 · Mixed Vierer')
        expect(mixed.eventId).toBe('e1')
    })
})

describe('rankQuickJumpEvents', () => {
    const events = [
        {id: 'a', name: 'Herbstregatta', firstEventDay: '2026-10-01'},
        {id: 'b', name: 'Regatta Kiel'},
        {id: 'c', name: 'Sommerfest'}, // vom Server über die Beschreibung gefunden
    ]

    it('sucht erst ab zwei Zeichen', () => {
        expect(shouldSearchQuickJumpEvents('r')).toBe(false)
        expect(shouldSearchQuickJumpEvents(' re ')).toBe(true)
        expect(rankQuickJumpEvents('r', events)).toEqual([])
    })

    it('reiht Namenstreffer vor reine Servertreffer', () => {
        expect(rankQuickJumpEvents('regatta', events).map(e => e.eventId)).toEqual(['b', 'a', 'c'])
    })
})

describe('buildQuickJumpOptions / quickJumpGroup', () => {
    it('ordnet Bereiche, Wettkämpfe, Veranstaltungen', () => {
        const options = buildQuickJumpOptions({
            events: rankQuickJumpEvents('regatta', [{id: 'x', name: 'Regatta'}]),
            sections: rankQuickJumpSections('', 'e1', [
                {key: 'raceDay', label: 'Renntag', target: {kind: 'tab', tab: 'schedule'}},
            ]),
            competitions: rankQuickJumpCompetitions('1', 'e1', [competition('c1', '1', 'Einer')]),
        })
        expect(options.map(quickJumpGroup)).toEqual(['sections', 'competitions', 'events'])
    })

    it('stellt Einstellungen hinter die Bereiche', () => {
        const options = buildQuickJumpOptions({
            competitions: rankQuickJumpCompetitions('1', 'e1', [competition('c1', '1', 'Einer')]),
            settings: quickJumpSettingOptions('e1', [bankHit], {}),
            sections: rankQuickJumpSections('', 'e1', [
                {key: 'raceDay', label: 'Renntag', target: {kind: 'tab', tab: 'schedule'}},
            ]),
        })
        expect(options.map(quickJumpGroup)).toEqual(['sections', 'settings', 'competitions'])
    })
})

const bankHit = {
    id: 'cash.bankAccount',
    label: 'Bankverbindung',
    effect: 'Steht als Empfänger auf den Rechnungen dieser Veranstaltung.',
    match: 'keyword' as const,
    target: {kind: 'section' as const, section: 'cash' as const},
    place: 'Regattabüro › Kasse',
}

describe('quickJumpSettingOptions', () => {
    it('führt in den Abschnitt mit Sprungziel und Rückweg', () => {
        const [option] = quickJumpSettingOptions('e1', [bankHit], {from: '/event/e1?tab=invoices'})
        expect(option).toMatchObject({kind: 'setting', label: 'Bankverbindung'})
        expect(quickJumpWorkplace(option!)).toBeNull()
        expect(quickJumpTarget(option!, null)).toEqual({
            to: '/event/$eventId/settings/$section',
            params: {eventId: 'e1', section: 'cash'},
            search: {
                from: '/event/e1?tab=invoices',
                provider: undefined,
                focus: 'cash.bankAccount',
            },
        })
    })

    it('„… einrichten ↗“ öffnet ein eigenes Fenster', () => {
        const [option] = quickJumpSettingOptions(
            'e1',
            [
                {
                    ...bankHit,
                    id: 'workplace.director',
                    target: {kind: 'workplace', workplace: 'director'},
                },
            ],
            {},
        )
        expect(quickJumpWorkplace(option!)).toBe('director')
    })

    it('höchstens so viele wie je Gruppe erlaubt', () => {
        const many = Array.from({length: 20}, (_, i) => ({...bankHit, id: `x${i}`}))
        expect(quickJumpSettingOptions('e1', many, {})).toHaveLength(QUICK_JUMP_GROUP_LIMIT)
    })
})

describe('quickJumpContext', () => {
    it('kennt außerhalb einer Veranstaltung keinen Kontext', () => {
        expect(quickJumpContext('/dashboard', {})).toBeNull()
        expect(quickJumpContext('/event', {})).toBeNull()
    })

    it('liest die Veranstaltung auf der Seite und allen Unterseiten', () => {
        expect(quickJumpContext('/event/e1', {tab: 'schedule'})).toEqual({eventId: 'e1'})
        expect(quickJumpContext('/event/e1/info', {})).toEqual({eventId: 'e1'})
    })

    it('liest auf der Wettkampfseite den Reiter (Standard: Allgemein)', () => {
        expect(quickJumpContext('/event/e1/competition/c1', {tab: 'execution'})).toEqual({
            eventId: 'e1',
            competitionTab: 'execution',
        })
        expect(quickJumpContext('/event/e1/competition/c1/', {tab: 'quatsch'})).toEqual({
            eventId: 'e1',
            competitionTab: 'general',
        })
    })

    it('beachtet den basepath', () => {
        expect(quickJumpContext('/r2r/event/e1/competition/c1', {}, '/r2r')).toEqual({
            eventId: 'e1',
            competitionTab: 'general',
        })
    })
})

describe('quickJumpTarget', () => {
    const [section] = rankQuickJumpSections('', 'e1', [
        {key: 'raceDay', label: 'Renntag', target: {kind: 'tab', tab: 'schedule'}},
    ])
    const [boards] = rankQuickJumpSections('', 'e1', [
        {key: 'boards', label: 'Boards', target: {kind: 'page', page: 'info'}},
    ])
    const [comp] = rankQuickJumpCompetitions('1', 'e1', [competition('c1', '1', 'Einer')])
    const [event] = rankQuickJumpEvents('regatta', [{id: 'e2', name: 'Regatta'}])

    it('Arbeitsplätze öffnen im eigenen Fenster, Bereiche im Rahmen nicht', () => {
        const [leitstand] = rankQuickJumpSections('', 'e1', [
            {
                key: 'leitstand',
                label: 'Zeitnahme › Leitstand',
                target: {kind: 'workplace', workplace: 'leitstand'},
            },
        ])
        expect(quickJumpWorkplace(leitstand)).toBe('leitstand')
        expect(quickJumpWorkplace(section)).toBeNull()
        expect(quickJumpWorkplace(comp)).toBeNull()
        expect(quickJumpWorkplace(event)).toBeNull()
    })

    it('springt in Bereiche wie die Seitenleiste (Reiter oder Unterseite)', () => {
        expect(quickJumpTarget(section, null)).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e1'},
            search: {tab: 'schedule'},
        })
        expect(quickJumpTarget(boards, null)).toEqual({
            to: '/event/$eventId/info',
            params: {eventId: 'e1'},
        })
    })

    it('behält auf einer Wettkampfseite den Reiter', () => {
        expect(quickJumpTarget(comp, {eventId: 'e1', competitionTab: 'execution'})).toEqual({
            to: '/event/$eventId/competition/$competitionId',
            params: {eventId: 'e1', competitionId: 'c1'},
            search: {tab: 'execution'},
        })
        expect(quickJumpTarget(comp, {eventId: 'e1', competitionTab: 'general'}).search).toEqual({
            tab: undefined,
        })
        expect(quickJumpTarget(comp, {eventId: 'e1'}).search).toEqual({})
    })

    it('springt zur Übersicht einer Veranstaltung', () => {
        expect(quickJumpTarget(event, {eventId: 'e1'})).toEqual({
            to: '/event/$eventId',
            params: {eventId: 'e2'},
            search: {},
        })
    })
})

describe('isQuickJumpShortcut', () => {
    it('greift für „/" außerhalb von Eingabefeldern', () => {
        expect(isQuickJumpShortcut(key(), element('BODY'), false)).toBe(true)
        expect(isQuickJumpShortcut(key(), element('BUTTON'), false)).toBe(true)
        expect(isQuickJumpShortcut(key(), null, false)).toBe(true)
    })

    it('greift nicht in Feldern, mit Zusatztasten, bei Komposition oder offenem Dialog', () => {
        expect(isQuickJumpShortcut(key(), element('INPUT'), false)).toBe(false)
        expect(isQuickJumpShortcut(key(), element('textarea'), false)).toBe(false)
        expect(isQuickJumpShortcut(key(), element('DIV', null, true), false)).toBe(false)
        expect(isQuickJumpShortcut(key(), element('DIV', 'combobox'), false)).toBe(false)
        expect(isQuickJumpShortcut(key({ctrlKey: true}), element('BODY'), false)).toBe(false)
        expect(isQuickJumpShortcut(key({metaKey: true}), element('BODY'), false)).toBe(false)
        expect(isQuickJumpShortcut(key({altKey: true}), element('BODY'), false)).toBe(false)
        expect(isQuickJumpShortcut(key({isComposing: true}), element('BODY'), false)).toBe(false)
        expect(isQuickJumpShortcut(key({defaultPrevented: true}), element('BODY'), false)).toBe(
            false,
        )
        expect(isQuickJumpShortcut(key(), element('BODY'), true)).toBe(false)
        expect(isQuickJumpShortcut(key({key: 'k'}), element('BODY'), false)).toBe(false)
    })

    it('erkennt bearbeitbare Elemente', () => {
        expect(isEditableTarget(element('SELECT'))).toBe(true)
        expect(isEditableTarget(element('DIV', 'searchbox'))).toBe(true)
        expect(isEditableTarget(element('A'))).toBe(false)
        expect(isEditableTarget(null)).toBe(false)
    })
})
