import {describe, expect, it} from 'vitest'
import {CompetitionMatchDto} from '@api/types.gen.ts'
import {tiedMatchesOf} from './tiedMatches.ts'

const match = (id: string): CompetitionMatchDto =>
    ({id, teams: []}) as unknown as CompetitionMatchDto

describe('tiedMatchesOf', () => {
    it('nennt den Lauf, den der Server meldet, mit seinen Plätzen aufsteigend', () => {
        const result = tiedMatchesOf([{matchId: 'b', places: [3, 1]}], [match('a'), match('b')])
        expect(result.map(entry => [entry.match.id, entry.places])).toEqual([['b', [1, 3]]])
    })

    it('hält die Reihenfolge der Läufe der Seite', () => {
        const result = tiedMatchesOf(
            [
                {matchId: 'b', places: [2]},
                {matchId: 'a', places: [1]},
            ],
            [match('a'), match('b')],
        )
        expect(result.map(entry => entry.match.id)).toEqual(['a', 'b'])
    })

    it('rechnet nicht selbst: ohne Angabe des Servers gibt es keinen Hinweis', () => {
        expect(tiedMatchesOf([], [match('a')])).toEqual([])
        expect(tiedMatchesOf(undefined, [match('a')])).toEqual([])
    })

    it('übergeht einen Lauf, der nicht zur gezeigten Runde gehört', () => {
        expect(tiedMatchesOf([{matchId: 'fremd', places: [2]}], [match('a')])).toEqual([])
    })
})
