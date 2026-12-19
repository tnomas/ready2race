import {it, expect} from 'vitest'
import type {EventScheduleDto, EventScheduleSlotDto as Slot} from '@api/types.gen'
import {programWindows, recordedProgramWindows, startedRuns} from './programWindows'

const at = (hhmm: string) => '2027-04-04T' + hhmm + ':00'
const run = (id: string, time: string, durationMinutes?: number) =>
    ({id, startTime: at(time), state: 'WAITING', durationMinutes}) as Slot
const program = {...run('pause', '12:00', 30), state: 'FREE' as const}
const plan = (...slots: Slot[]) => ({slots: [program, ...slots]}) as EventScheduleDto
it('prüft beide Grenzen und schließt direkte Anschlüsse aus', () => {
    const result = programWindows(
        plan(
            run('A', '11:30', 30),
            run('B', '11:59', 2),
            run('C', '12:00'),
            run('D', '12:29'),
            run('E', '12:30', 15),
        ),
    )
    expect(result.current.map(x => x.run.slot.id)).toEqual(['B', 'C', 'D'])
    expect(result.added).toBe(0)
})
it('vergleicht verschobene Programmpunkte mit unveränderten Läufen und umgekehrt', () => {
    const data = plan(run('A', '12:10'), run('B', '13:30'), run('C', '14:00'))
    const rows = [
        {slotId: 'pause', oldStartTime: at('12:00'), newStartTime: at('13:20')},
        {slotId: 'C', oldStartTime: at('14:00'), newStartTime: at('13:40')},
    ]
    const result = programWindows(data, rows)
    expect(result.previous).toBe(1)
    expect(result.added).toBe(2)
    expect(
        result.resolved.map(pair => [pair.run.slot.id, pair.program.slot.id, pair.program.start]),
    ).toEqual([['A', 'pause', Date.parse(at('12:00'))]])
    expect(programWindows(data).resolved).toEqual([])
    expect(result.current.map(x => x.run.slot.id)).toEqual(['B', 'C'])
    expect(programWindows(data).current[0].run.slot.id).toBe('A')
})
it('überspringt ausgefallene, beendete und ungültige Einträge sowie Freilose ohne Fahrt', () => {
    const base = run('test', '12:15')
    expect(
        programWindows(
            plan(
                {...base, state: 'OBSOLETE'},
                {...base, state: 'SKIPPED'},
                {...base, matchFinishedAt: at('12:16')},
                {...base, startTime: '?'},
                {...base, bye: {mustRace: false} as Slot['bye']},
            ),
        ).current,
    ).toEqual([])
})
it('berücksichtigt einen Programmpunkt ohne Dauer und eine Pause über Mitternacht', () => {
    const data = plan(
        {...program, id: 'night', startTime: at('23:50')},
        {...program, id: 'award', durationMinutes: null, startTime: at('14:00')},
        run('A', '13:50', 15),
        {...run('B', '00:01'), startTime: '2027-04-05T00:01:00'},
    )
    expect(programWindows(data).current.map(p => p.program.slot.id)).toEqual(['award', 'night'])
})

const completed = (id: string, start: string, end: string) => ({
    ...run(id, '11:00', 5),
    matchStartedAt: at(start),
    matchFinishedAt: at(end),
})
it('trennt die tatsächliche Durchführung von der Planprüfung und erlaubt direkte Anschlüsse', () => {
    const schedule = plan(
        completed('A', '11:50', '12:00'),
        completed('B', '11:59', '12:01'),
        completed('C', '12:30', '12:35'),
        completed('D', '12:15', '12:20'),
    )
    expect(programWindows(schedule).current).toEqual([])
    const result = recordedProgramWindows(schedule)
    expect(result.current.map(pair => pair.run.slot.id)).toEqual(['B', 'D'])
    expect(result.current[0].run.start).toBe(Date.parse(at('11:59')))
    expect(result.current[0].run.end).toBe(Date.parse(at('12:01')))
})
it('erfindet keine Ist-Zeit bei fehlenden Stempeln, Freilosen und abgesagten Läufen', () => {
    const base = completed('A', '11:50', '12:10')
    const result = recordedProgramWindows(
        plan(
            {...base, matchFinishedAt: null},
            {...base, matchStartedAt: null},
            {...base, state: 'SKIPPED'},
            {...base, bye: {mustRace: false} as Slot['bye']},
            completed('B', '12:15', '12:01'),
            {...base, id: 'C', matchFinishedAt: '?'},
        ),
    )
    expect(result.current).toEqual([])
    expect(result.invalid.map(s => s.id)).toEqual(['B', 'C'])
})
it('prüft Zeitfenster über Mitternacht bis auf die Sekunde', () => {
    const base = {...completed('A', '23:58', '23:59'), matchFinishedAt: '2027-04-05T00:00:01'}
    const item = {...program, startTime: '2027-04-05T00:00:00'}
    expect(recordedProgramWindows(plan(base, item)).current).toHaveLength(1)
})

it('sortiert offene Abweichungen nach Ist-Start und rundet wie die Anzeigetafel', () => {
    const result = startedRuns([
        {...run('early', '12:00'), matchStartedAt: at('11:59')},
        {...run('late', '11:50'), matchStartedAt: '2027-04-04T12:00:30'},
        {...run('ok', '12:00'), matchStartedAt: '2027-04-04T12:00:59'},
        completed('done', '12:00', '12:01'),
        run('waiting', '12:00'),
    ])
    expect(result.deviations.map(d => [d.slot.id, d.kind, d.minutes])).toEqual([
        ['late', 'late', 11],
        ['early', 'early', 1],
    ])
})
it('vergleicht den erfassten Start mit einer verschobenen Pause und lässt den Start fest', () => {
    const slot = {...run('A', '11:40', 10), matchStartedAt: at('11:56')}
    const schedule = plan(slot)
    const result = programWindows(schedule)
    expect(result.current[0].run.start).toBe(Date.parse(at('11:56')))
    expect(result.current[0].run.end).toBe(Date.parse(at('12:06')))
    const preview = programWindows(schedule, [
        {slotId: 'pause', oldStartTime: at('12:00'), newStartTime: at('12:06')},
    ])
    expect(preview.previous).toBe(1)
    expect(preview.current).toHaveLength(0)
    expect(programWindows(plan({...slot, durationMinutes: null})).current).toHaveLength(0)
})
it('verwendet beim ungültigen Ist-Start keine fiktive Planzeit', () => {
    const slot = {...run('A', '12:10', 10), matchStartedAt: '?'}
    expect(startedRuns([slot]).invalid).toEqual([slot])
    expect(programWindows(plan(slot)).current).toHaveLength(0)
})
it('berücksichtigt den Datumswechsel beim Frühstart', () => {
    const slot = {...run('A', '00:01'), matchStartedAt: '2027-04-03T23:59:00'}
    expect(startedRuns([slot]).deviations[0]).toMatchObject({kind: 'early', minutes: 2})
})
