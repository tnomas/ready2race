import {describe, expect, it} from 'vitest'
import {invitationOutcome} from './acceptInvitationLogic.ts'

describe('invitationOutcome', () => {
    it('Erfolg je Schritt', () => {
        expect(invitationOutcome('accept', undefined)).toBe('Success')
        expect(invitationOutcome('confirm', undefined)).toBe('Confirmed')
    })
    it('409 bei der Annahme: Konto existiert, anmelden und bestätigen', () => {
        expect(invitationOutcome('accept', 409)).toBe('ExistingAccount')
        expect(invitationOutcome('confirm', 409)).toBe('Unexpected')
    })
    it('404 und Rest', () => {
        expect(invitationOutcome('accept', 404)).toBe('NotFound')
        expect(invitationOutcome('confirm', 404)).toBe('NotFound')
        expect(invitationOutcome('confirm', 500)).toBe('Unexpected')
    })
})
