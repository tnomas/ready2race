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
