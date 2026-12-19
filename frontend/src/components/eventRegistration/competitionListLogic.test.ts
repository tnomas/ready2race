import {describe, expect, it} from 'vitest'
import {
    competitionMatchesQuery,
    competitionVisible,
    showsCompetitionFilter,
    sortCompetitions,
    teamRegistrationCounts,
} from './competitionListLogic.ts'

const c = (identifier: string, name = identifier, shortName?: string) => ({
    identifier,
    name,
    shortName,
})

describe('sortCompetitions', () => {
    it('ordnet Kennungen natürlich: M1, M2, M3 und 1, 2, 10', () => {
        expect(
            sortCompetitions([c('M2'), c('M3'), c('M1')]).map(e => e.competition.identifier),
        ).toEqual(['M1', 'M2', 'M3'])
        expect(
            sortCompetitions([c('10'), c('2'), c('1')]).map(e => e.competition.identifier),
        ).toEqual(['1', '2', '10'])
        expect(
            sortCompetitions([c('M10'), c('M9'), c('F2'), c('m1')]).map(
                e => e.competition.identifier,
            ),
        ).toEqual(['F2', 'm1', 'M9', 'M10'])
    })

    it('behält den ursprünglichen Platz, an dem die Formularfelder hängen', () => {
        expect(sortCompetitions([c('M2'), c('M3'), c('M1')]).map(e => e.index)).toEqual([2, 0, 1])
    })

    it('ordnet gleiche Kennungen nach Name, dann nach ursprünglichem Platz', () => {
        expect(
            sortCompetitions([c('1', 'Zweier'), c('1', 'Achter'), c('1', 'Achter')]).map(
                e => e.index,
            ),
        ).toEqual([1, 2, 0])
    })

    it('verändert die Eingabe nicht', () => {
        const input = [c('M2'), c('M1')]
        sortCompetitions(input)
        expect(input.map(e => e.identifier)).toEqual(['M2', 'M1'])
    })
})

describe('competitionMatchesQuery', () => {
    const competition = c('12', 'Junioren Doppelvierer', 'JM4x')

    it('findet über Kennung, Kurzname und Name', () => {
        expect(competitionMatchesQuery(competition, '12')).toBe(true)
        expect(competitionMatchesQuery(competition, 'jm4')).toBe(true)
        expect(competitionMatchesQuery(competition, 'doppel')).toBe(true)
    })

    it('verlangt jeden Begriff und ignoriert Groß- und Kleinschreibung sowie Akzente', () => {
        expect(competitionMatchesQuery(competition, '12 JUNIOREN')).toBe(true)
        expect(competitionMatchesQuery(competition, '12 Frauen')).toBe(false)
        expect(competitionMatchesQuery(c('3', 'Mädchen Einer'), 'madchen')).toBe(true)
    })

    it('eine leere Suche trifft alles', () => {
        expect(competitionMatchesQuery(competition, '  ')).toBe(true)
    })
})

describe('showsCompetitionFilter', () => {
    it('erst ab mehr als sechs Wettkämpfen', () => {
        expect(showsCompetitionFilter(6)).toBe(false)
        expect(showsCompetitionFilter(7)).toBe(true)
    })
})

describe('teamRegistrationCounts', () => {
    it('zählt gemeldete Wettkämpfe und Teams', () => {
        expect(teamRegistrationCounts(4, [2, 0, 1, 0])).toEqual({
            registered: 2,
            total: 4,
            teams: 3,
        })
    })

    it('fehlende Plätze zählen als null', () => {
        expect(teamRegistrationCounts(3, [undefined, 1])).toEqual({
            registered: 1,
            total: 3,
            teams: 1,
        })
        expect(teamRegistrationCounts(0, [])).toEqual({registered: 0, total: 0, teams: 0})
    })
})

describe('competitionVisible', () => {
    const competition = {
        ...c('12', 'Junioren Doppelvierer', 'JM4x'),
        competitionCategory: 'Junioren',
    }
    const all = {category: null, query: '', onlyRegistered: false}

    it('ohne Filter ist alles zu sehen', () => {
        expect(competitionVisible(competition, all, 0)).toBe(true)
    })

    it('Kategorie, Suche und „Nur gemeldete“ müssen alle passen', () => {
        expect(competitionVisible(competition, {...all, category: 'Masters'}, 1)).toBe(false)
        expect(competitionVisible(competition, {...all, category: 'Junioren'}, 0)).toBe(true)
        expect(competitionVisible(competition, {...all, query: 'achter'}, 1)).toBe(false)
        expect(competitionVisible(competition, {...all, onlyRegistered: true}, 0)).toBe(false)
        expect(
            competitionVisible(
                competition,
                {category: 'Junioren', query: 'jm4x', onlyRegistered: true},
                2,
            ),
        ).toBe(true)
    })
})
