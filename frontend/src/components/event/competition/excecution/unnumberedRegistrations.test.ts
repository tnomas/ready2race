import {describe, expect, it} from 'vitest'
import {unnumberedRegistrationsOf} from './unnumberedRegistrations.ts'

const entry = (competitionId: string, club: string, name?: string) => ({
    competitionId,
    competitionIdentifier: '4',
    competitionName: 'Frauen-Doppelzweier',
    registrationId: `${competitionId}-${club}`,
    registrationClub: club,
    registrationName: name,
})

describe('unnumberedRegistrationsOf', () => {
    it('nennt nur die Meldungen des gefragten Wettkampfs', () => {
        expect(
            unnumberedRegistrationsOf(
                [entry('a', 'Kieler Ruderverein', '#2'), entry('b', 'Flensburger Ruderclub')],
                'a',
            ),
        ).toEqual(['Kieler Ruderverein #2'])
    })

    it('lässt einen fehlenden Namen weg', () => {
        expect(unnumberedRegistrationsOf([entry('a', 'Flensburger Ruderclub')], 'a')).toEqual([
            'Flensburger Ruderclub',
        ])
    })

    it('ist leer ohne Daten', () => {
        expect(unnumberedRegistrationsOf(undefined, 'a')).toEqual([])
        expect(unnumberedRegistrationsOf([], 'a')).toEqual([])
    })
})
