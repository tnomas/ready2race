import {writeRememberedEvent} from '@components/qrApp/appMemory.ts'
import {browserStore} from '@utils/navigation/lastEvent.ts'
import {
    AreaCarry,
    AreaTarget,
    areaLink,
    carriesEventToHelperApp,
    opensNewWindow,
} from '../../../pages/event/eventApps.ts'

/**
 * Was ein Link auf einen App-Bereich braucht: Router-Ziel, ob ein neues Fenster aufgeht (nur die
 * Helfer-App, eine eigene PWA mit eigener Sitzung) und den Klick, der die Veranstaltung ins
 * Gerätegedächtnis der Helfer-App legt — so öffnet sie dieselbe Veranstaltung, aus der man kam.
 */
export const rememberForHelperApp = (eventId: string, target: AreaTarget): void => {
    if (!carriesEventToHelperApp(target)) return
    const store = browserStore()
    if (!store) return
    try {
        writeRememberedEvent(eventId, store)
    } catch {
        // ohne Speicher wählt die Helfer-App selbst
    }
}

export const areaLinkProps = (eventId: string, target: AreaTarget, carry: AreaCarry = {}) => {
    const newWindow = opensNewWindow(target)
    return {
        ...areaLink(eventId, target, carry),
        ...(newWindow ? {target: '_blank', rel: 'noopener'} : {}),
        onClick: () => rememberForHelperApp(eventId, target),
        newWindow,
    }
}
