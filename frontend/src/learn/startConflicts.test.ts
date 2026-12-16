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
