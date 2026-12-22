import {differenceInCalendarDays} from 'date-fns'
import type {MaterialRequestStatus, OpenForRegistrationType} from '@api/types.gen.ts'
import type {RegistrationSummary} from './eventRegistrationLogic.ts'

/**
 * Wo ein Verein mit seiner Meldung steht (Reiter „Meine Meldung“): Phase des Meldezeitraums,
 * Resttage bis zur nächsten Frist und die eine Handlung, die jetzt möglich ist. Die Karte
 * `ClubRegistrationStatus` rechnet nichts davon selbst.
 */

export type RegistrationPeriod = {
    registrationAvailableFrom?: string
    registrationAvailableTo?: string
    lateRegistrationAvailableTo?: string
}

export type ClubRegistrationPhase =
    /** Kein Beginn hinterlegt: der Meldezeitraum steht noch nicht fest. */
    | {kind: 'unscheduled'}
    /** Der Meldezeitraum beginnt erst. */
    | {kind: 'upcoming'; opensAt: string}
    /** Reguläre Meldung; `lateUntil` nennt das Ende einer anschließenden Nachmeldung. */
    | {kind: 'open'; deadline: string | null; daysLeft: number | null; lateUntil: string | null}
    /** Regulärer Meldeschluss vorbei, Nachmeldung läuft. */
    | {kind: 'late'; deadline: string; daysLeft: number}
    /** Nichts mehr möglich; `closedAt` ist die letzte abgelaufene Frist. */
    | {kind: 'closed'; closedAt: string}

/** Volle Kalendertage bis zur Frist: 0 = heute, 1 = morgen; nie negativ. */
export const daysUntil = (deadline: string, now: Date): number =>
    Math.max(0, differenceInCalendarDays(new Date(deadline), now))

/**
 * Phase des Meldezeitraums. Die Grenzen sind dieselben wie in `getRegistrationState`
 * (`utils/helpers.ts`), nur feiner unterschieden, wo dort alles „CLOSED“ heißt.
 */
export const clubRegistrationPhase = (
    period: RegistrationPeriod,
    now: Date,
): ClubRegistrationPhase => {
    const from = period.registrationAvailableFrom
    const to = period.registrationAvailableTo
    const lateTo = period.lateRegistrationAvailableTo
    const past = (value: string) => new Date(value) < now
    const future = (value: string) => new Date(value) > now

    if (from !== undefined && past(from) && (to === undefined || future(to))) {
        return {
            kind: 'open',
            deadline: to ?? null,
            daysLeft: to !== undefined ? daysUntil(to, now) : null,
            lateUntil:
                to !== undefined && lateTo && new Date(lateTo) > new Date(to) ? lateTo : null,
        }
    }
    if (lateTo && to !== undefined && past(to) && future(lateTo)) {
        return {kind: 'late', deadline: lateTo, daysLeft: daysUntil(lateTo, now)}
    }
    // Ab hier ist nichts offen: vor dem Beginn, ohne Beginn oder nach der letzten Frist.
    if (to !== undefined && !future(to)) {
        return {
            kind: 'closed',
            closedAt: lateTo && new Date(lateTo) > new Date(to) ? lateTo : to,
        }
    }
    if (from === undefined) return {kind: 'unscheduled'}
    return {kind: 'upcoming', opensAt: from}
}

/** Die grobe Phase, wie sie der Rest der Anwendung kennt. */
export const phaseState = (phase: ClubRegistrationPhase): OpenForRegistrationType =>
    phase.kind === 'open' ? 'REGULAR' : phase.kind === 'late' ? 'LATE' : 'CLOSED'

export type ClubRegistrationAction = 'start' | 'edit' | null

export type ClubRegistrationStatus = {
    phase: ClubRegistrationPhase
    registered: boolean
    /** Die eine Hauptaktion: nur im offenen Zeitraum und nur mit dem Recht zu melden. */
    action: ClubRegistrationAction
}

export const clubRegistrationStatus = (opts: {
    period: RegistrationPeriod
    registered: boolean
    canRegister: boolean
    now: Date
}): ClubRegistrationStatus => {
    const phase = clubRegistrationPhase(opts.period, opts.now)
    const open = phase.kind === 'open' || phase.kind === 'late'
    return {
        phase,
        registered: opts.registered,
        action: opts.canRegister && open ? (opts.registered ? 'edit' : 'start') : null,
    }
}

export type RemainingKind = 'today' | 'tomorrow' | 'days'

/** Wie die Resttage zu lesen sind: „endet heute“, „endet morgen“, sonst „noch n Tage“. */
export const remainingKind = (daysLeft: number): RemainingKind =>
    daysLeft <= 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : 'days'

/** Summe aus regulärem und Nachmeldegeld; die API liefert beide als Text. */
export const totalFees = (registration: {regularFees: string; lateFees: string}): number =>
    Number(registration.regularFees) + Number(registration.lateFees)

// ---------------------------------------------------------------------------------------------
// „Gemeldet sind“: die Boote der Meldung zum Nachlesen

export type ClubEntryMaterial = {
    typeName: string
    providerName?: string
    status: MaterialRequestStatus
}

export type ClubEntryRow = {
    key: string
    names: string[]
    /** Eintrag der Nachmeldung. */
    late: boolean
    amount: number
    /** Laufende Materialanfragen dieses Boots mit ihrem Stand. */
    material: ClubEntryMaterial[]
}

export type ClubEntryGroup = {
    competitionId: string
    /** „7 · Männer-Einer“ */
    label: string
    kind: 'single' | 'team'
    rows: ClubEntryRow[]
}

/**
 * Die gespeicherte Meldung als Liste zum Lesen: je Wettkampf die Boote mit Besetzung, Meldegeld
 * und dem Stand ihrer Materialanfragen. Anders als die Prüfseite des Formulars zeigt sie keinen
 * Unterschied zwischen änderbar und verbindlich – das sagt der Satz über der Liste.
 */
export const clubEntryGroups = (
    summary: Pick<RegistrationSummary, 'competitions'>,
): ClubEntryGroup[] =>
    summary.competitions.map(({competition, kind, entries}) => ({
        competitionId: competition.id,
        label: `${competition.identifier} · ${competition.name}`,
        kind,
        rows: entries.map(entry => ({
            key: entry.key,
            names: entry.names,
            late: entry.late,
            amount: entry.amount,
            material: entry.material.flatMap(line =>
                line.change === 'keep' && line.status
                    ? [
                          {
                              typeName: line.typeName,
                              providerName: line.providerName,
                              status: line.status,
                          },
                      ]
                    : [],
            ),
        })),
    }))

// ---------------------------------------------------------------------------------------------
// Übersicht des Vereins: je Veranstaltung ein Satz

export type ClubEventLine =
    | {kind: 'registeredChangeable'; until: string | null}
    | {kind: 'registeredLate'; until: string}
    | {kind: 'registered'}
    | {kind: 'open'; until: string | null; daysLeft: number | null}
    | {kind: 'late'; until: string; daysLeft: number}
    | {kind: 'upcoming'; from: string}
    | {kind: 'closed'}
    | {kind: 'unscheduled'}

/**
 * Wo der Verein bei einer Veranstaltung steht, als ein Satz für die Übersicht: gemeldet (und bis
 * wann änderbar), Meldung offen, Nachmeldung, noch nicht offen oder vorbei.
 */
export const clubEventLine = (status: ClubRegistrationStatus): ClubEventLine => {
    const {phase, registered} = status
    switch (phase.kind) {
        case 'open':
            return registered
                ? {kind: 'registeredChangeable', until: phase.deadline}
                : {kind: 'open', until: phase.deadline, daysLeft: phase.daysLeft}
        case 'late':
            return registered
                ? {kind: 'registeredLate', until: phase.deadline}
                : {kind: 'late', until: phase.deadline, daysLeft: phase.daysLeft}
        case 'upcoming':
            return registered ? {kind: 'registered'} : {kind: 'upcoming', from: phase.opensAt}
        case 'closed':
            return registered ? {kind: 'registered'} : {kind: 'closed'}
        case 'unscheduled':
            return registered ? {kind: 'registered'} : {kind: 'unscheduled'}
    }
}

/**
 * Die Kurzadresse des Ausrichters einer Veranstaltung aus der öffentlichen Liste der Ausrichter;
 * über sie liest die Karte dessen öffentlichen Kontakt. `undefined`, solange die Liste fehlt oder
 * den Ausrichter nicht nennt.
 */
export const organizerShortNameOf = (
    organizers: readonly {id: string; shortName: string}[],
    organizerId: string | undefined,
): string | undefined => organizers.find(organizer => organizer.id === organizerId)?.shortName
