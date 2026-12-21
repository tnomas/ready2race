import {describe, expect, it} from 'vitest'
import {
    cardWinners,
    clubsOnCard,
    liveSections,
    matchesLiveQuery,
    openingResultsTab,
    startTimeDetail,
} from './publicMatchLogic'

describe('startTimeDetail', () => {
    it('zeigt am selben Tag nur die Uhrzeit', () => {
        expect(startTimeDetail(new Date(2026, 7, 14, 10, 30), new Date(2026, 7, 14, 8, 0))).toBe(
            'time',
        )
    })
    it('nennt an einem anderen Tag den Tag dazu', () => {
        expect(startTimeDetail(new Date(2026, 7, 15, 10, 30), new Date(2026, 7, 14, 23, 59))).toBe(
            'dayAndTime',
        )
    })
})

describe('clubsOnCard', () => {
    it('nennt jeden Verein einmal und lässt abgemeldete Boote weg', () => {
        expect(
            clubsOnCard([
                {clubsShort: 'FRC'},
                {clubsShort: 'KRV'},
                {clubsShort: 'FRC'},
                {clubsShort: 'RVG', deregistered: true},
            ]),
        ).toEqual({names: ['FRC', 'KRV'], more: 0})
    })
    it('zählt den Rest, statt die Karte zu füllen', () => {
        expect(
            clubsOnCard([{clubName: 'A'}, {clubName: 'B'}, {clubName: 'C'}, {clubName: 'D'}], 2),
        ).toEqual({names: ['A', 'B'], more: 2})
    })
    it('fällt auf den Vereinsnamen zurück, wenn die Kurzform fehlt', () => {
        expect(clubsOnCard([{clubName: 'Kieler RV', clubsShort: null}]).names).toEqual([
            'Kieler RV',
        ])
    })
    it('bleibt leer ohne Boote', () => {
        expect(clubsOnCard([])).toEqual({names: [], more: 0})
    })
})

describe('cardWinners', () => {
    it('nennt ohne Wertungskategorien das Boot auf Platz 1', () => {
        expect(
            cardWinners([
                {clubsShort: 'FRC', place: 2, timeString: '50.0', failed: false},
                {clubsShort: 'KRV', place: 1, timeString: '45.7', failed: false},
            ]),
        ).toEqual([{category: null, club: 'KRV', time: '45.7'}])
    })
    it('nennt je Wertungskategorie den ersten Platz in der Reihenfolge der Kategorien', () => {
        expect(
            cardWinners([
                {
                    clubsShort: 'KRV',
                    place: 1,
                    categoryPlace: 1,
                    ratingCategory: {id: 'm', name: 'Masters', sortOrder: 1},
                    timeString: '45.7',
                },
                {
                    clubsShort: 'FRC',
                    place: 3,
                    categoryPlace: 1,
                    ratingCategory: {id: 'j', name: 'Junioren', sortOrder: 0},
                    timeString: '58.1',
                },
                {
                    clubsShort: 'RVG',
                    place: 2,
                    categoryPlace: 2,
                    ratingCategory: {id: 'm', name: 'Masters', sortOrder: 1},
                },
            ]),
        ).toEqual([
            {category: 'Junioren', club: 'FRC', time: '58.1'},
            {category: 'Masters', club: 'KRV', time: '45.7'},
        ])
    })
    it('lässt ausgeschiedene und abgemeldete Boote nicht gewinnen', () => {
        expect(
            cardWinners([
                {clubsShort: 'FRC', place: 1, failed: true},
                {clubsShort: 'KRV', place: 1, deregistered: true},
            ]),
        ).toEqual([])
    })
    it('nennt beide, wenn sich zwei den ersten Platz teilen', () => {
        expect(
            cardWinners([
                {clubsShort: 'FRC', place: 1},
                {clubsShort: 'KRV', place: 1},
            ]).map(w => w.club),
        ).toEqual(['FRC', 'KRV'])
    })
    it('bleibt leer, solange niemand platziert ist', () => {
        expect(cardWinners([{clubsShort: 'FRC'}, {clubsShort: 'KRV'}])).toEqual([])
    })
})

describe('liveSections', () => {
    const match = (
        id: string,
        state: Parameters<typeof liveSections>[0][number]['status']['state'],
    ) => ({
        id,
        status: {state},
    })
    it('trennt, was jetzt passiert, von dem, was ansteht, und hält die Reihenfolge', () => {
        const result = liveSections([
            match('a', 'UPCOMING'),
            match('b', 'RUNNING'),
            match('c', 'PREPARING'),
            match('d', 'SKIPPED'),
            match('e', 'CLARIFICATION'),
            match('f', 'AWAITING_FINISH'),
        ])
        expect(result.now.map(m => m.id)).toEqual(['b', 'c', 'e', 'f'])
        expect(result.next.map(m => m.id)).toEqual(['a', 'd'])
    })
})

describe('matchesLiveQuery', () => {
    const match = {
        competitionName: 'Frauen-Doppelzweier',
        roundName: 'Finale',
        matchName: 'Finale',
        teams: [
            {
                clubName: 'Flensburger Ruderclub',
                clubsShort: 'FRC',
                participants: [{firstName: 'Mia', lastName: 'Hansen'}],
            },
        ],
    }
    it('trifft bei leerer Suche alles', () => {
        expect(matchesLiveQuery(match, '  ')).toBe(true)
    })
    it('findet den Verein', () => {
        expect(matchesLiveQuery(match, 'flensburg')).toBe(true)
    })
    it('findet einen Namen an Bord', () => {
        expect(matchesLiveQuery(match, 'mia hansen')).toBe(true)
    })
    it('findet den Wettkampf auch ohne Umlaut-Schreibweise', () => {
        expect(matchesLiveQuery({...match, competitionName: 'Männer-Einer'}, 'maenner')).toBe(true)
    })
    it('trifft nicht, was nirgends steht', () => {
        expect(matchesLiveQuery(match, 'kiel')).toBe(false)
    })
})

describe('openingResultsTab', () => {
    const event = {firstEventDay: '2026-08-14', lastEventDay: '2026-08-16'}
    it('öffnet am Wettkampftag den Live-Reiter', () => {
        expect(openingResultsTab(undefined, event, new Date(2026, 7, 15, 9, 0))).toBe('live')
        expect(openingResultsTab(undefined, event, new Date(2026, 7, 14, 0, 30))).toBe('live')
        expect(openingResultsTab(undefined, event, new Date(2026, 7, 16, 23, 0))).toBe('live')
    })
    it('öffnet davor und danach die Ergebnisse', () => {
        expect(openingResultsTab(undefined, event, new Date(2026, 7, 13, 23, 0))).toBe(
            'latest-results',
        )
        expect(openingResultsTab(undefined, event, new Date(2026, 7, 17, 0, 5))).toBe(
            'latest-results',
        )
    })
    it('lässt einem ausdrücklichen Reiter den Vorrang, auch „results“ am Wettkampftag', () => {
        const raceDay = new Date(2026, 7, 15, 9, 0)
        expect(openingResultsTab('results', event, raceDay)).toBe('latest-results')
        expect(openingResultsTab('my-event', event, raceDay)).toBe('my-event')
        expect(openingResultsTab('schedule', event, raceDay)).toBe('schedule')
    })
    it('bleibt ohne Termin bei den Ergebnissen', () => {
        expect(openingResultsTab(undefined, {}, new Date())).toBe('latest-results')
        expect(openingResultsTab(undefined, null, new Date())).toBe('latest-results')
    })
    it('kommt mit einer eintägigen Veranstaltung ohne Endtag zurecht', () => {
        expect(
            openingResultsTab(undefined, {firstEventDay: '2026-08-14'}, new Date(2026, 7, 14, 12)),
        ).toBe('live')
    })
})
