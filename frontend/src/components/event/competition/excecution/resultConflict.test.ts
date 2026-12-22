import {describe, expect, it} from 'vitest'
import {isResultChanged, standingOf, versionToSend} from './resultConflict.ts'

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

describe('versionToSend', () => {
    const base = {loaded: 'a', fresh: undefined, rejected: undefined, freshConfirmed: false}

    it('schickt ohne Ablehnung die beim Öffnen geladene Kennung', () => {
        expect(versionToSend({...base, conflict: false})).toBe('a')
    })

    it('schickt nach einer Ablehnung die frisch geladene Kennung', () => {
        expect(
            versionToSend({
                conflict: true,
                loaded: 'a',
                fresh: 'b',
                rejected: 'a',
                freshConfirmed: true,
            }),
        ).toBe('b')
    })

    it('bleibt bei der geladenen Kennung, solange der frische Stand fehlt', () => {
        expect(versionToSend({...base, conflict: true, rejected: 'a'})).toBe('a')
    })

    it('speichert ohne Kennung, wenn der Server genau den frisch bestätigten Stand ablehnt', () => {
        expect(
            versionToSend({
                conflict: true,
                loaded: 'a',
                fresh: 'a',
                rejected: 'a',
                freshConfirmed: true,
            }),
        ).toBeUndefined()
    })

    it('nimmt die Notbremse nicht, bevor der Stand nach der Ablehnung neu vom Server kam', () => {
        expect(
            versionToSend({
                conflict: true,
                loaded: 'a',
                fresh: 'a',
                rejected: 'a',
                freshConfirmed: false,
            }),
        ).toBe('a')
    })
})
