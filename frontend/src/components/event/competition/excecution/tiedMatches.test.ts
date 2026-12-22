import {describe, expect, it} from 'vitest'
import {CompetitionMatchDto, CompetitionMatchTeamDto} from '@api/types.gen.ts'
import {matchesWithTiedPlaces} from './tiedMatches.ts'

const team = (id: string, patch: Partial<CompetitionMatchTeamDto> = {}): CompetitionMatchTeamDto =>
    ({
        registrationId: id,
        deregistered: false,
        failed: false,
        startNumber: 1,
        ...patch,
    }) as CompetitionMatchTeamDto

const match = (id: string, teams: CompetitionMatchTeamDto[]): CompetitionMatchDto =>
    ({id, teams}) as CompetitionMatchDto

describe('matchesWithTiedPlaces', () => {
    it('findet den Lauf mit geteiltem Platz und nennt den Platz', () => {
        const result = matchesWithTiedPlaces([
            match('gleich', [team('a', {place: 1}), team('b', {place: 2}), team('c', {place: 2})]),
            match('klar', [team('d', {place: 1}), team('e', {place: 2})]),
        ])
        expect(result.map(entry => [entry.match.id, entry.places])).toEqual([['gleich', [2]]])
    })

    it('nennt mehrere geteilte Plätze aufsteigend', () => {
        const [entry] = matchesWithTiedPlaces([
            match('m', [
                team('a', {place: 3}),
                team('b', {place: 3}),
                team('c', {place: 1}),
                team('d', {place: 1}),
            ]),
        ])
        expect(entry.places).toEqual([1, 3])
    })

    it('zählt Boote ohne Wertung, abgemeldete und offene Zeilen nicht', () => {
        expect(
            matchesWithTiedPlaces([
                match('m', [
                    team('a', {place: 1}),
                    team('b', {place: 1, deregistered: true}),
                    team('c', {place: 1, failed: true}),
                    team('e'),
                    team('f'),
                ]),
            ]),
        ).toEqual([])
    })
})
