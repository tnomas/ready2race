import {describe, expect, it} from 'vitest'
import {heroAction, landingView, primaryEventId, recentPastEvents} from './landingLogic.ts'

type E = {id: string; name: string; from?: string; to?: string}

const windowOf = (e: E) => ({from: e.from, to: e.to})
const nameOf = (e: E) => e.name
const today = '2026-12-19'

describe('recentPastEvents', () => {
    const events: E[] = [
        {id: 'old', name: 'Frühjahr', from: '2026-04-01', to: '2026-04-02'},
        {id: 'running', name: 'Heute', from: '2026-12-18', to: '2026-12-20'},
        {id: 'newest', name: 'Herbst', from: '2026-10-10', to: '2026-10-11'},
        {id: 'upcoming', name: 'Nächstes Jahr', from: '2027-05-01', to: '2027-05-02'},
        {id: 'summer', name: 'Sommer', from: '2026-07-01', to: '2026-07-03'},
        {id: 'august', name: 'August', from: '2026-08-14', to: '2026-08-16'},
        {id: 'undated', name: 'Ohne Termin'},
    ]

    it('nimmt nur vergangene, die jüngste zuerst, höchstens drei', () => {
        expect(recentPastEvents(events, windowOf, nameOf, today).map(e => e.id)).toEqual([
            'newest',
            'august',
            'summer',
        ])
    })

    it('lässt weg, was schon bei den laufenden und kommenden steht', () => {
        expect(
            recentPastEvents(events, windowOf, nameOf, today, new Set(['newest'])).map(e => e.id),
        ).toEqual(['august', 'summer', 'old'])
    })

    it('achtet die Obergrenze', () => {
        expect(recentPastEvents(events, windowOf, nameOf, today, new Set(), 1)).toHaveLength(1)
    })

    it('ist leer, wenn nichts vergangen ist', () => {
        expect(recentPastEvents([events[1], events[3]], windowOf, nameOf, today)).toEqual([])
    })

    it('ein Tag, der gestern endete, ist vergangen, einer von heute nicht', () => {
        const edge: E[] = [
            {id: 'yesterday', name: 'Gestern', from: '2026-12-18', to: '2026-12-18'},
            {id: 'today', name: 'Heute', from: '2026-12-19', to: '2026-12-19'},
        ]
        expect(recentPastEvents(edge, windowOf, nameOf, today).map(e => e.id)).toEqual([
            'yesterday',
        ])
    })
})

describe('landingView', () => {
    const idle = {pending: false, failed: false, count: 0}

    it('zeigt Veranstaltungen, sobald laufende oder kommende da sind', () => {
        expect(landingView({...idle, count: 2}, {pending: true, count: 0})).toBe('events')
    })

    it('lädt, solange die kommenden fehlen', () => {
        expect(landingView({...idle, pending: true}, {pending: false, count: 3})).toBe('loading')
    })

    it('meldet den Fehler der kommenden, auch wenn es vergangene gibt', () => {
        expect(landingView({...idle, failed: true}, {pending: false, count: 3})).toBe('error')
    })

    it('zeigt ohne kommende die vergangenen statt des Leerzustands', () => {
        expect(landingView(idle, {pending: false, count: 1})).toBe('events')
    })

    it('wartet ohne kommende auf die vergangenen, statt den Leerzustand aufblitzen zu lassen', () => {
        expect(landingView(idle, {pending: true, count: 0})).toBe('loading')
    })

    it('ist nur leer, wenn es weder kommende noch vergangene gibt', () => {
        expect(landingView(idle, {pending: false, count: 0})).toBe('empty')
    })

    it('behält beim Nachladen die schon gezeigten Veranstaltungen', () => {
        expect(
            landingView({pending: true, failed: false, count: 1}, {pending: false, count: 0}),
        ).toBe('events')
    })
})

describe('primaryEventId', () => {
    const events = [{id: 'a'}, {id: 'b'}, {id: 'c'}]

    it('nimmt die erste laufende Veranstaltung', () => {
        expect(
            primaryEventId(
                events,
                e => e.id === 'b' || e.id === 'c',
                e => e.id === 'a',
            ),
        ).toBe('b')
    })

    it('nimmt ohne laufende die erste mit offener Meldung', () => {
        expect(
            primaryEventId(
                events,
                () => false,
                e => e.id !== 'a',
            ),
        ).toBe('b')
    })

    it('bleibt ohne beides leer', () => {
        expect(
            primaryEventId(
                events,
                () => false,
                () => false,
            ),
        ).toBeNull()
        expect(
            primaryEventId(
                [],
                () => true,
                () => true,
            ),
        ).toBeNull()
    })
})

describe('heroAction', () => {
    it('bleibt ohne laufende Veranstaltung bei der Anmeldung', () => {
        expect(heroAction([])).toEqual({kind: 'login'})
    })
    it('führt bei genau einer laufenden Veranstaltung in ihren Live-Stand', () => {
        expect(heroAction([{id: 'e1', name: 'Förde-Regatta'}])).toEqual({
            kind: 'live',
            eventId: 'e1',
            name: 'Förde-Regatta',
        })
    })
    it('führt bei mehreren laufenden zur Auswahl', () => {
        expect(
            heroAction([
                {id: 'e1', name: 'A'},
                {id: 'e2', name: 'B'},
            ]),
        ).toEqual({kind: 'results'})
    })
})
