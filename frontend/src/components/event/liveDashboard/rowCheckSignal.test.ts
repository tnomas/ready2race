import {describe, expect, it} from 'vitest'
import {rowCheckSignal} from './rowCheckSignal.ts'

describe('rowCheckSignal', () => {
    it('offene Bedingung: eigenes Zeichen', () => {
        expect(rowCheckSignal({severity: 'CRITICAL', requirementSeverity: 'CRITICAL'})).toEqual({
            kind: 'requirement',
            severity: 'CRITICAL',
        })
    })

    it('nur Arena oder Rechnung: das bisherige Zeichen', () => {
        expect(rowCheckSignal({severity: 'CRITICAL', requirementSeverity: 'OK'}).kind).toBe('other')
        expect(rowCheckSignal({severity: 'CRITICAL'}).kind).toBe('other')
    })
})
