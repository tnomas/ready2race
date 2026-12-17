import {it, expect} from 'vitest'
import {planStatus} from './guide'
import type {EventScheduleDto} from '@api/types.gen'

const schedule = (slots: Partial<EventScheduleDto['slots'][number]>[], unplanned: string[] = []) =>
    ({
        slots,
        unplannedSetupMatches: unplanned.map(competitionId => ({competitionId})),
    }) as EventScheduleDto
it('zählt keine Pausen und keine doppelt vorhandenen Wettkämpfe', () => {
    expect(
        planStatus(2, schedule([{}, {setupMatchId: 'm', competitionId: 'a'}], ['a'])).missing,
    ).toBe(1)
})
it('unterscheidet Rundenplanung und Zeitplan', () => {
    expect(planStatus(1, schedule([], ['a']))).toEqual({
        missing: 0,
        hasHeats: true,
        scheduled: false,
    })
    expect(planStatus(1, schedule([{setupMatchId: 'm', competitionId: 'a'}])).scheduled).toBe(true)
})
it('erkennt keinen fertigen Plan ohne Wettkämpfe', () =>
    expect(planStatus(0, schedule([])).hasHeats).toBe(false))

it('fordert für einen beendeten Lauf oder ein Freilos ohne Fahrt keine Startzeit an', () => {
    const data = schedule([], ['a', 'b'])
    data.unplannedSetupMatches[0].matchFinishedAt = '2027-01-01T10:00'
    data.unplannedSetupMatches[1].bye = {mustRace: false} as NonNullable<
        (typeof data.unplannedSetupMatches)[number]['bye']
    >
    expect(planStatus(2, data).scheduled).toBe(true)
    data.unplannedSetupMatches[1].bye.mustRace = true
    expect(planStatus(2, data).scheduled).toBe(false)
})
it('fordert nach einer Absage keine fiktive neue Startzeit an', () => {
    expect(
        planStatus(1, schedule([{state: 'SKIPPED', setupMatchId: 'm', competitionId: 'a'}]))
            .scheduled,
    ).toBe(true)
})
