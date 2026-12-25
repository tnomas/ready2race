import {expect, test} from 'vitest'
import type {MyEventMatchDto} from '@api/types.gen'
import {
    simultaneousStarts,
    startInterval,
    personalStarts,
    compareStarts,
    shiftDirection,
} from './personalStarts'
const race = (id: string, startTime: string): MyEventMatchDto => ({
    matchId: id,
    competitionName: id,
    startTime,
    startState: 'SCHEDULED',
    teamMembers: [],
    deregistered: false,
})
const a = race('A', '2026-12-19T10:00:00')
const b = race('B', '2026-12-19T10:12:30')
const out = {...a, deregistered: true}
test('überspringt abgemeldete Boote und behält sie als letzten Hinweis', () => {
    expect(personalStarts([], [out, b], false).highlight).toBe(b)
    expect(personalStarts([], [out], false).highlight).toBe(out)
    expect(personalStarts([a], [b], false)).toMatchObject({highlight: a, live: true, follow: null})
})
test('berechnet Startabstände nach Verschiebungen und erkennt gleiche Zeiten', () => {
    expect(personalStarts([], [a, b], false).follow?.gapSeconds).toBe(750)
    expect(personalStarts([], [a, {...b, startTime: a.startTime}], false).follow?.gapSeconds).toBe(
        0,
    )
})
test('keine Abstände über Nacht, mit alten Daten oder unklaren Zeiten', () => {
    expect(personalStarts([], [a, b], true).follow).toBeNull()
    for (const other of [
        a,
        out,
        {...b, startTime: null},
        {...b, startTime: '?'},
        race('C', '2026-12-20T08:00:00'),
        {...b, actualStartTime: b.startTime},
    ]) {
        expect(personalStarts([], [a, other], false).follow).toBeNull()
    }
})

test('merkt Verschiebungen bis zur Bestätigung und erkennt Rücknahmen nach Umsortierung', () => {
    const first = compareStarts(new Map(), [a, b])
    expect(first.changes).toEqual([])
    const moved = {...a, startTime: '2026-12-20T10:00:00'}
    const second = compareStarts(first.baseline, [b, moved])
    expect(second.changes).toEqual([
        {id: 'A', name: 'A', before: a.startTime, after: moved.startTime},
    ])
    expect(compareStarts(second.baseline, [moved]).changes).toEqual(second.changes)
    expect(compareStarts(second.baseline, [a]).changes).toEqual([])
    expect(compareStarts(new Map(), [moved]).changes).toEqual([])
})
test('vergisst abgemeldete, gestartete und entfallene Läufe und vergleicht nur Laufkennungen', () => {
    const first = compareStarts(new Map(), [a])
    for (const rows of [
        [],
        [out],
        [{...a, actualStartTime: a.startTime}],
        [{...a, startTime: '?'}],
        [{...b, competitionName: a.competitionName}],
    ]) {
        const next = compareStarts(first.baseline, rows)
        expect(next.changes).toEqual([])
        expect(next.baseline.has('A')).toBe(false)
    }
})

test('unterscheidet frühere und spätere Starts auch über Mitternacht', () => {
    const first = '2027-06-01T23:59:50',
        second = '2027-06-02T00:00:10'
    expect(shiftDirection(first, second)).toBe('later')
    expect(shiftDirection(second, first)).toBe('earlier')
})

test('zeigt den Betrag einer Vorverlegung oder Verspätung sekundengenau', () => {
    const units = {hours: 'h', minutes: 'min', seconds: 's'}
    expect(startInterval(-3661, units)).toBe('1 h 1 min 1 s')
    expect(startInterval(45, units)).toBe('45 s')
    expect(startInterval(3600, units)).toBe('1 h')
})

test('warnt auch vor späteren Dreifachstarts, aber nicht bei alten oder abgemeldeten Einträgen', () => {
    const rows = [
        a,
        b,
        b,
        {...out, startTime: b.startTime},
        race('C', b.startTime!),
        race('D', b.startTime!),
        {...race('E', b.startTime!), actualStartTime: b.startTime},
    ]
    expect(simultaneousStarts(rows, false).map(([, runs]) => runs.map(r => r.matchId))).toEqual([
        ['B', 'C', 'D'],
    ])
    expect(simultaneousStarts(rows, true)).toEqual([])
    expect(simultaneousStarts([a, b, b], false)).toEqual([])
})
