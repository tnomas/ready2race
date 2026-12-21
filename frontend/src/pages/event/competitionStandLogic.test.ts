import {describe, expect, it} from 'vitest'
import {competitionStand, CompetitionStandFacts} from './competitionStandLogic.ts'

const facts: CompetitionStandFacts = {
    challengeEvent: false,
    hasTeamComposition: true,
    assignedDays: 1,
    registrations: 5,
    registrationsFinalized: true,
    roundsExisting: false,
}
const all = {
    edit: true,
    finalize: true,
    visibleTabs: ['general', 'registrations', 'setup', 'execution'] as const,
}

describe('competitionStand', () => {
    it('zeigt bei einer Challenge nichts', () => {
        expect(competitionStand({...facts, challengeEvent: true}, all)).toBeNull()
    })

    it('verlangt zuerst die Teamzusammensetzung', () => {
        expect(competitionStand({...facts, hasTeamComposition: false}, all)?.id).toBe('noRounds')
        expect(
            competitionStand({...facts, hasTeamComposition: false, registrations: 0}, all),
        ).toEqual({
            id: 'noComposition',
            tone: 'todo',
            target: {kind: 'edit'},
        })
    })

    it('nennt den fehlenden Tag, sobald die Tage geladen sind', () => {
        expect(competitionStand({...facts, assignedDays: 0}, all)?.id).toBe('noDay')
        expect(competitionStand({...facts, assignedDays: null}, all)?.id).toBe('noRounds')
    })

    it('berichtet ohne Meldungen nur und führt zu den Meldungen', () => {
        expect(competitionStand({...facts, registrations: 0}, all)).toEqual({
            id: 'noRegistrations',
            tone: 'info',
            target: {kind: 'tab', tab: 'registrations'},
        })
    })

    it('schickt vor der ersten Runde zum Fixieren', () => {
        expect(competitionStand({...facts, registrationsFinalized: false}, all)).toEqual({
            id: 'notFinalized',
            tone: 'todo',
            target: {kind: 'eventRegistrations'},
        })
    })

    it('führt nach dem Fixieren in die Durchführung', () => {
        expect(competitionStand(facts, all)).toEqual({
            id: 'noRounds',
            tone: 'todo',
            target: {kind: 'tab', tab: 'execution'},
        })
    })

    it('berichtet angelegte Runden, auch wenn sonst etwas fehlt', () => {
        expect(
            competitionStand({...facts, roundsExisting: true, registrationsFinalized: false}, all),
        ).toEqual({id: 'rounds', tone: 'info', target: {kind: 'tab', tab: 'execution'}})
    })

    it('bietet keinen Schritt an, den das Konto nicht gehen kann', () => {
        const none = {edit: false, finalize: false, visibleTabs: ['general'] as const}
        expect(competitionStand(facts, none)?.target).toBeNull()
        expect(
            competitionStand({...facts, hasTeamComposition: false, registrations: 0}, none)?.target,
        ).toBeNull()
        expect(competitionStand({...facts, registrationsFinalized: false}, none)?.target).toBeNull()
    })
})
