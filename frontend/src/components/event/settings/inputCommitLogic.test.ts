import {describe, expect, it} from 'vitest'
import {commitDecision} from './inputCommitLogic.ts'

describe('commitDecision', () => {
    it('schreibt nichts, wenn das Feld unverändert verlassen wird', () => {
        expect(commitDecision('CRF26', 'CRF26', 'blur')).toBe('none')
        expect(commitDecision('CRF26', 'CRF26', 'enter')).toBe('none')
        expect(commitDecision('', '', 'blur')).toBe('none')
    })

    it('speichert einen geänderten Wert beim Verlassen und mit Enter', () => {
        expect(commitDecision('CRF27', 'CRF26', 'blur')).toBe('save')
        expect(commitDecision('CRF27', 'CRF26', 'enter')).toBe('save')
        expect(commitDecision('', 'CRF26', 'blur')).toBe('save')
    })

    it('verwirft mit Esc, geändert oder nicht', () => {
        expect(commitDecision('CRF27', 'CRF26', 'escape')).toBe('reset')
        expect(commitDecision('CRF26', 'CRF26', 'escape')).toBe('reset')
    })

    it('zählt nur Leerraum am Rand nicht als Änderung', () => {
        expect(commitDecision(' CRF26 ', 'CRF26', 'blur')).toBe('none')
        expect(commitDecision('CRF26\n', 'CRF26', 'enter')).toBe('none')
    })
})
