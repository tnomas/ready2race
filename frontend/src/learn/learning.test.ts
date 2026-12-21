import {describe, expect, it} from 'vitest'
import {contextTopic, matches, topics} from './helpLogic'
import de from '../i18n/de/translations.json'
import en from '../i18n/en/translations.json'
import da from '../i18n/da/translations.json'

describe('Hilfe', () => {
    it.each([de, en, da])('alle Artikel haben Schritte und sind auffindbar', language => {
        const articles = topics.map(topic => ({topic, ...language.help[topic]}))
        for (const a of articles) {
            expect(a.body.split('\n').length).toBeGreaterThan(1)
            expect(matches(articles, a.title)[0].topic).toBe(a.topic)
        }
        expect(matches(articles, 'RaceClocker')[0].topic).toBe('timing')
        expect(matches(articles, 'xyzzy')).toEqual([])
    })
    it('findet mehrere Begriffe auch ohne Akzente', () => {
        expect(
            matches(
                topics.map(topic => ({topic, ...de.help[topic]})),
                'PRUFEN nummernregel',
            )[0].topic,
        ).toBe('entries')
    })
    it('erkennt die aktive Aufgabe', () => {
        expect(contextTopic('/event/e/competition/c', 'setup')).toBe('rounds')
        expect(contextTopic('/event/e/competition/c', 'execution')).toBe('day')
        expect(contextTopic('/event/e/settings/team', 'setup')).toBe('team')
        expect(contextTopic('/event/e', 'schedule')).toBe('schedule')
        expect(contextTopic('/', undefined)).toBe('start')
    })
})
it.each([
    ['/event/e/material', 'damages', 'material'],
    ['/event/e/liveDashboard', undefined, 'day'],
    ['/event/e/info', undefined, 'displays'],
    ['/event/e', 'invoices', 'cash'],
    ['/event/e', 'organization', 'helpers'],
    ['/event/e/settings/providers', undefined, 'material'],
])('führt aus %s zur aufgabenbezogenen Hilfe', (path, tab, topic) =>
    expect(contextTopic(path!, tab)).toBe(topic),
)
