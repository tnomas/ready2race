import {describe, expect, it} from 'vitest'
import {
    competitionRegistrationActions,
    crewComplete,
    crewRequirement,
    registrationEditWay,
} from './registrationOfficeLogic.ts'

describe('competitionRegistrationActions', () => {
    it('lässt das Regattabüro auch nach Meldeschluss anlegen, ändern und löschen', () => {
        expect(
            competitionRegistrationActions({
                scope: 'GLOBAL',
                registrationState: 'CLOSED',
                roundsExisting: false,
            }),
        ).toEqual({create: true, update: true, delete: true, notice: null})
    })

    it('sperrt Anlegen und Löschen gemeinsam, sobald der Wettkampf Runden hat', () => {
        const actions = competitionRegistrationActions({
            scope: 'GLOBAL',
            registrationState: 'CLOSED',
            roundsExisting: true,
        })
        expect(actions.create).toBe(false)
        expect(actions.delete).toBe(false)
        expect(actions.update).toBe(true)
        expect(actions.notice).toBe('event.competition.registration.locked.rounds')
    })

    it('lässt Vereine nur im offenen Meldezeitraum schreiben', () => {
        expect(
            competitionRegistrationActions({
                scope: 'OWN',
                registrationState: 'REGULAR',
                roundsExisting: false,
            }).create,
        ).toBe(true)
        expect(
            competitionRegistrationActions({
                scope: 'OWN',
                registrationState: 'CLOSED',
                roundsExisting: false,
            }),
        ).toEqual({create: false, update: false, delete: false, notice: null})
    })

    it('zeigt ohne Schreibrecht keinen Hinweis', () => {
        expect(
            competitionRegistrationActions({
                scope: undefined,
                registrationState: 'REGULAR',
                roundsExisting: true,
            }),
        ).toEqual({create: false, update: false, delete: false, notice: null})
    })
})

describe('registrationEditWay', () => {
    it('führt das Regattabüro ins Meldeformular, solange gemeldet werden kann', () => {
        expect(
            registrationEditWay({scope: 'GLOBAL', ownClub: false, registrationState: 'REGULAR'}),
        ).toBe('FORM')
        expect(
            registrationEditWay({scope: 'GLOBAL', ownClub: false, registrationState: 'LATE'}),
        ).toBe('FORM')
    })

    it('verweist das Regattabüro nach Meldeschluss auf die Boote im Wettkampf', () => {
        expect(
            registrationEditWay({scope: 'GLOBAL', ownClub: false, registrationState: 'CLOSED'}),
        ).toBe('BOATS')
    })

    it('gibt Vereinen nur die eigene Meldung und nur im offenen Zeitraum', () => {
        expect(registrationEditWay({scope: 'OWN', ownClub: true, registrationState: 'LATE'})).toBe(
            'FORM',
        )
        expect(
            registrationEditWay({scope: 'OWN', ownClub: false, registrationState: 'REGULAR'}),
        ).toBeNull()
        expect(
            registrationEditWay({scope: 'OWN', ownClub: true, registrationState: 'CLOSED'}),
        ).toBeNull()
        expect(
            registrationEditWay({scope: undefined, ownClub: true, registrationState: 'REGULAR'}),
        ).toBeNull()
    })
})

describe('crewComplete', () => {
    const seats = {countMales: 1, countFemales: 1, countNonBinary: 0, countMixed: 2}
    it('verlangt genau so viele Personen wie Plätze', () => {
        expect(crewComplete(4, seats)).toBe(true)
        expect(crewComplete(0, seats)).toBe(false)
        expect(crewComplete(3, seats)).toBe(false)
        expect(crewComplete(5, seats)).toBe(false)
    })
})

describe('crewRequirement', () => {
    it('zählt alle Plätze und merkt, ob ein Geschlecht vorgegeben ist', () => {
        expect(
            crewRequirement({countMales: 2, countFemales: 2, countNonBinary: 0, countMixed: 1}),
        ).toEqual({total: 5, females: 2, males: 2, nonBinary: 0, mixed: 1, fixed: true})
    })

    it('nennt ohne Vorgabe nur die Zahl der Plätze', () => {
        const need = crewRequirement({
            countMales: 0,
            countFemales: 0,
            countNonBinary: 0,
            countMixed: 4,
        })
        expect(need.total).toBe(4)
        expect(need.fixed).toBe(false)
    })
})
