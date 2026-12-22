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
 * Ob „Abmelden“ angeboten wird – dieselbe Regel wie der Server
 * (`CompetitionDeregistrationLogic.stillChangeable`). Entscheidung vom 21.11.2026: Abmelden geht
 * auch in der Nachmeldephase. Abgemeldet wird eine Meldung, deren Meldefrist vorbei ist: nach
 * Meldeschluss die regulären, Nachmeldungen erst nach dem Ende der Nachmeldung. Solange eine Meldung
 * noch änderbar ist, wird sie gelöscht statt abgemeldet. Maßgeblich ist der Zustand der
 * Veranstaltung, nicht der des Wettkampfs.
 *
 * Hat der Wettkampf schon Runden, ist keine Meldung mehr änderbar (Löschen ist dann gesperrt):
 * Abmelden wird in jeder Phase angeboten. Bis zum 22.12.2026 versprach der Hinweis über der
 * Tabelle „Abmelden in der Zeile“, und bei laufendem Meldezeitraum gab es dort nichts (N-29).
 */
export const deregistrationOffered = (props: {
    eventRegistrationState: OpenForRegistrationType
    isLate: boolean
    alreadyDeregistered: boolean
    canUpdateRegistration: boolean
    /** Der Wettkampf hat schon Runden. */
    roundsExisting?: boolean
}): boolean =>
    props.canUpdateRegistration &&
    !props.alreadyDeregistered &&
    (props.roundsExisting === true ||
        props.eventRegistrationState === 'CLOSED' ||
        (props.eventRegistrationState === 'LATE' && !props.isLate))
