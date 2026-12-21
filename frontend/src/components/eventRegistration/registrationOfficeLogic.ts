import {OpenForRegistrationType} from '@api/types.gen.ts'

/**
 * Was an einer Meldung noch geht – eine Stelle für alle Sichten, die eine Meldung zeigen
 * (gemeldet am 19.12.2026: anlegbar, aber nicht löschbar; nirgends bearbeitbar). Die Regeln
 * spiegeln den Server: `CompetitionRegistrationService.create/update/delete` und
 * `EventRegistrationService.upsertRegistrationForEvent`.
 */

/** Voller Bereich = Regattabüro, eigener = Vereinskonto, ohne = nur lesen. */
export type RegistrationScope = 'GLOBAL' | 'OWN' | undefined

export type CompetitionRegistrationActions = {
    create: boolean
    update: boolean
    delete: boolean
    /** Ein Satz, warum Anlegen und Löschen gesperrt sind, und was stattdessen geht. */
    notice: 'event.competition.registration.locked.rounds' | null
}

/**
 * Anlegen, Ändern und Löschen in der Meldungstabelle eines Wettkampfs. Hat der Wettkampf Runden,
 * steht das Feld: nichts kommt dazu, nichts verschwindet (Server: 409
 * COMPETITION_REGISTRATION_ROUND_EXISTING) – ein Boot wird abgemeldet, eine Besetzung umgemeldet.
 * Die Besetzung ändert das Regattabüro weiter; Vereine nur im offenen Meldezeitraum.
 */
export const competitionRegistrationActions = (p: {
    scope: RegistrationScope
    registrationState: OpenForRegistrationType
    roundsExisting: boolean
}): CompetitionRegistrationActions => {
    const mayWrite = p.scope === 'GLOBAL' || (p.scope === 'OWN' && p.registrationState !== 'CLOSED')
    return {
        create: mayWrite && !p.roundsExisting,
        update: mayWrite,
        delete: mayWrite && !p.roundsExisting,
        notice:
            mayWrite && p.roundsExisting ? 'event.competition.registration.locked.rounds' : null,
    }
}

/**
 * Wie eine Vereinsmeldung als Ganzes bearbeitet wird: im Meldeformular, solange der Meldezeitraum
 * (regulär oder Nachmeldung) offen ist – der Server lehnt es danach ab –, sonst je Boot im
 * Wettkampf. `null`: kein Recht.
 */
export type RegistrationEditWay = 'FORM' | 'BOATS' | null

export const registrationEditWay = (p: {
    scope: RegistrationScope
    /** Die Meldung gehört dem eigenen Verein. */
    ownClub: boolean
    registrationState: OpenForRegistrationType
}): RegistrationEditWay => {
    const open = p.registrationState !== 'CLOSED'
    if (p.scope === 'GLOBAL') return open ? 'FORM' : 'BOATS'
    if (p.scope === 'OWN' && p.ownClub) return open ? 'FORM' : null
    return null
}

/** Ob eine Rolle vollständig besetzt ist: genau so viele Personen wie Plätze. */
export const crewComplete = (
    selected: number,
    seats: {countMales: number; countFemales: number; countNonBinary: number; countMixed: number},
): boolean =>
    selected === seats.countMales + seats.countFemales + seats.countNonBinary + seats.countMixed

type CrewSeats = {
    countMales: number
    countFemales: number
    countNonBinary: number
    countMixed: number
}

export type CrewRequirement = {
    total: number
    females: number
    males: number
    nonBinary: number
    /** Plätze ohne Vorgabe. */
    mixed: number
    /** Die Rolle gibt mindestens einen Platz nach Geschlecht vor; nur dann lohnt die Aufteilung. */
    fixed: boolean
}

/** Was eine Rolle im Boot verlangt – Grundlage für den Satz über dem Auswahlfeld. */
export const crewRequirement = (seats: CrewSeats): CrewRequirement => ({
    total: seats.countMales + seats.countFemales + seats.countNonBinary + seats.countMixed,
    females: seats.countFemales,
    males: seats.countMales,
    nonBinary: seats.countNonBinary,
    mixed: seats.countMixed,
    fixed: seats.countMales + seats.countFemales + seats.countNonBinary > 0,
})
