import {ErrorCode, OpenForRegistrationType} from '@api/types.gen.ts'

/**
 * Gründe, aus denen der Server das Anlegen oder Ändern einer Wettkampfmeldung ablehnt
 * (CompetitionRegistrationError, Rückruf-Allowlist), mit je eigener Meldung (R-19). Vorher stand
 * im Dialog nur „Anmeldung nicht aktualisiert“, während der Meldeassistent denselben Grund erklärte.
 */
const messageKeys = {
    COMPETITION_REGISTRATION_CLOSED: 'event.competition.registration.error.closed',
    COMPETITION_REGISTRATION_INVALID: 'event.competition.registration.error.invalid',
    COMPETITION_REGISTRATION_DUPLICATE_PARTICIPANT:
        'event.competition.registration.error.duplicateParticipant',
    COMPETITION_REGISTRATION_RATING_CATEGORY_MISSING:
        'event.competition.registration.error.ratingCategoryMissing',
    COMPETITION_REGISTRATION_AGE_RESTRICTION: 'event.competition.registration.error.ageRestriction',
    COMPETITION_REGISTRATION_ROUND_EXISTING: 'event.competition.registration.error.roundExisting',
    // 422: Die Seite läuft unter einer Adresse, die nicht in FRONTEND_ORIGINS steht (ADR-0106).
    CALLBACK_URL_NOT_ALLOWED: 'event.registration.error.callbackUrlNotAllowed',
} as const satisfies Partial<Record<ErrorCode, string>>

export type RegistrationEditErrorKey =
    | (typeof messageKeys)[keyof typeof messageKeys]
    | 'common.error.unauthorized'

/**
 * Der i18n-Key zur Fehlerantwort von Anlegen/Ändern einer Wettkampfmeldung; `null` heißt: kein
 * bekannter Grund, die allgemeine Meldung des Dialogs bleibt stehen.
 */
export const registrationEditErrorKey = (error: {
    status?: {value?: number}
    errorCode?: ErrorCode
}): RegistrationEditErrorKey | null => {
    const code = error.errorCode
    if (code !== undefined && code in messageKeys)
        return messageKeys[code as keyof typeof messageKeys]
    if (error.status?.value === 403) return 'common.error.unauthorized'
    return null
}

/**
 * Ob „Abmelden“ angeboten wird (R-18). Der Server nimmt eine Abmeldung erst an, wenn die Meldung
 * der Veranstaltung ganz geschlossen ist, auch die Nachmeldung (`RegistrationStillOpen`).
 * Maßgeblich ist deshalb der Zustand der Veranstaltung, nicht der des Wettkampfs: Ein Wettkampf
 * ohne Nachmeldung steht in der Nachmeldephase schon auf „geschlossen“.
 */
export const deregistrationOffered = (props: {
    eventRegistrationState: OpenForRegistrationType
    alreadyDeregistered: boolean
    canUpdateRegistration: boolean
}): boolean =>
    props.canUpdateRegistration &&
    !props.alreadyDeregistered &&
    props.eventRegistrationState === 'CLOSED'
