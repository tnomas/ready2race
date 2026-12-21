import {describe, expect, it} from 'vitest'
import {OfficialTimeDto, TimingTeamDto} from '@api/types.gen.ts'
import {
    formatClock,
    groupByMatch,
    manualStartProblem,
    missingStart,
    parseClockOnDay,
    ResultRowLike,
} from './manualStart.ts'

const team = (id: string, match: string | undefined, startNumber: number): TimingTeamDto => ({
    competitionMatchTeam: id,
    startNumber,
    participantNames: [],
    matchPhase: 'OPEN',
    competitionName: 'M1x',
    matchName: match === undefined ? undefined : `Lauf ${match}`,
    competitionMatch: match,
})

const official = (id: string, part: Partial<OfficialTimeDto>): OfficialTimeDto =>
    ({
        competitionMatchTeam: id,
        penaltyMillis: 0,
        resultStatus: 'NONE',
        dirty: false,
        ...part,
    }) as OfficialTimeDto

const row = (
    id: string,
    match: string | undefined,
    startNumber: number,
    part?: Partial<OfficialTimeDto>,
): ResultRowLike => ({
    competitionMatchTeam: id,
    team: team(id, match, startNumber),
    official: part === undefined ? undefined : official(id, part),
})

describe('groupByMatch', () => {
    it('bündelt nach Lauf-Kennung, nicht nach Namen, und sortiert nach Startnummer', () => {
        const groups = groupByMatch([row('a', 'm1', 3), row('b', 'm2', 1), row('c', 'm1', 1)])
        expect(groups.map(group => group.matchId)).toEqual(['m1', 'm2'])
        expect(groups[0].rows.map(entry => entry.competitionMatchTeam)).toEqual(['c', 'a'])
    })

    it('stellt Boote ohne Lauf ans Ende', () => {
        const orphan: ResultRowLike = {
            competitionMatchTeam: 'x',
            team: undefined,
            official: undefined,
        }
        const groups = groupByMatch([orphan, row('a', 'm1', 1)])
        expect(groups.map(group => group.matchId)).toEqual(['m1', null])
    })
})

describe('missingStart', () => {
    it('zählt Boote im Ziel ohne Start und nennt die früheste Zielzeit', () => {
        const result = missingStart([
            row('a', 'm', 1, {finishMillis: 5000}),
            row('b', 'm', 2, {finishMillis: 4000}),
            row('c', 'm', 3, {}),
        ])
        expect(result).toEqual({
            withoutStart: 3,
            finishedWithoutStart: 2,
            earliestFinishMillis: 4000,
        })
    })

    it('ein Lauf mit Start braucht nichts, DNS zählt nicht', () => {
        const result = missingStart([
            row('a', 'm', 1, {startMillis: 1000, finishMillis: 5000}),
            row('b', 'm', 2, {resultStatus: 'DNS'}),
        ])
        expect(result.withoutStart).toBe(0)
        expect(result.finishedWithoutStart).toBe(0)
    })
})

describe('parseClockOnDay', () => {
    const day = new Date(2026, 11, 22, 9, 0, 0).getTime()

    it('liest Zehntel, Hundertstel und Tausendstel, Punkt oder Komma', () => {
        const base = new Date(2026, 11, 22, 14, 3, 27).getTime()
        expect(parseClockOnDay('14:03:27', day)).toBe(base)
        expect(parseClockOnDay('14:03:27.4', day)).toBe(base + 400)
        expect(parseClockOnDay('14:03:27,45', day)).toBe(base + 450)
        expect(parseClockOnDay(' 14:03:27.456 ', day)).toBe(base + 456)
    })

    it('weist ab, was keine Uhrzeit ist', () => {
        expect(parseClockOnDay('14:03', day)).toBeNull()
        expect(parseClockOnDay('24:00:00', day)).toBeNull()
        expect(parseClockOnDay('14:61:00', day)).toBeNull()
        expect(parseClockOnDay('', day)).toBeNull()
    })

    it('formatClock und parseClockOnDay passen auf Hundertstel zusammen', () => {
        const millis = new Date(2026, 11, 22, 8, 5, 9, 470).getTime()
        expect(formatClock(millis)).toBe('08:05:09.47')
        expect(parseClockOnDay(formatClock(millis), day)).toBe(millis)
    })
})

describe('manualStartProblem', () => {
    it('nennt, was nicht stimmt', () => {
        expect(manualStartProblem(null, 100, undefined)).toBe('INVALID')
        expect(manualStartProblem(200, 100, undefined)).toBe('IN_FUTURE')
        expect(manualStartProblem(90, 100, 80)).toBe('AFTER_FINISH')
        expect(manualStartProblem(50, 100, 80)).toBeNull()
    })
})
