import {describe, expect, it} from 'vitest'
import {isResultChanged, standingOf} from './resultConflict.ts'

describe('isResultChanged', () => {
    it('erkennt nur den Fehlercode des veralteten Stands', () => {
        expect(isResultChanged({message: 'x', errorCode: 'EXECUTION_MATCH_RESULT_CHANGED'})).toBe(
            true,
        )
        expect(isResultChanged({message: 'x', errorCode: 'EXECUTION_MATCH_RESULTS_LOCKED'})).toBe(
            false,
        )
        expect(isResultChanged(undefined)).toBe(false)
        expect(isResultChanged('EXECUTION_MATCH_RESULT_CHANGED')).toBe(false)
    })
})

describe('standingOf', () => {
    it('nennt je Boot Platz und Zeit oder den Grund, nach Startnummer, ohne Abgemeldete', () => {
        const rows = standingOf([
            {startNumber: 3, failed: true, failedReason: 'DNF', deregistered: false, place: 3},
            {startNumber: 1, failed: false, place: 1, timeString: '3:30.0', deregistered: false},
            {startNumber: 2, failed: false, deregistered: true},
            {startNumber: 4, failed: false, deregistered: false},
        ])
        expect(rows).toEqual([
            {startNumber: 1, place: 1, time: '3:30.0', failedReason: undefined, failed: false},
            {startNumber: 3, place: undefined, time: undefined, failedReason: 'DNF', failed: true},
            {
                startNumber: 4,
                place: undefined,
                time: undefined,
                failedReason: undefined,
                failed: false,
            },
        ])
    })
})
