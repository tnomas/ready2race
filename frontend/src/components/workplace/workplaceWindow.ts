import type {MouseEvent} from 'react'
import type {EventWorkplace} from '../../pages/event/eventApps.ts'

/**
 * Arbeitsplätze im eigenen Fenster (Spec 5.1): Leitstand, Regie und Sprecher öffnen in einem
 * Fenster mit festem Namen je Arbeitsplatz und Veranstaltung. Ein zweiter Klick holt es nach vorn,
 * ohne einen laufenden Arbeitsplatz neu zu laden. Die Wege bleiben echte Links mit Adresse und
 * Ziel-Fenster (Mittelklick, Tastatur); der Klick-Handler legt diese Logik darüber.
 */

/** Was die Logik vom geöffneten Fenster braucht (`WindowProxy` erfüllt es). */
export type WorkplaceWindowRef = {
    location: {href: string}
    focus: () => void
}

/** Was die Logik vom eigenen Fenster braucht (`window` erfüllt es). */
export type WorkplaceWindowHost = {
    open: (url: string, target: string) => WorkplaceWindowRef | null
}

/** Fester Fenstername je Arbeitsplatz und Veranstaltung (nie mit „_“ vorn, das sind Ziele wie `_blank`). */
export const workplaceWindowName = (workplace: EventWorkplace, eventId: string): string =>
    `r2r-${workplace}-${eventId}`

const trimTrailingSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/**
 * Steht ein Fenster mit Adresse `current` schon am Ort `target`? Gleiche Herkunft, gleicher Pfad und
 * derselbe Zustand „Einrichten“ ja/nein (`?setup=`). Reiter, Szenen und Teile des Einrichtens sind
 * Bewegungen im Arbeitsplatz, kein anderer Ort – sonst lüde jeder Klick einen laufenden Leitstand neu.
 */
export function sameWorkplacePlace(current: string, target: string): boolean {
    let here: URL
    let there: URL
    try {
        here = new URL(current)
        there = new URL(target, current)
    } catch {
        return false
    }
    return (
        here.origin === there.origin &&
        trimTrailingSlash(here.pathname) === trimTrailingSlash(there.pathname) &&
        here.searchParams.has('setup') === there.searchParams.has('setup')
    )
}

/**
 * Öffnet den Arbeitsplatz im benannten Fenster: fragt erst nach dem Fenster (`open('', name)`
 * liefert ein offenes, sonst ein neues leeres), setzt die Adresse nur, wenn es neu ist oder woanders
 * steht, und holt es nach vorn. `false`, wenn der Browser kein Fenster gibt (Sperre) – dann soll der
 * Link selbst weiterlaufen. Ein Fenster, das der Browser nicht mehr findet, ist neu und lädt.
 */
export function openWorkplace(
    link: {href: string},
    name: string,
    win: WorkplaceWindowHost = window,
): boolean {
    const opened = win.open('', name)
    if (opened === null) return false
    let current: string | null
    try {
        current = opened.location.href
    } catch {
        current = null
    }
    if (current === null || !sameWorkplacePlace(current, link.href)) {
        opened.location.href = link.href
    }
    opened.focus()
    return true
}

/** Der Ausschnitt aus dem Klick-Ereignis, den die Entscheidung braucht. */
export type WorkplaceClick = Pick<
    MouseEvent<HTMLAnchorElement>,
    'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'defaultPrevented' | 'preventDefault'
> & {currentTarget: {href: string}}

/**
 * Klick auf einen Fenster-Link: ein einfacher Linksklick geht über `openWorkplace`; Mittelklick und
 * Klicks mit Umschalt-, Steuerungs-, Befehls- oder Wahltaste bleiben beim Browser.
 */
export function handleWorkplaceClick(
    e: WorkplaceClick,
    name: string,
    win: WorkplaceWindowHost = window,
): void {
    if (e.defaultPrevented || e.button !== 0) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (openWorkplace({href: e.currentTarget.href}, name, win)) e.preventDefault()
}

/**
 * Was ein Link in einen Arbeitsplatz zusätzlich zu seiner Adresse trägt: Ziel-Fenster, die
 * Verbindung zum öffnenden Fenster (`rel="opener"`, gebraucht für „Schließen“) und den Klick.
 */
export const workplaceLinkProps = (eventId: string, workplace: EventWorkplace) => {
    const name = workplaceWindowName(workplace, eventId)
    return {
        target: name,
        rel: 'opener',
        onClick: (e: MouseEvent<HTMLAnchorElement>) => handleWorkplaceClick(e, name),
    }
}

export type CloseDecision = 'close' | 'startPage' | 'account'

/**
 * Was „Schließen“ im Arbeitsplatz tut (Spec 5.3): Ein Fenster, das die Hauptanwendung geöffnet hat
 * (es trägt den festen Namen und kennt das öffnende Fenster), schließt sich. Wer nur diesen einen
 * Arbeitsplatz bedient, würde von der Startseite gleich wieder hergeleitet – er sieht das
 * Konto-Menü. Sonst führt „Schließen“ auf die Startseite der Veranstaltung.
 */
export function closeDecision(input: {
    hasOpener: boolean
    named: boolean
    soleWorkplace: boolean
}): CloseDecision {
    if (input.hasOpener && input.named) return 'close'
    if (input.soleWorkplace) return 'account'
    return 'startPage'
}
