import {expect, it} from 'vitest'
import type {EventScheduleDto} from '@api/types.gen'
import {scheduleFocus} from './scheduleFocus'

const schedule = {
    slots: [{id: 'one', setupMatchId: 'first', startTime: '2027-01-03T11:00:00'}],
    unplannedSetupMatches: [{setupMatchId: 'second'}],
} as EventScheduleDto
it('findet inzwischen eingeplante Läufe an ihrem neuen Tag', () => {
    expect(scheduleFocus(schedule, 'match:first')).toEqual({key: 'one', day: '2027-01-03'})
    expect(scheduleFocus(schedule, 'slot:one')).toEqual({key: 'one', day: '2027-01-03'})
})
it('verwechselt die Kennungen von Zeitfenster und Lauf nicht', () => {
    expect(scheduleFocus(schedule, 'slot:second')).toBeNull()
    expect(scheduleFocus(schedule, 'match:one')).toBeNull()
    expect(scheduleFocus(schedule, 'match:second')).toEqual({key: 'match:second', day: 'all'})
    expect(scheduleFocus(schedule, 'slot:removed')).toBeNull()
})
