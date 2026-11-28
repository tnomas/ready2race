import type {ThemeConfigDto} from '@api/types.gen.ts'

/**
 * Wessen Erscheinungsbild gilt auf einer Seite (ADR-0126)? Bestimmt eine Adresse einen Ausrichter –
 * über eine Veranstaltung oder die Einstiegsseite `/o/$slug` –, ist es seins; sonst das der Installation.
 */
export type ThemeScope =
    | {kind: 'event'; eventId: string}
    | {kind: 'organizer'; shortName: string}
    | null

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

/** Veranstaltung im Pfad: Verwaltung und Arbeitsplätze, Ergebnisse, Sprecher (`…/event/<id>`), Boards (`/board/<id>`). */
const EVENT_IN_PATH = new RegExp(`(?:^|/)(?:event|board)/(${UUID})(?:/|$)`)
const ORGANIZER_PAGE = /^\/o\/([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\/?$/

export const themeScopeOf = (pathname: string): ThemeScope => {
    const organizer = ORGANIZER_PAGE.exec(pathname)
    if (organizer) return {kind: 'organizer', shortName: organizer[1]}
    const event = EVENT_IN_PATH.exec(pathname)
    if (event) return {kind: 'event', eventId: event[1].toLowerCase()}
    return null
}

/**
 * Die Helfer-App (`/app/**`) trägt ihre Veranstaltung nicht in der Adresse, sondern in ihrer Sitzung;
 * dort meldet die Sitzung den Kontext (AppSessionProvider), nicht die Adresse.
 */
export const isHelperAppPath = (pathname: string): boolean => /^\/app(\/|$)/.test(pathname)

/** Kontext beim Laden der Seite: in der Helfer-App die gemerkte Veranstaltung, sonst die Adresse. */
export const initialThemeScope = (
    pathname: string,
    rememberedAppEvent: string | null,
): ThemeScope =>
    isHelperAppPath(pathname)
        ? rememberedAppEvent
            ? {kind: 'event', eventId: rememberedAppEvent}
            : null
        : themeScopeOf(pathname)

/** Gleicher Schlüssel = gleicher Kontext; ein Wechsel innerhalb einer Veranstaltung lädt nichts neu. */
export const themeScopeKey = (scope: ThemeScope): string | null =>
    scope === null
        ? null
        : scope.kind === 'event'
          ? `event:${scope.eventId}`
          : `organizer:${scope.shortName}`

/** Was der Server zu einem Kontext liefert: der Ausrichter und sein eigenes Theme (fehlt = erbt). */
export type OrganizerTheme = {organizerId: string; theme?: ThemeConfigDto}

/** Wirksames Theme und Adressen von Logo und Schrift – die eine Stelle, die erbt. */
export type EffectiveTheme = {
    config: ThemeConfigDto
    logoUrl: string | null
    fontUrl: string | null
}

export const effectiveTheme = (
    installation: ThemeConfigDto,
    organizer: OrganizerTheme | null,
    urls: {apiBaseUrl: string; logosUrl: string; fontsUrl: string},
): EffectiveTheme => {
    const own = organizer?.theme
    if (organizer && own) {
        const base = `${urls.apiBaseUrl}/organizer/${organizer.organizerId}`
        return {
            config: own,
            logoUrl: own.customLogo?.enabled && own.customLogo.filename ? `${base}/logo` : null,
            fontUrl: own.customFont?.enabled && own.customFont.filename ? `${base}/font` : null,
        }
    }
    return {
        config: installation,
        logoUrl:
            installation.customLogo?.enabled && installation.customLogo.filename
                ? `${urls.logosUrl}/${installation.customLogo.filename}`
                : null,
        fontUrl:
            installation.customFont?.enabled && installation.customFont.filename
                ? `${urls.fontsUrl}/${installation.customFont.filename}`
                : null,
    }
}
