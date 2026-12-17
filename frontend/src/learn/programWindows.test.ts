import {it, expect} from 'vitest'
import type {EventScheduleDto, EventScheduleSlotDto as Slot} from '@api/types.gen'
import {programWindows} from './programWindows'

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
