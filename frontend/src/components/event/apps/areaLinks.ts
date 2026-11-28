import type {MouseEvent} from 'react'
import {writeRememberedEvent} from '@components/qrApp/appMemory.ts'
import {browserStore} from '@utils/navigation/lastEvent.ts'
import {
    AreaCarry,
    AreaTarget,
    areaLink,
    carriesEventToHelperApp,
    opensNewWindow,
    workplaceOf,
} from '../../../pages/event/eventApps.ts'
import {workplaceLinkProps} from '../../workplace/workplaceWindow.ts'

/**
 * Legt die Veranstaltung ins Gerätegedächtnis der Helfer-App, bevor man dorthin springt — so öffnet
 * sie dieselbe Veranstaltung, aus der man kam.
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

/**
 * Was ein Link auf einen App-Bereich braucht: Router-Ziel, ob ein neues Fenster aufgeht und den
 * Klick. Die Helfer-App öffnet in einem neuen Fenster (eigene PWA, `noopener`); ein Arbeitsplatz
 * im eigenen, benannten Fenster mit Verbindung zum öffnenden (Spec 5.1, `workplaceWindow.ts`).
 */
export const areaLinkProps = (eventId: string, target: AreaTarget, carry: AreaCarry = {}) => {
    const newWindow = opensNewWindow(target)
    const workplace = workplaceOf(target)
    const own = workplace === null ? null : workplaceLinkProps(eventId, workplace)
    return {
        ...areaLink(eventId, target, carry),
        ...(newWindow ? {target: '_blank', rel: 'noopener'} : {}),
        ...(own ? {target: own.target, rel: own.rel} : {}),
        onClick: (e: MouseEvent<HTMLAnchorElement>) => {
            rememberForHelperApp(eventId, target)
            own?.onClick(e)
        },
        newWindow,
        workplace,
    }
}
