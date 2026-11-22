import type {
    EventCashSettingsRequest,
    EventDisplaysSettingsRequest,
    EventPlanningSettingsRequest,
    EventRaceDaySettingsRequest,
    EventRegistrationSettingsRequest,
    EventResultsSettingsRequest,
    EventSetupRequest,
    Privilege,
} from '@api/types.gen.ts'
import {
    updateBoardGlobal,
    updateCompetitionGlobal,
    updateEventGlobal,
    updateExecutionGlobal,
    updateInvoiceGlobal,
    updateRegistrationGlobal,
    updateResultGlobal,
} from '@authorization/privileges.ts'

/**
 * Die Abschnitte, in denen der Server die Einstellungen der Veranstaltung annimmt (ADR-0119): je
 * Abschnitt ein Endpunkt `PUT /event/{id}/setup|settings/<abschnitt>` mit eigenem Recht. Ein Rumpf
 * nennt nur die geänderten Felder (Teil-Update); geleert wird ausdrücklich über `clear`.
 *
 * Neue Felder der Veranstaltung gehören in genau einen Abschnitt; der Typ unten sorgt dafür, dass
 * jedes Feld eines Abschnitts-Requests hier steht.
 */
export type EventSettingsBodies = {
    setup: EventSetupRequest
    planning: EventPlanningSettingsRequest
    registration: EventRegistrationSettingsRequest
    raceDay: EventRaceDaySettingsRequest
    results: EventResultsSettingsRequest
    cash: EventCashSettingsRequest
    displays: EventDisplaysSettingsRequest
}
export type EventSettingsSectionKey = keyof EventSettingsBodies

type FieldsOf<S extends EventSettingsSectionKey> = Exclude<keyof EventSettingsBodies[S], 'clear'>
type ClearOf<S extends EventSettingsSectionKey> = EventSettingsBodies[S] extends {
    clear?: Array<infer C>
}
    ? C
    : never

/** Jedes Feld, das Einstellungen schreiben dürfen. */
export type EventSettingField = {
    [S in EventSettingsSectionKey]: FieldsOf<S>
}[EventSettingsSectionKey]

type AllFields = Omit<
    EventSetupRequest &
        EventPlanningSettingsRequest &
        EventRegistrationSettingsRequest &
        EventRaceDaySettingsRequest &
        EventResultsSettingsRequest &
        EventCashSettingsRequest &
        EventDisplaysSettingsRequest,
    'clear'
>

/**
 * Ein Patch der Einstellungen: nur die geänderten Felder. Ein leerbares Feld mit `undefined` oder
 * Leerstring wird geleert.
 */
export type EventSettingsPatch = Partial<AllFields>

export type EventSettingsSection<S extends EventSettingsSectionKey> = {
    fields: readonly FieldsOf<S>[]
    clearable: readonly ClearOf<S>[]
    privilege: Privilege
}

export const EVENT_SETTINGS_SECTIONS: {[S in EventSettingsSectionKey]: EventSettingsSection<S>} = {
    setup: {
        fields: ['name', 'description', 'location', 'published', 'challengeResultType', 'apps'],
        clearable: ['description', 'location'],
        privilege: updateEventGlobal,
    },
    planning: {
        fields: ['mixedTeamTerm'],
        clearable: ['mixedTeamTerm'],
        privilege: updateCompetitionGlobal,
    },
    registration: {
        fields: [
            'registrationAvailableFrom',
            'registrationAvailableTo',
            'lateRegistrationAvailableTo',
            'allowParticipantSelfRegistration',
            'allowCrossClubRegistration',
            'allowSelfSubmission',
            'submissionNeedsVerification',
            'teamNumbersAsStartNumbers',
        ],
        clearable: [
            'registrationAvailableFrom',
            'registrationAvailableTo',
            'lateRegistrationAvailableTo',
        ],
        privilege: updateRegistrationGlobal,
    },
    raceDay: {
        fields: [
            'chainProgressionMode',
            'autoCreateFollowingRounds',
            'executionAutoRefresh',
            'executionAutoRefreshSeconds',
        ],
        clearable: [],
        privilege: updateExecutionGlobal,
    },
    results: {
        fields: ['publicResultsVisibility', 'resultsRequireRelease'],
        clearable: [],
        privilege: updateResultGlobal,
    },
    cash: {
        fields: ['invoicePrefix', 'paymentDueBy', 'latePaymentDueBy'],
        clearable: ['invoicePrefix', 'paymentDueBy', 'latePaymentDueBy'],
        privilege: updateInvoiceGlobal,
    },
    displays: {
        fields: ['showBreaksOnPublicBoards'],
        clearable: [],
        privilege: updateBoardGlobal,
    },
}

/** Reihenfolge, in der ein Patch über mehrere Abschnitte geschrieben wird. */
export const EVENT_SETTINGS_SECTION_ORDER: readonly EventSettingsSectionKey[] = [
    'setup',
    'planning',
    'registration',
    'raceDay',
    'results',
    'cash',
    'displays',
]

/** Der Abschnitt eines Feldes. */
export const eventSettingSectionOf = (field: EventSettingField): EventSettingsSectionKey => {
    const found = EVENT_SETTINGS_SECTION_ORDER.find(s =>
        (EVENT_SETTINGS_SECTIONS[s].fields as readonly string[]).includes(field),
    )
    // Der Typ schließt unbekannte Felder aus; die Ausnahme hält nur den Rückgabetyp ehrlich.
    if (found === undefined) throw new Error(`Feld ohne Abschnitt: ${field}`)
    return found
}

/** Das Recht, mit dem ein Feld geschrieben wird. */
export const eventSettingPrivilegeOf = (field: EventSettingField): Privilege =>
    EVENT_SETTINGS_SECTIONS[eventSettingSectionOf(field)].privilege

export type EventSettingsWrite = {
    [S in EventSettingsSectionKey]: {section: S; body: EventSettingsBodies[S]}
}[EventSettingsSectionKey]

const isEmpty = (value: unknown) => value === undefined || value === null || value === ''

/**
 * Teilt einen Patch in die Rümpfe seiner Abschnitte (in fester Reihenfolge). Felder mit Wert gehen
 * in den Rumpf; ein leeres leerbares Feld in `clear`; ein leeres nicht leerbares Feld (Name) wird
 * verworfen – der Server ließe es ohnehin unverändert.
 */
export function splitEventSettingsPatch(patch: EventSettingsPatch): EventSettingsWrite[] {
    const writes: EventSettingsWrite[] = []
    for (const key of EVENT_SETTINGS_SECTION_ORDER) {
        const section = EVENT_SETTINGS_SECTIONS[key]
        const body: Record<string, unknown> = {}
        const clear: string[] = []
        for (const field of section.fields as readonly string[]) {
            if (!(field in patch)) continue
            const value = (patch as Record<string, unknown>)[field]
            if (!isEmpty(value)) body[field] = value
            else if ((section.clearable as readonly string[]).includes(field)) clear.push(field)
        }
        if (clear.length > 0) body.clear = clear
        if (Object.keys(body).length > 0) {
            writes.push({section: key, body} as EventSettingsWrite)
        }
    }
    return writes
}
