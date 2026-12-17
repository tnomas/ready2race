import {it, expect} from 'vitest'
import type {EventScheduleDto, EventScheduleSlotDto as Slot} from '@api/types.gen'
import {
    operatingPhase,
    inspectPlan,
    inspectShifts,
    rehearsalPlan,
    emergencySheet,
} from './operations'

const time = '2027-04-04T10:00:00'
const slot = (id: string, fields: Partial<Slot> = {}) =>
    ({id, state: 'LINKED', matchId: id, startTime: time, competitionName: id, ...fields}) as Slot
const plan = (...slots: Slot[]) =>
    ({slots, unplannedSetupMatches: []}) as unknown as EventScheduleDto
it('fasst drei parallele Starts zusammen und überspringt Pausen, Absagen und Freilose ohne Fahrt', () => {
    const data = plan(
        slot('1'),
        slot('2', {startTime: time + '.000'}),
        slot('3', {state: 'WAITING'}),
        slot('4', {state: 'FREE'}),
        slot('5', {state: 'SKIPPED'}),
        slot('6', {bye: {mustRace: false} as Slot['bye']}),
        slot('7', {state: 'OBSOLETE'}),
    )
    const check = inspectPlan(data, ['2027-04-04'])
    expect(check.parallel.map(g => g.length)).toEqual([3])
    expect(check.outside).toEqual([])
    expect(check.runs).toHaveLength(3)
})
it('trennt Klärungen, abgeschlossene Läufe, fehlende Uhrzeiten und falsche Tage', () => {
    const data = plan(
        slot('1', {matchClarificationSince: time}),
        slot('2', {matchFinishedAt: time}),
        slot('3', {startTime: '?'}),
    )
    const check = inspectPlan(data, ['2027-04-05'])
    expect(check.clarify).toHaveLength(1)
    expect(check.finished).toBe(1)
    expect(check.invalid).toHaveLength(1)
    expect(check.outside.map(s => s.id)).toEqual(['1'])
    expect(check.parallel).toHaveLength(0)
})
it('hält die Generalprobe vom Original getrennt und druckt keine abgesagten Läufe', () => {
    const data = plan(slot('A'), slot('B', {state: 'SKIPPED'}), slot('Pause', {state: 'FREE'}))
    const copy = rehearsalPlan(data)
    expect(copy).toHaveLength(1)
    copy[0].label = 'Test'
    const sheet = emergencySheet(
        data,
        'Regatta',
        'Zeitplan',
        '10 Uhr',
        new Date(time),
        key => key,
        'Notiz',
    )
    expect(sheet).toContain('   A')
    expect(sheet).toContain('Pause')
    expect(sheet).not.toContain('   B')
    expect(sheet).not.toContain('Test')
})
it('erkennt verschachtelte Schichten, erlaubt nahtlosen Wechsel und zählt Personen eindeutig', () => {
    const shift = (id: string, from: string, to: string, user = 'a') => ({
        id,
        timeFrom: '2027-04-04T' + from + ':00',
        timeTo: '2027-04-04T' + to + ':00',
        assignedUsers: [{id: user, firstname: '', lastname: ''}],
        minUser: 1,
    })
    const a = shift('a', '07', '11')
    const result = inspectShifts([
        shift('c', '09', '10'),
        shift('d', '11', '12'),
        shift('e', '09', '10', 'b'),
        {...a, minUser: 2, assignedUsers: [...a.assignedUsers, ...a.assignedUsers]},
        shift('b', '08', '09'),
    ])
    expect([...result.overlap].sort()).toEqual(['a', 'b', 'c'])
    expect([...result.short]).toEqual(['a'])
})

it('unterscheidet Vorbereitung, Renntag, ausstehende Abschlüsse und Nachbereitung', () => {
    const days = ['2027-04-04']
    const open = plan(slot('1'))
    expect(operatingPhase(open, days, '2027-04-01')).toBe('prepare')
    expect(operatingPhase(open, days, days[0])).toBe('race')
    expect(operatingPhase(open, days, '2027-04-05')).toBe('unfinished')
    expect(operatingPhase(plan(slot('1', {matchFinishedAt: time})), days, '2027-04-05')).toBe(
        'review',
    )
})

it('druckt den Abrufstand mit Zeitfenster und nur für offene Läufe Schreibfelder', () => {
    const data = plan(
        slot('Offen', {state: 'WAITING', matchId: null, durationMinutes: 5}),
        slot('Beendet', {matchFinishedAt: time}),
        slot('Pause', {state: 'FREE', matchId: null}),
    )
    data.unplannedSetupMatches = [
        {
            competitionName: 'Rennen',
            roundName: 'Finale',
            matchName: 'A\nB',
        } as EventScheduleDto['unplannedSetupMatches'][number],
    ]
    const sheet = emergencySheet(
        data,
        'Titel',
        'Info',
        'Stand',
        new Date(time),
        (key, params) => key + (params?.minutes ?? ''),
        'Notiz',
    )
    expect(sheet).toContain('event.schedule.durationValue5')
    expect(sheet).toContain('event.schedule.state.WAITING')
    expect(sheet).toContain('event.schedule.state.FREE')
    expect(sheet.split('Notiz')).toHaveLength(2)
    expect(sheet).toContain('Rennen · Finale · A B')
})
it('sichert Ist-Start und Laufabschluss getrennt von der Planzeit im Notfallplan', () => {
    const data = plan(
        slot('A', {matchStartedAt: '2027-04-04T10:02:00', matchFinishedAt: '2027-04-04T10:10:00'}),
    )
    const sheet = emergencySheet(
        data,
        'Titel',
        'Info',
        'Stand',
        new Date(time),
        (key, params) => key + ' ' + (params?.time ?? ''),
        'Notiz',
    )
    expect(sheet).toContain('operations.actualStamp 2027-04-04 10:02:00')
    expect(sheet).toContain('operations.closedStamp 2027-04-04 10:10:00')
    expect(sheet).not.toContain('Notiz')
})
