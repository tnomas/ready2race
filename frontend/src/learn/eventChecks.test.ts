import {expect, it} from 'vitest'
import type {EventScheduleDto} from '@api/types.gen'
import {courseHint, finishedRuns, pendingRuns} from './eventChecks'

it('unterscheidet Start und Ziel von Zwischenzeiten und Anzeigen', () => {
    expect(courseHint([{type: 'ANZEIGE'}, {type: 'SPLIT'}])).toBe('courseBoth')
    expect(courseHint([{type: 'START'}])).toBe('courseFinish')
    expect(courseHint([{type: 'FINISH'}])).toBe('courseStart')
    expect(courseHint([{type: 'START'}, {type: 'FINISH'}])).toBeNull()
})
const run = {
    competitionId: 'c',
    competitionName: 'Sprint',
    roundName: 'Finale',
    matchFinishedAt: '2026-12-17T14:00',
}
const schedule = {
    slots: [
        {...run, matchId: 'a'},
        {...run, matchId: 'a'},
        {...run, matchId: 'b', matchFinishedAt: null},
    ],
    unplannedSetupMatches: [{...run, setupMatchId: 'c'}],
} as unknown as EventScheduleDto
it('prüft auch Läufe ohne Startzeit und trennt gleiche Namen nach Kennung', () => {
    const runs = finishedRuns(schedule)
    expect(runs.map(r => r.id)).toEqual(['a', 'c'])
    expect(
        pendingRuns(
            runs,
            new Map([
                ['a', {finishedAt: '14:00', resultReleasedAt: '14:10'}],
                ['c', {finishedAt: '14:00'}],
            ]),
        ),
    ).toEqual([runs[1]])
})
it('meldet bei einer fehlenden oder zurückgesetzten Durchführung keinen grünen Stand', () => {
    expect(() => pendingRuns(finishedRuns(schedule), new Map())).toThrow()
    expect(() => pendingRuns(finishedRuns(schedule), new Map([['a', {}]]))).toThrow()
})
it('ignoriert einen beendeten Lauf ohne Kennung nicht stillschweigend', () => {
    expect(() =>
        finishedRuns({...schedule, slots: [{...schedule.slots[0], matchId: null}]}),
    ).toThrow()
})
