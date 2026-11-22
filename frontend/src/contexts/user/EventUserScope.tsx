import {PropsWithChildren, useMemo} from 'react'
import {useLocation, useRouter} from '@tanstack/react-router'
import {UserContext, useUser} from './UserContext.ts'
import {scopeUserOutside, scopeUserToEvent} from './scopeUser.ts'
import {readStoredOrganizer} from '@utils/organizerHeader.ts'
import {eventLocation} from '../../pages/event/eventApps.ts'

/**
 * Stellt im Rahmen den auf den Ort verengten Nutzer bereit (ADR-0124): unter `/event/$eventId` die
 * Rechte an dieser Veranstaltung, sonst die der Verwaltung (Ausrichter bzw. Plattform). Kopfleiste,
 * Seitenleiste, App-Verzeichnis, `EntityTable` und Schreibknöpfe lesen `useUser()` und folgen damit
 * ohne eigene Prüfung des Kontexts. Dieselbe Verengung setzen die Routen-Guards (`routes.tsx`).
 */
const EventUserScope = ({children}: PropsWithChildren) => {
    const user = useUser()
    const location = useLocation()
    const router = useRouter()
    const eventId = eventLocation(location.pathname, undefined, router.basepath)?.eventId ?? null
    const scoped = useMemo(
        () =>
            eventId !== null
                ? scopeUserToEvent(user, eventId)
                : scopeUserOutside(user, readStoredOrganizer()),
        [user, eventId],
    )
    return <UserContext.Provider value={scoped}>{children}</UserContext.Provider>
}

export default EventUserScope
