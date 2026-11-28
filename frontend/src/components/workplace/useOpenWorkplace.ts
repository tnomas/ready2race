import {useCallback} from 'react'
import {useNavigate, useRouter} from '@tanstack/react-router'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import type {EventWorkplace} from '../../pages/event/eventApps.ts'
import {openWorkplace, workplaceWindowName} from './workplaceWindow.ts'

/**
 * Für Wege ohne eigenen Link (Treffer der Suche, Schnellsprung): öffnet den Arbeitsplatz über
 * dieselbe Fensterlogik wie die Links. Gibt der Browser kein Fenster her, öffnet er ihn im selben
 * Fenster – lieber dort als gar nicht.
 */
export const useOpenWorkplace = () => {
    const router = useRouter()
    const navigate = useNavigate()
    return useCallback(
        (eventId: string, workplace: EventWorkplace, link: CrumbLink) => {
            const href = new URL(router.buildLocation(link).href, window.location.href).href
            if (!openWorkplace({href}, workplaceWindowName(workplace, eventId))) void navigate(link)
        },
        [router, navigate],
    )
}
