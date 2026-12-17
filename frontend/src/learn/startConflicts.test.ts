import {it, expect} from 'vitest'
import type {CompetitionMatchDto, EventScheduleDto} from '@api/types.gen'
import {compareShift, startsForCheck, startConflicts} from './startConflicts'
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
