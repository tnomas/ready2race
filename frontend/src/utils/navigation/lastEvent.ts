import type {WebStorageLike} from '@contexts/user/sessionToken.ts'

/**
 * Das Gedächtnis der Verwaltung: die zuletzt geöffnete Veranstaltung, je Gerät (ADR-0112).
 *
 * Wer die Verwaltung öffnet oder sich anmeldet, landet wieder in der Veranstaltung, in der er
 * zuletzt war — sofern er sie noch sehen darf; sonst in der Veranstaltungsliste. Der Speicher
 * kann fehlen oder werfen (privates Fenster, gesperrte Website-Daten): Dann gilt schlicht
 * „nichts gemerkt", die App funktioniert ohne.
 *
 * Bewusst ein eigener Schlüssel neben dem der Helfer-App (`eventId`, appMemory.ts): Die Helfer-App
 * merkt sich ihre Veranstaltung selbst und wird nur beim Sprung aus der Verwaltung mitgenommen.
 */

export const LAST_EVENT_KEY = 'admin.lastEvent'

export const readLastEvent = (store: WebStorageLike | null | undefined): string | null => {
    try {
        const value = store?.getItem(LAST_EVENT_KEY) ?? null
        return value !== null && value.trim() !== '' ? value : null
    } catch {
        return null
    }
}

export const writeLastEvent = (eventId: string, store: WebStorageLike | null | undefined): void => {
    try {
        store?.setItem(LAST_EVENT_KEY, eventId)
    } catch {
        // ohne Speicher kein Gedächtnis
    }
}

export const forgetLastEvent = (store: WebStorageLike | null | undefined): void => {
    try {
        store?.removeItem(LAST_EVENT_KEY)
    } catch {
        // ohne Speicher kein Gedächtnis
    }
}

/** Der Zugriff auf `localStorage` selbst kann werfen (gesperrte Website-Daten). */
export const browserStore = (): WebStorageLike | null => {
    try {
        return window.localStorage
    } catch {
        return null
    }
}

/**
 * Wohin `/` eine angemeldete Person führt: in die gemerkte Veranstaltung, wenn es eine gibt und sie
 * noch sichtbar ist (`visible`: Ergebnis der Prüfung beim Server), sonst in die Liste.
 */
export type LandingTarget = {kind: 'event'; eventId: string} | {kind: 'events'}

export const landingTarget = (remembered: string | null, visible: boolean): LandingTarget =>
    remembered !== null && visible ? {kind: 'event', eventId: remembered} : {kind: 'events'}
