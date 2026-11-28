import {describe, expect, it} from 'vitest'
import {
    isShortNameValid,
    organizerEntryPath,
    organizerFieldProblem,
    organizerFieldRequest,
    organizerFormOf,
    organizerRequestOf,
} from './organizerSettingsLogic.ts'

describe('organizerSettingsLogic', () => {
    it('Kurzadresse wie der Server: klein, Ziffern, Bindestriche nur innen', () => {
        expect(isShortNameValid('rc-kiel-2')).toBe(true)
        for (const bad of ['', 'RC', 'rc kiel', '-rc', 'rc-', 'rä', 'a'.repeat(61)]) {
            expect(isShortNameValid(bad)).toBe(false)
        }
    })

    it('Einstiegsadresse', () => {
        expect(organizerEntryPath('rc-kiel')).toBe('/o/rc-kiel')
    })

    it('leere Absenderfelder fallen auf die Installation zurück', () => {
        const form = organizerFormOf({id: 'x', name: ' RC ', shortName: 'rc'})
        expect(form.mailSenderName).toBe('')
        expect(organizerRequestOf({...form, mailReplyTo: '  '})).toEqual({
            name: 'RC',
            shortName: 'rc',
            mailSenderName: undefined,
            mailReplyTo: undefined,
        })
    })

    it('ein Feld allein: Kurzadresse und Name werden vor dem Schreiben geprüft', () => {
        expect(organizerFieldProblem('shortName', 'RC Kiel')).toBe('shortNameInvalid')
        expect(organizerFieldProblem('shortName', 'rc-kiel')).toBeNull()
        expect(organizerFieldProblem('name', '   ')).toBe('nameRequired')
        expect(organizerFieldProblem('name', 'RC Kiel')).toBeNull()
        expect(organizerFieldProblem('mailSenderName', '')).toBeNull()
        expect(organizerFieldProblem('mailReplyTo', '')).toBeNull()
    })

    it('ein Feld allein schreibt den ganzen Stand mit genau diesem Feld geändert', () => {
        const stored = {
            id: 'x',
            name: 'RC Kiel',
            shortName: 'rc-kiel',
            mailSenderName: 'Regatta Kiel',
            mailReplyTo: 'buero@test.invalid',
        }
        expect(organizerFieldRequest(stored, 'shortName', ' kiel ')).toEqual({
            name: 'RC Kiel',
            shortName: 'kiel',
            mailSenderName: 'Regatta Kiel',
            mailReplyTo: 'buero@test.invalid',
        })
        // Geleert heißt: wieder der Absender der Installation, die anderen Felder bleiben.
        expect(organizerFieldRequest(stored, 'mailSenderName', '')).toEqual({
            name: 'RC Kiel',
            shortName: 'rc-kiel',
            mailSenderName: undefined,
            mailReplyTo: 'buero@test.invalid',
        })
    })
})
