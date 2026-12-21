import {describe, it, expect} from 'vitest'
import {nextPreparationStep, planStatus, preparationSteps, type PreparationFacts} from './guide'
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

describe('preparationSteps', () => {
    const all = {
        setup: true,
        planning: true,
        registration: true,
        readRegistration: true,
        execution: true,
        timing: true,
    }
    const fresh: PreparationFacts = {
        days: 0,
        competitions: 0,
        plan: null,
        published: false,
        registrationsFinalized: false,
        timingSystem: null,
    }

    it('führt die Leitung in fester Reihenfolge von den Tagen bis zur Zeitnahme', () => {
        expect(preparationSteps(fresh, all).map(s => s.id)).toEqual([
            'days',
            'races',
            'rounds',
            'period',
            'publish',
            'numbers',
            'schedule',
            'timing',
        ])
        expect(nextPreparationStep(preparationSteps(fresh, all))?.id).toBe('days')
    })

    it('zeigt nur, was jemand selbst erledigen kann', () => {
        const office = {...all, setup: false, planning: false, execution: false, timing: false}
        expect(preparationSteps(fresh, office).map(s => s.id)).toEqual(['period', 'numbers'])
        const none = {
            setup: false,
            planning: false,
            registration: false,
            readRegistration: false,
            execution: false,
            timing: false,
        }
        expect(preparationSteps(fresh, none)).toEqual([])
        expect(nextPreparationStep([])).toBeNull()
    })

    it('verlangt von einer Testveranstaltung keine Veröffentlichung', () => {
        expect(preparationSteps({...fresh, test: true}, all).map(s => s.id)).not.toContain(
            'publish',
        )
    })

    it('hakt die Meldefrist nur ab, wenn das Ende nach dem Beginn liegt', () => {
        const period = (from?: string, to?: string) =>
            preparationSteps(
                {...fresh, registrationAvailableFrom: from, registrationAvailableTo: to},
                all,
            ).find(s => s.id === 'period')?.done
        expect(period('2027-05-01T08:00', '2027-06-01T08:00')).toBe(true)
        expect(period('2027-06-01T08:00', '2027-05-01T08:00')).toBe(false)
        expect(period('2027-05-01T08:00')).toBe(false)
    })

    it('nennt, wie vielen Wettkämpfen noch Läufe fehlen, und springt zum nächsten offenen Schritt', () => {
        const steps = preparationSteps(
            {
                ...fresh,
                days: 2,
                competitions: 3,
                plan: {missing: 2, hasHeats: false, scheduled: false},
            },
            all,
        )
        expect(steps.find(s => s.id === 'rounds')).toEqual({id: 'rounds', done: false, missing: 2})
        expect(nextPreparationStep(steps)?.id).toBe('rounds')
    })

    it('ist fertig, wenn jeder Schritt erledigt ist', () => {
        const steps = preparationSteps(
            {
                days: 1,
                competitions: 1,
                plan: {missing: 0, hasHeats: true, scheduled: true},
                registrationAvailableFrom: '2027-05-01T08:00',
                registrationAvailableTo: '2027-06-01T08:00',
                published: true,
                registrationsFinalized: true,
                timingSystem: 'INTERN',
            },
            all,
        )
        expect(steps.every(s => s.done)).toBe(true)
        expect(nextPreparationStep(steps)).toBeNull()
    })
})
