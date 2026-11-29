import {describe, expect, it} from 'vitest'
import {existingShift} from './shiftDialogLogic.ts'

describe('existingShift', () => {
    it('eine Vorbelegung ohne Kennung ist eine neue Schicht, kein Bearbeiten', () => {
        // Befund D-8: „Schicht anlegen“ hieß „Schicht bearbeiten“ und meldete „Schicht aktualisiert“.
        expect(existingShift({id: '', timeFrom: '2026-11-29T10:00:00'})).toBeUndefined()
        expect(existingShift(undefined)).toBeUndefined()
    })

    it('eine gespeicherte Schicht wird bearbeitet', () => {
        const shift = {id: 'a', timeFrom: '2026-11-29T10:00:00'}
        expect(existingShift(shift)).toBe(shift)
    })
})
