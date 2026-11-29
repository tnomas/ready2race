import {describe, expect, it} from 'vitest'
import {formatDueDate} from './eventDetailsLogic.ts'

describe('formatDueDate', () => {
    it('ein Zahlungsziel ist ein reines Datum: ohne Uhrzeit, ohne Verschiebung durch UTC', () => {
        // Befund D-1: „13.12.2026, 01:00“ – das Datum wurde als UTC-Mitternacht gelesen.
        expect(formatDueDate('2026-12-13', 'dd.MM.yyyy')).toBe('13.12.2026')
    })

    it('Jahreswechsel bleibt auf dem Tag', () => {
        expect(formatDueDate('2027-01-01', 'dd.MM.yyyy')).toBe('01.01.2027')
    })
})
