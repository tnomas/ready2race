import type {ErrorCode} from '@api/types.gen.ts'

const hasAppInactiveCode = (body: unknown): boolean =>
    typeof body === 'object' &&
    body !== null &&
    'errorCode' in body &&
    (body as {errorCode?: ErrorCode}).errorCode === 'EVENT_APP_INACTIVE'

/**
 * Antwortet der Server einem Geräte-Link mit `EVENT_APP_INACTIVE`, ist der Link gültig, aber seine
 * App (Zeitnahme, Anzeigen, Livestream) an der Veranstaltung abgeschaltet (ADR-0125). Das Gerät
 * zeigt dann „abgeschaltet“ statt „Sitzung abgelaufen“ und wartet auf das Einschalten.
 *
 * Nimmt den Rumpf selbst oder den Fehler eines `useFetch`-Abrufs (`{status, error: Rumpf}`) –
 * die Posten-Seite reicht den zweiten herein.
 */
export const isAppInactiveError = (error: unknown): boolean =>
    hasAppInactiveCode(error) ||
    (typeof error === 'object' &&
        error !== null &&
        'error' in error &&
        hasAppInactiveCode((error as {error: unknown}).error))
