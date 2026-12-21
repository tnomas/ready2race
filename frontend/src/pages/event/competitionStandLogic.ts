import {CompetitionTab} from '@components/event/competition/common.ts'

/**
 * Stand eines Wettkampfs im Reiter „Allgemein“: ein Satz zum Zustand und der eine nächste Schritt.
 * Die Reihenfolge folgt dem Weg eines Wettkampfs – einrichten, Meldungen, fixieren, Runden,
 * Durchführung. Wer den Zielreiter nicht sieht, bekommt den Satz ohne Schritt.
 */
export type CompetitionStandFacts = {
    challengeEvent: boolean
    /** Die Teamzusammensetzung nennt mindestens einen Platz im Boot. */
    hasTeamComposition: boolean
    /** Zugeordnete Veranstaltungstage; `null`, solange sie laden. */
    assignedDays: number | null
    registrations: number
    registrationsFinalized: boolean
    roundsExisting: boolean
}

export type CompetitionStandId =
    | 'noComposition'
    | 'noDay'
    | 'noRegistrations'
    | 'notFinalized'
    | 'noRounds'
    | 'rounds'

export type CompetitionStand = {
    id: CompetitionStandId
    /** Ob der Zustand etwas verlangt (`todo`) oder nur berichtet (`info`). */
    tone: 'todo' | 'info'
    /** Wohin der nächste Schritt führt; `null` = es gibt hier nichts zu tun. */
    target:
        | {kind: 'edit'}
        | {kind: 'tab'; tab: CompetitionTab}
        | {kind: 'eventRegistrations'}
        | null
}

export function competitionStand(
    facts: CompetitionStandFacts,
    can: {edit: boolean; finalize: boolean; visibleTabs: readonly CompetitionTab[]},
): CompetitionStand | null {
    if (facts.challengeEvent) return null
    const tab = (tab: CompetitionTab): CompetitionStand['target'] =>
        can.visibleTabs.includes(tab) ? {kind: 'tab', tab} : null

    if (facts.roundsExisting) return {id: 'rounds', tone: 'info', target: tab('execution')}
    // Mit Meldungen ist die fehlende Zusammensetzung kein Hindernis mehr (Altbestand, Import).
    if (!facts.hasTeamComposition && facts.registrations === 0)
        return {id: 'noComposition', tone: 'todo', target: can.edit ? {kind: 'edit'} : null}
    if (facts.assignedDays === 0) return {id: 'noDay', tone: 'todo', target: null}
    if (facts.registrations === 0)
        return {id: 'noRegistrations', tone: 'info', target: tab('registrations')}
    if (!facts.registrationsFinalized)
        return {
            id: 'notFinalized',
            tone: 'todo',
            target: can.finalize ? {kind: 'eventRegistrations'} : null,
        }
    return {id: 'noRounds', tone: 'todo', target: tab('execution')}
}
