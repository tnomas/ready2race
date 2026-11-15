import {ErrorCode, LiveDashboardMatchState} from '@api/types.gen.ts'
import {isRequestNetworkError} from '@utils/request.ts'

/**
 * Aufrufen eines Laufs (ADR-0114): EINE Handlung, drei Sichten (Zeitplan mit Band „Jetzt",
 * Durchführung des Wettkampfs, Schiedsrichter-Dashboard). „Aufrufen" setzt `activated_at` — der
 * Lauf steht dann „In Vorbereitung"; „Läuft" wird er erst mit dem Ist-Start. „Aufruf
 * zurücknehmen" löscht `activated_at` und einen schon gesetzten Ist-Start.
 *
 * Zwei Wege zum Server, je nach Recht: das Büro (`PUT …/competition/{c}/match/{m}/activation`,
 * UPDATE EVENT) und das Dashboard (`PUT …/liveDashboard/match/{m}/activation`, UPDATE
 * LIVE_DASHBOARD). Wirkung, Texte und Fehlerbehandlung sind dieselben (`useMatchCall`).
 */
export type MatchCallVia = 'office' | 'referee'

/** Der Lauf, um den es geht; `label` steht in Rückfrage und Rückmeldung. */
export type MatchCallTarget = {
    matchId: string
    /** Nur der Büro-Weg braucht den Wettkampf im Pfad. */
    competitionId?: string | null
    label: string
}

/**
 * Ob an einem Lauf „Aufrufen" bzw. „Aufruf zurücknehmen" angeboten wird — die EINE Regel für Band,
 * Zeitplan-Tabelle, Durchführung und Dashboard (Festlegung 15.11.2026). Nicht in Klärung: Der Lauf
 * ist gefahren und strittig; Zurücknehmen löschte seinen Ist-Start, Aufrufen änderte nichts
 * Sichtbares. Gelöst wird die Klärung im Dashboard oder in der Durchführung.
 */
export const callActionsOffered = (state: LiveDashboardMatchState | null | undefined): boolean =>
    state !== 'CLARIFICATION'

export const matchCallKeys = {
    call: 'event.match.call.call',
    uncall: 'event.match.call.uncall',
    callNamed: 'event.match.call.callNamed',
    uncallNamed: 'event.match.call.uncallNamed',
    uncallConfirm: 'event.match.call.uncallConfirm',
    called: 'event.match.call.called',
    uncalled: 'event.match.call.uncalled',
} as const

const errorKeys = {
    network: 'common.error.network',
    alreadyFinished: 'event.match.call.error.alreadyFinished',
    failed: 'event.match.call.error.failed',
} as const

export type MatchCallErrorKey = (typeof errorKeys)[keyof typeof errorKeys]

const errorCodeOf = (error: unknown): ErrorCode | undefined =>
    typeof error === 'object' && error !== null && 'errorCode' in error
        ? ((error as {errorCode?: ErrorCode}).errorCode ?? undefined)
        : undefined

/**
 * Der eine Fehlertext beider Wege. Beide Endpunkte melden einen beendeten Lauf mit demselben Code;
 * alles andere (403, unbekannter Lauf) ist für den Menschen am Steg dieselbe Aussage.
 */
export const matchCallErrorKey = (error: unknown): MatchCallErrorKey => {
    if (isRequestNetworkError(error)) return errorKeys.network
    switch (errorCodeOf(error)) {
        case 'LIVE_DASHBOARD_MATCH_ALREADY_FINISHED':
        case 'SCHEDULE_SLOT_MATCH_ALREADY_FINISHED':
            return errorKeys.alreadyFinished
        default:
            return errorKeys.failed
    }
}
