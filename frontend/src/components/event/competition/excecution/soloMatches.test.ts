import {describe, expect, it} from 'vitest'
import {CompetitionMatchDto, CompetitionMatchTeamDto} from '@api/types.gen.ts'
import {soloMatchesWithoutResult} from './soloMatches.ts'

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

describe('soloMatchesWithoutResult', () => {
    it('findet den Lauf mit einem Boot ohne Ergebnis', () => {
        const result = soloMatchesWithoutResult([
            match('solo', [team('a')]),
            match('zwei', [team('b'), team('c')]),
        ])
        expect(result.map(entry => [entry.match.id, entry.registrationId])).toEqual([['solo', 'a']])
    })

    it('zählt abgemeldete Gegner nicht mit', () => {
        const result = soloMatchesWithoutResult([
            match('rest', [team('a'), team('b', {deregistered: true})]),
        ])
        expect(result.map(entry => entry.registrationId)).toEqual(['a'])
    })

    it('lässt Läufe aus, deren Boot schon ein Ergebnis hat', () => {
        expect(
            soloMatchesWithoutResult([
                match('platz', [team('a', {place: 1})]),
                match('dnf', [team('b', {failed: true})]),
                match('leer', []),
            ]),
        ).toEqual([])
    })
})
