import {it, expect} from 'vitest'
import type {CompetitionMatchDto, EventScheduleDto} from '@api/types.gen'
import {
    sameCheckSchedule,
    previewMatches,
    compareShift,
    startsForCheck,
    startConflicts,
} from './startConflicts'
const start = (id: string, min: number, person = 'a') => ({
    id,
    time: min * 60000,
    label: id,
    people: [{id: person, name: 'Anna'}],
})
it('nutzt die Personenkennung und erlaubt exakt den gewählten Abstand', () => {
    expect(startConflicts([start('1', 0), start('2', 15), start('3', 0, 'b')], 15)).toEqual([])
    expect(startConflicts([start('1', 0), start('2', 0)], 0)).toHaveLength(1)
})
it('ermittelt alle Paare unabhängig von der Eingabereihenfolge', () => {
    expect(
        startConflicts([start('c', 10), start('a', 0), start('b', 5)], 15).map(c => c.gap),
    ).toEqual([5, 5, 10])
})
it('überspringt abgemeldete Boote und zählt unbekannte Besetzungen und geänderte Zeiten', () => {
    const startTime = '2027-01-01T10:00:00'
    const schedule = {
        slots: ['a', 'b', 'c'].map(id => ({id, matchId: id, state: 'LINKED', startTime})),
    } as EventScheduleDto
    const team = {
        namedParticipants: [{participants: [{participantId: 'p', firstName: 'A', lastName: 'B'}]}],
    }
    const match = {
        startTime,
        teams: [team, {...team, deregistered: true}],
    } as unknown as CompetitionMatchDto
    const {starts, unavailable} = startsForCheck(
        schedule,
        new Map([
            ['a', match],
            ['b', {...match, startTime: '2027-01-01T10:01:00'}],
        ]),
    )
    expect(unavailable).toBe(2)
    expect(starts[0].people).toEqual([{id: 'p', name: 'A B'}])
})

it('vergleicht Verschiebungen auch mit unverschobenen Läufen und verändert den Ausgangsplan nicht', () => {
    const entries = [start('a', 0), start('b', 18), start('c', 25)]
    const report = compareShift(
        entries,
        [
            {
                slotId: 'b',
                oldStartTime: new Date(18 * 60000).toISOString(),
                newStartTime: new Date(5 * 60000).toISOString(),
            },
        ],
        10,
    )
    expect(report.previous).toBe(1)
    expect(report.added).toBe(1)
    expect(report.current.map(c => c.after.id)).toEqual(['b'])
    expect(entries[1].time).toBe(18 * 60000)
})

it('berechnet Einzelstarts nach Startnummer auch mit Lücken und Abmeldungen', () => {
    const startTime = '2027-04-04T10:00:00'
    const schedule = {
        slots: [{id: 'slot', matchId: 'race', state: 'LINKED', startTime, durationMinutes: 5}],
    } as EventScheduleDto
    const team = (startNumber: number, deregistered = false) => ({
        startNumber,
        deregistered,
        namedParticipants: [
            {participants: [{participantId: String(startNumber), firstName: 'A', lastName: 'B'}]},
        ],
    })
    const match = {
        startTime,
        startTimeOffset: 45,
        teams: [team(99), team(1, true), team(7)],
    } as unknown as CompetitionMatchDto
    const {starts, checked} = startsForCheck(schedule, new Map([['race', match]]))
    expect(checked).toBe(1)
    expect(starts.map(s => s.time - Date.parse(startTime))).toEqual([0, 45000])
    expect(starts[1].end).toBe(Date.parse(startTime) + 300000)
    expect(starts[1].people[0].id).toBe('99')
})
it('erhält den Einzelstartversatz und das Ende des Zeitfensters beim Verschieben', () => {
    const shifted = {...start('a', 1), offsetMs: 60000, end: 300000}
    const report = compareShift(
        [shifted, start('b', 14)],
        [
            {
                slotId: 'a',
                oldStartTime: new Date(0).toISOString(),
                newStartTime: new Date(600000).toISOString(),
            },
        ],
        2,
    )
    expect(report.added).toBe(1)
    expect(report.current[0]).toMatchObject({gap: 3, overlaps: true, before: {end: 900000}})
    expect(shifted.end).toBe(300000)
})
it('findet verschachtelte Zeitfenster und erlaubt nahtlosen Wechsel', () => {
    const conflicts = startConflicts(
        [{...start('a', 0), end: 20 * 60000}, start('b', 5), start('c', 10), start('d', 20)],
        0,
    )
    expect(conflicts.map(c => c.after.id)).toEqual(['b', 'c'])
})

it('erkennt Starts ab dem Ende des Zeitfensters auch ohne bekannte Besetzung', () => {
    const startTime = '2027-01-02T10:00:00'
    const schedule = {
        slots: [{id: 'slot', matchId: 'm', state: 'LINKED', startTime, durationMinutes: 1}],
    } as EventScheduleDto
    const match = {
        startTime,
        startTimeOffset: 30,
        teams: [2, 4, 8, 9, 10].map(startNumber => ({
            startNumber,
            deregistered: startNumber === 4,
            namedParticipants: [],
        })),
    } as unknown as CompetitionMatchDto
    const {outside, unavailable, missingDuration} = startsForCheck(
        schedule,
        new Map([['m', match]]),
    )
    expect(outside.map(r => [r.startNumber, r.offsetMs])).toEqual([
        [9, 60000],
        [10, 90000],
    ])
    expect(unavailable).toBe(1)
    expect(missingDuration).toEqual([])
})
it('kennzeichnet unbekannte Dauer auch bei noch nicht angelegten Läufen', () => {
    const schedule = {
        slots: [null, 0, 10].map((durationMinutes, i) => ({
            id: String(i),
            durationMinutes,
            state: 'WAITING',
            startTime: '2027-01-01T10:00:00',
        })),
    } as EventScheduleDto
    const result = startsForCheck(schedule, new Map())
    expect(result.missingDuration.map(r => r.id)).toEqual(['0', '1'])
    expect(result.outside).toEqual([])
})

const planned = '2027-01-02T10:00:00'
const actual = '2027-01-02T10:08:00'
const running = {
    slots: [
        {
            id: 'slot',
            matchId: 'm',
            state: 'LINKED',
            startTime: planned,
            matchStartedAt: actual,
            durationMinutes: 5,
        },
    ],
} as EventScheduleDto
const race = {
    startTime: planned,
    startedAt: actual + '.000',
    startTimeOffset: 45,
    teams: [
        {startNumber: 1, namedParticipants: []},
        {
            startNumber: 8,
            namedParticipants: [
                {participants: [{participantId: 'a', firstName: 'A', lastName: 'B'}]},
            ],
        },
    ],
} as unknown as CompetitionMatchDto
it('berechnet den Einzelstart und das geschätzte Ende ab Ist-Start und hält beides fest', () => {
    const {starts} = startsForCheck(running, new Map([['m', race]]))
    expect(starts[0]).toMatchObject({
        recorded: true,
        time: Date.parse(actual) + 45000,
        end: Date.parse(actual) + 300000,
    })
    const entries = [...starts, {...start('b', 0), time: Date.parse(actual) + 20 * 60000}]
    const report = compareShift(
        entries,
        [
            {slotId: 'slot', oldStartTime: planned, newStartTime: '2027-01-02T11:00:00'},
            {slotId: 'b', oldStartTime: '2027-01-02T10:28:00', newStartTime: '2027-01-02T10:12:00'},
        ],
        1,
    )
    expect(report.current[0]).toMatchObject({
        isNew: true,
        gap: 3.25,
        overlaps: true,
        before: {time: Date.parse(actual) + 45000},
    })
})
it('verwirft widersprüchliche Zeitstempel ohne Rückfall auf Planzeiten', () => {
    for (const patch of [{startedAt: undefined}, {startedAt: planned}, {finishedAt: actual}]) {
        const result = startsForCheck(running, new Map([['m', {...race, ...patch}]]))
        expect(result.starts).toHaveLength(0)
        expect(result.changed.map(s => s.id)).toEqual(['slot'])
    }
})
it('erkennt zwischenzeitliche Starts und toleriert unveränderte Vorschauzeilen', () => {
    const row = {slotId: 'slot', oldStartTime: planned, newStartTime: actual}
    expect(previewMatches(running, [row])).toBe(false)
    expect(previewMatches(running, [{...row, newStartTime: planned}])).toBe(true)
    expect(previewMatches(running, [{...row, slotId: 'missing'}])).toBe(false)
    expect(previewMatches(running, [{...row, newStartTime: '?'}])).toBe(false)
})
it('trennt neue und gelöste Paare und zeigt den bisherigen Abstand trotz Reihenfolgewechsel', () => {
    const result = compareShift(
        [start('a', 0), start('b', 8), start('c', 15)],
        [
            {
                slotId: 'b',
                oldStartTime: new Date(480000).toISOString(),
                newStartTime: new Date(-120000).toISOString(),
            },
        ],
        10,
    )
    expect(result.current[0]).toMatchObject({isNew: false, gap: 2, previousGap: 8})
    expect(result.resolved[0]).toMatchObject({before: {id: 'b'}, after: {id: 'c'}})
})
it('meldet engere Abstände und neue Überschneidungen bestehender Paare nur einmal', () => {
    const shift = (min: number) =>
        compareShift(
            [{...start('a', 0), end: 5 * 60000}, start('b', 8)],
            [
                {
                    slotId: 'b',
                    oldStartTime: new Date(8 * 60000).toISOString(),
                    newStartTime: new Date(min * 60000).toISOString(),
                },
            ],
            10,
        )
    expect(shift(3)).toMatchObject({
        changedRisk: 1,
        added: 0,
        current: [{shorter: true, newCollision: true}],
    })
    expect(shift(5)).toMatchObject({
        changedRisk: 1,
        current: [{shorter: true, newCollision: false}],
    })
    expect(shift(9).changedRisk).toBe(0)
    expect(shift(10).resolved).toHaveLength(1)
})
it('erkennt beim Reihenfolgewechsel eine neue Überschneidung trotz größeren Abstands', () => {
    const result = compareShift(
        [start('a', 0), {...start('b', 3), end: 13 * 60000}],
        [
            {
                slotId: 'a',
                oldStartTime: new Date(0).toISOString(),
                newStartTime: new Date(9 * 60000).toISOString(),
            },
        ],
        10,
    )
    expect(result.current[0]).toMatchObject({
        gap: 6,
        newCollision: true,
        shorter: false,
        changedRisk: true,
    })
})

it('erkennt geänderte Zeitfenster und ignoriert reine Sortierung beim Nachladen', () => {
    const first = running.slots[0],
        second = {...first, id: 'pause', state: 'FREE' as const, durationMinutes: 5}
    const data = {...running, slots: [first, second]}
    expect(sameCheckSchedule(data, {...data, slots: [second, first]})).toBe(true)
    expect(
        sameCheckSchedule(data, {...data, slots: [first, {...second, durationMinutes: 10}]}),
    ).toBe(false)
    expect(sameCheckSchedule(data, {...data, slots: [first, first]})).toBe(false)
    expect(sameCheckSchedule(data, running)).toBe(false)
    const row = {slotId: first.id, oldStartTime: planned, newStartTime: planned}
    expect(previewMatches(running, [row, row])).toBe(false)
})
