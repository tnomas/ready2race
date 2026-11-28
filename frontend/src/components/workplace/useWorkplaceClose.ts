import {useNavigate} from '@tanstack/react-router'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import {
    EventAppAccess,
    EventWorkplace,
    soleWorkplace,
    startPageLink,
} from '../../pages/event/eventApps.ts'
import type {WorkplaceCloseAction} from './WorkplaceBar.tsx'
import {closeDecision, workplaceWindowName} from './workplaceWindow.ts'

const hasLiveOpener = (): boolean => {
    const opener: unknown = window.opener
    return (
        typeof opener === 'object' &&
        opener !== null &&
        !(opener as {closed?: boolean}).closed
    )
}

/**
 * „Schließen“ eines Arbeitsplatzes (Spec 5.3) aus `closeDecision`: Ein Fenster, das die
 * Hauptanwendung geöffnet hat, schließt sich; wer nur diesen Arbeitsplatz bedient, bekommt das
 * Konto-Menü; sonst geht es auf die Startseite der Veranstaltung (`fallback`, etwa die Auswahl der
 * Sprecher-Boards ohne Anmeldung). Verweigert der Browser das Schließen, geht es ebenfalls dorthin.
 */
export const useWorkplaceClose = (
    workplace: EventWorkplace,
    eventId: string,
    access: EventAppAccess,
    fallback?: CrumbLink,
): WorkplaceCloseAction => {
    const navigate = useNavigate()
    const target = fallback ?? startPageLink(eventId)
    const decision = closeDecision({
        hasOpener: hasLiveOpener(),
        named: window.name === workplaceWindowName(workplace, eventId),
        soleWorkplace: access.loggedIn && soleWorkplace(access) === workplace,
    })
    switch (decision) {
        case 'account':
            return {kind: 'account'}
        case 'close':
            return {
                kind: 'button',
                onClick: () => {
                    window.close()
                    if (!window.closed) void navigate(target)
                },
            }
        case 'startPage':
            return {kind: 'button', onClick: () => void navigate(target)}
    }
}
