import {describe, expect, test} from 'vitest'
import {MaterialProviderEventDto} from '@api/types.gen.ts'
import {
    actsForProvider,
    eventMaterialStatus,
    eventProviderId,
    eventProviderSwitchable,
    groupProviderEvents,
    offerSentence,
    providerEventWork,
    providerSentence,
} from './materialPartiesLogic.ts'

const providers = (...ids: string[]) => ids.map(materialProvider => ({materialProvider}))

describe('eventProviderId', () => {
    const base = {ownProviderId: undefined, readsEvent: true, searchProvider: undefined}

    test('der eigene Anbieter hat immer Vorrang', () => {
        expect(
            eventProviderId({
                ownProviderId: 'own',
                readsEvent: true,
                searchProvider: 'b',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe('own')
    })

    test('bei genau einem Anbieter der Veranstaltung gilt dieser ohne Wahl', () => {
        expect(eventProviderId({...base, eventProviders: providers('a')})).toBe('a')
    })

    test('bei mehreren zählt die Wahl in der Adresse, sonst ist zu wählen', () => {
        const eventProviders = providers('a', 'b')
        expect(eventProviderId({...base, eventProviders})).toBeUndefined()
        expect(eventProviderId({...base, searchProvider: 'b', eventProviders})).toBe('b')
    })

    test('ein Anbieter, der nicht zur Veranstaltung gehört, zählt nicht', () => {
        expect(
            eventProviderId({...base, searchProvider: 'x', eventProviders: providers('a', 'b')}),
        ).toBeUndefined()
        expect(
            eventProviderId({...base, searchProvider: 'x', eventProviders: providers('a')}),
        ).toBe('a')
    })

    test('ohne Leserecht an der Veranstaltung und ohne eigenen Anbieter gilt keiner', () => {
        expect(
            eventProviderId({...base, readsEvent: false, eventProviders: providers('a')}),
        ).toBeUndefined()
    })

    test('solange die Anbieter laden, gilt keiner', () => {
        expect(eventProviderId({...base, eventProviders: undefined})).toBeUndefined()
    })

    test('wechseln kann nur, wer unter mehreren gewählt hat', () => {
        expect(
            eventProviderSwitchable({
                ...base,
                searchProvider: 'a',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe(true)
        expect(eventProviderSwitchable({...base, eventProviders: providers('a')})).toBe(false)
        expect(
            eventProviderSwitchable({
                ...base,
                ownProviderId: 'a',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe(false)
    })
})

describe('actsForProvider', () => {
    const party = {
        managesEvent: false,
        updatesMaterialGlobal: false,
        updatesMaterialOwn: true,
        ownProviderId: 'own',
    }

    test('der Anbieter schreibt nur am eigenen Anbieter', () => {
        expect(actsForProvider(party, 'own')).toBe(true)
        expect(actsForProvider(party, 'other')).toBe(false)
    })

    test('der Ausrichter schreibt nicht für den Anbieter', () => {
        expect(
            actsForProvider(
                {...party, managesEvent: true, updatesMaterialOwn: false, ownProviderId: undefined},
                'own',
            ),
        ).toBe(false)
    })

    test('plattformweit schreibt man für jeden Anbieter', () => {
        expect(actsForProvider({...party, updatesMaterialGlobal: true}, 'other')).toBe(true)
    })
})

describe('Zustandssätze', () => {
    test('ein Angebot nennt Anzahl, Preis und Wechselzeit', () => {
        expect(offerSentence({plannedCount: 6, priceText: '55 €', changeoverMinutes: 30})).toEqual({
            key: 'material.parties.offer.ownPriced',
            values: {count: 6, price: '55 €', minutes: 30},
        })
        expect(offerSentence({plannedCount: 2, priceText: ' ', changeoverMinutes: 0})).toEqual({
            key: 'material.parties.offer.own',
            values: {count: 2, minutes: 0},
        })
    })

    test('ein Anbieter nennt offene Anfragen und die geschlossene Vergabe', () => {
        expect(providerSentence({openRequests: 3, requestsClosed: true}).map(s => s.key)).toEqual([
            'material.parties.provider.openRequests',
            'material.parties.provider.closed',
        ])
        expect(providerSentence({openRequests: 0, requestsClosed: false}).map(s => s.key)).toEqual([
            'material.parties.provider.noOpenRequests',
        ])
    })

    test('die Startseite zählt über alle Anbieter und nennt den nächsten Schritt', () => {
        expect(eventMaterialStatus([])).toEqual([{key: 'apps.status.material.noProvider'}])
        expect(
            eventMaterialStatus([
                {openRequests: 2, requestsClosed: true},
                {openRequests: 1, requestsClosed: false},
            ]),
        ).toEqual([{key: 'apps.status.material.open', values: {count: 3}}])
        expect(eventMaterialStatus([{openRequests: 0, requestsClosed: true}])).toEqual([
            {key: 'apps.status.material.none'},
            {key: 'apps.status.material.closed'},
        ])
    })
})

describe('Veranstaltungsliste des Anbieters', () => {
    const event = (name: string, dateTo?: string, openRequests = 0): MaterialProviderEventDto => ({
        event: name,
        eventName: name,
        requestsClosed: false,
        dateFrom: dateTo,
        dateTo,
        openRequests,
    })

    test('vergangene Veranstaltungen stehen getrennt, ohne Tage gilt keine als vorbei', () => {
        const groups = groupProviderEvents(
            [event('heute', '2026-12-22'), event('ohne'), event('gestern', '2026-12-21')],
            '2026-12-22',
        )
        expect(groups.current.map(e => e.eventName)).toEqual(['heute', 'ohne'])
        expect(groups.past.map(e => e.eventName)).toEqual(['gestern'])
    })

    test('offene Arbeit wird nur genannt, wenn es welche gibt', () => {
        expect(providerEventWork(event('a'))).toEqual([])
        expect(providerEventWork(event('a', undefined, 2))).toEqual([
            {key: 'material.parties.events.openRequests', values: {count: 2}},
        ])
    })
})
