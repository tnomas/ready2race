import type {ErrorCode} from '@api/types.gen.ts'

/**
 * Antwortet der Server einem Geräte-Link mit `EVENT_APP_INACTIVE`, ist der Link gültig, aber seine
 * App (Zeitnahme, Anzeigen, Livestream) an der Veranstaltung abgeschaltet (ADR-0125). Das Gerät
 * zeigt dann „abgeschaltet“ statt „Sitzung abgelaufen“ und wartet auf das Einschalten.
 */
export const isAppInactiveError = (error: unknown): boolean =>
    typeof error === 'object' &&
    error !== null &&
    'errorCode' in error &&
    (error as {errorCode?: ErrorCode}).errorCode === 'EVENT_APP_INACTIVE'
