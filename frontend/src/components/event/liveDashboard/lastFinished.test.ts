import {describe, expect, it} from 'vitest'
import {
    blockedReason,
    current,
    FinishedEntry,
    KEEP_MILLIS,
    withBlocked,
    withFinished,
    withoutFinished,
} from './lastFinished.ts'

const entry = (matchId: string, finishedAtMillis: number): FinishedEntry => ({
    matchId,
    label: matchId,
    finishedAtMillis,
})

describe('lastFinished', () => {
    it('stellt den eben beendeten Lauf nach vorn und behält höchstens drei', () => {
        let entries: FinishedEntry[] = []
        for (const [index, id] of ['a', 'b', 'c', 'd'].entries()) {
            entries = withFinished(entries, entry(id, 1000 + index), 2000)
        }
        expect(entries.map(e => e.matchId)).toEqual(['d', 'c', 'b'])
    })

    it('führt einen Lauf nicht doppelt, wenn er erneut beendet wird', () => {
        const entries = withFinished([entry('a', 1000), entry('b', 900)], entry('b', 1100), 2000)
        expect(entries.map(e => e.matchId)).toEqual(['b', 'a'])
    })

    it('lässt nach einer halben Stunde los', () => {
        expect(current([entry('a', 0)], KEEP_MILLIS - 1)).toHaveLength(1)
        expect(current([entry('a', 0)], KEEP_MILLIS)).toHaveLength(0)
    })

    it('merkt sich die Ablehnung am Eintrag und entfernt geöffnete Läufe', () => {
        const blocked = withBlocked([entry('a', 1), entry('b', 2)], 'a', 'NEXT_ROUND')
        expect(blocked.find(e => e.matchId === 'a')?.blocked).toBe('NEXT_ROUND')
        expect(withoutFinished(blocked, 'a').map(e => e.matchId)).toEqual(['b'])
    })

    it('übersetzt nur die beiden dauerhaften Ablehnungen', () => {
        expect(blockedReason('EXECUTION_MATCH_RESULTS_LOCKED')).toBe('NEXT_ROUND')
        expect(blockedReason('LIVE_DASHBOARD_FINISH_RESERVED_FOR_OFFICE')).toBe('OFFICE')
        expect(blockedReason('SOMETHING_ELSE')).toBeUndefined()
        expect(blockedReason(undefined)).toBeUndefined()
    })
})
