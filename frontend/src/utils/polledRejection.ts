/**
 * Was ein getakteter Abruf tut, nachdem der Server ihn abgelehnt hat.
 *
 * Bewusst ohne React: `usePolledEndpoint` verdrahtet nur, die Entscheidung steht hier und ist
 * geprüft. Drei Fälle, drei Antworten:
 *
 * - **404** hält an. Ein falsch gedruckter QR-Code wird nie richtig, und gegen einen toten
 *   Endpunkt zu takten nützt niemandem.
 * - **403 `EVENT_APP_INACTIVE`** probiert in ruhigem Takt weiter. Die App der Veranstaltung ist
 *   abgeschaltet, das Gerät selbst ist in Ordnung: Schaltet jemand die App wieder ein, soll kein
 *   Mensch zu jedem Fernseher laufen und ihn neu laden müssen.
 * - **jede andere Ablehnung (401, 403)** probiert sehr selten weiter. Ein widerrufenes Token wird
 *   nicht wieder gültig, eine abgelaufene Sitzung oder ein fehlendes Recht aber schon (Anmeldung
 *   im selben Browser, Rolle nachgetragen). Zwölf Abrufe je Stunde von einem stehenden Bildschirm
 *   belasten nichts; gar nicht mehr zu fragen hieße, dass auch dieser heilbare Fall einen Menschen
 *   am Gerät braucht.
 *
 * Netzfehler und Antworten ohne Nutzdaten gehören nicht hierher: sie laufen im normalen Takt
 * weiter (siehe `usePolledEndpoint`).
 */

/** Wiederholtakt, solange die App der Veranstaltung abgeschaltet ist. */
export const APP_INACTIVE_RETRY_MS = 45_000

/** Wiederholtakt nach jeder anderen Ablehnung (ungültiges Token, abgelaufene Sitzung, kein Recht). */
export const REJECTED_RETRY_MS = 5 * 60_000

export type PolledRejection =
    | {kind: 'notFound'; retryAfterMs: null}
    | {kind: 'appInactive'; retryAfterMs: number}
    | {kind: 'unauthorized'; retryAfterMs: number}

const errorCodeOf = (error: unknown): string | null => {
    if (typeof error !== 'object' || error === null) return null
    const code = (error as {errorCode?: unknown}).errorCode
    return typeof code === 'string' ? code : null
}

/**
 * Ordnet eine Antwort ein. `null` heißt: keine Ablehnung, der Aufrufer wertet sie selbst
 * (Erfolg, oder ein Fehlversuch im normalen Takt).
 */
export const classifyRejection = (status: number, error?: unknown): PolledRejection | null => {
    if (status === 404) return {kind: 'notFound', retryAfterMs: null}
    if (status === 403 && errorCodeOf(error) === 'EVENT_APP_INACTIVE') {
        return {kind: 'appInactive', retryAfterMs: APP_INACTIVE_RETRY_MS}
    }
    if (status === 401 || status === 403) {
        return {kind: 'unauthorized', retryAfterMs: REJECTED_RETRY_MS}
    }
    return null
}
