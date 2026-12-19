import type {EventLocation} from '../pages/event/eventApps.ts'

/**
 * Liegt an dieser Adresse ein Vollbild-Arbeitsplatz über dem Rahmen der Hauptanwendung? Regie
 * (`/streamPanel`) und alles unter `/timing` (Leitstand, Posten-Seite, Erfassung, Startanzeige)
 * stehen als `position: fixed` über Kopfleiste und Seitenleiste. Der Rahmen darunter wäre
 * unsichtbar, stünde aber im Zugänglichkeitsbaum und in der Tab-Reihenfolge (Zahnrad, Seitenleiste
 * „Zeitnahme › Leitstand“) – deshalb rendert `RootLayout` ihn dort nicht. Ausnahme: Ist die App
 * abgeschaltet, zeigt der Rahmen statt des Arbeitsplatzes ihren Zustand und bleibt bedienbar.
 */
export const workplaceCoversFrame = (
    location: Pick<EventLocation, 'segment'> | null,
    appInactive: boolean,
): boolean =>
    !appInactive && (location?.segment === 'streamPanel' || location?.segment === 'timing')

/** Lesespalte der öffentlichen Seiten im Rahmen (Startseite, Einstiegsseite eines Ausrichters). */
export const PUBLIC_CONTENT_MAX_WIDTH = 1080

/**
 * Trägt der Rahmen den öffentlichen Kopf statt Kopf- und Seitenleiste der Verwaltung? Für jeden
 * Besuch ohne Anmeldung: Startseite, Anmeldung, Registrierung und die Konto-Seiten haben nur die
 * zwei Wege „Veranstaltungen“ und „Ergebnisse & Live“, die im Kopf stehen – keine Seitenleiste,
 * keine Schublade. Unter einem Vollbild-Arbeitsplatz (geteilter Posten per Geräte-Link, ohne
 * Konto) gibt es weiter gar keinen Rahmen.
 */
export const showsPublicFrame = (loggedIn: boolean, frameCovered: boolean): boolean =>
    !loggedIn && !frameCovered
