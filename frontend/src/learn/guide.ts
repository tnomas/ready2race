import {openUnplanned} from './operations'
import type {EventScheduleDto} from '@api/types.gen'

export function planStatus(total: number, schedule: EventScheduleDto) {
    // Ein abgesagter Lauf bleibt Teil der Rundenplanung, benötigt aber keine neue Uhrzeit.
    const scheduled = schedule.slots.flatMap(slot =>
        slot.setupMatchId && slot.competitionId ? [slot.competitionId] : [],
    )
    const unplanned = schedule.unplannedSetupMatches
    const covered = new Set([...scheduled, ...unplanned.map(match => match.competitionId)]).size
    return {
        missing: Math.max(0, total - covered),
        hasHeats: total > 0 && covered === total,
        scheduled: total > 0 && covered === total && openUnplanned(schedule).length === 0,
    }
}

export type PreparationStepId =
    | 'days'
    | 'races'
    | 'rounds'
    | 'period'
    | 'publish'
    | 'numbers'
    | 'schedule'
    | 'timing'

/** Was die Vorbereitung über die Veranstaltung wissen muss; `undefined`/`null` heißt „noch nicht geladen“. */
export type PreparationFacts = {
    days: number
    competitions: number | undefined
    plan: ReturnType<typeof planStatus> | null
    registrationAvailableFrom?: string
    registrationAvailableTo?: string
    published: boolean
    registrationsFinalized: boolean
    /** Eine Testveranstaltung wird nie veröffentlicht (ADR-0135): der Schritt entfällt. */
    test?: boolean
    timingSystem?: string | null
}

/** Welche Schritte jemand selbst erledigen kann; nur die stehen in seiner Liste. */
export type PreparationRights = {
    setup: boolean
    planning: boolean
    registration: boolean
    readRegistration: boolean
    execution: boolean
    timing: boolean
}

export type PreparationStep = {id: PreparationStepId; done: boolean; missing?: number}

/**
 * Die Schritte bis zum Regattatag in ihrer Reihenfolge – die eine Liste für den Weg auf der
 * Startseite und den Veranstaltungscheck. Wer einen Schritt nicht ausführen darf, sieht ihn nicht.
 */
export function preparationSteps(
    facts: PreparationFacts,
    rights: PreparationRights,
): PreparationStep[] {
    const steps: PreparationStep[] = []
    if (rights.setup) steps.push({id: 'days', done: facts.days > 0})
    if (rights.planning) {
        steps.push({id: 'races', done: !!facts.competitions})
        steps.push({
            id: 'rounds',
            done: !!facts.plan?.hasHeats,
            missing: facts.plan?.missing || undefined,
        })
    }
    if (rights.registration)
        steps.push({
            id: 'period',
            done:
                !!facts.registrationAvailableFrom &&
                !!facts.registrationAvailableTo &&
                Date.parse(facts.registrationAvailableFrom) <
                    Date.parse(facts.registrationAvailableTo),
        })
    if (rights.setup && !facts.test) steps.push({id: 'publish', done: facts.published})
    if (rights.registration && rights.readRegistration)
        steps.push({id: 'numbers', done: facts.registrationsFinalized})
    if (rights.execution) steps.push({id: 'schedule', done: !!facts.plan?.scheduled})
    if (rights.timing) steps.push({id: 'timing', done: !!facts.timingSystem})
    return steps
}

/** Der nächste offene Schritt; `null`, wenn alles erledigt ist oder niemand etwas zu tun hat. */
export const nextPreparationStep = (steps: PreparationStep[]): PreparationStep | null =>
    steps.find(step => !step.done) ?? null
