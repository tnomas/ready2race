import {describe, expect, it} from 'vitest'
import {TimingTeamDto} from '@api/types.gen.ts'
import {boatName, teamLabel} from './teamLabel.ts'

const team = (patch: Partial<TimingTeamDto>): TimingTeamDto => ({
    competitionMatchTeam: 'id',
    participantNames: [],
    matchPhase: 'OPEN',
    ...patch,
})

describe('boatName', () => {
    it('Einer: Person und Verein statt des Meldungsnamens', () => {
        const einer = team({
            teamName: '#3',
            clubName: 'Kieler RV',
            participantNames: ['Ida Sörensen'],
        })
        expect(boatName(einer)).toBe('Ida Sörensen · Kieler RV')
        expect(teamLabel({...einer, startNumber: 1}, 'x')).toBe('#1 · Ida Sörensen · Kieler RV')
    })

    it('Vierer: die Vereinskette', () => {
        const vierer = team({
            teamName: '#1',
            clubName: 'Kiel / Glücksburg',
            participantNames: ['A B', 'C D', 'E F', 'G H'],
        })
        expect(boatName(vierer)).toBe('Kiel / Glücksburg')
    })

    it('ohne Personen und Verein: der Meldungsname', () => {
        expect(boatName(team({teamName: 'Team 1'}))).toBe('Team 1')
    })
})
