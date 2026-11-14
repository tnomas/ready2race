import {useLocation, useRouter} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import type {Crumb} from '@utils/navigation/breadcrumbs.ts'
import {areaLink, eventLocation, EventLocation, EventPlace, locateInEvent} from './eventApps.ts'

/**
 * Wo man gerade ist: Veranstaltung (aus der Adresse) und die offene App samt Bereich (aus dem
 * App-Verzeichnis). Kopfleiste, Seitenleiste und Breadcrumbs lesen beides hier.
 */
export const useEventPlace = (): {location: EventLocation | null; place: EventPlace | null} => {
    const location = useLocation()
    const router = useRouter()
    const user = useUser()
    const loc = eventLocation(location.pathname, location.search, router.basepath)
    return {location: loc, place: loc ? locateInEvent(loc, user) : null}
}

/** Das Bereichsglied für die Breadcrumbs einer Unterseite (z. B. „Planung" über dem Wettkampf). */
export const useEventAreaCrumb = (): Crumb | undefined => {
    const {t} = useTranslation()
    const {location, place} = useEventPlace()
    if (!location || !place?.area) return undefined
    return {label: t(place.area.labelKey), link: areaLink(location.eventId, place.area.target)}
}
