import {PropsWithChildren, useMemo} from 'react'
import {useLocation, useRouter} from '@tanstack/react-router'
import {UserContext, useUser} from './UserContext.ts'
import {scopeUserOutside, scopeUserToEvent} from './scopeUser.ts'
import {readStoredOrganizer} from '@utils/organizerHeader.ts'
import {useFetch} from '@utils/hooks.ts'
import {getEvent} from '@api/sdk.gen.ts'
import {eventLocation} from '../../pages/event/eventApps.ts'
import {EventAppsReloadContext} from './eventAppsReload.ts'

/**
 * Stellt im Rahmen den auf den Ort verengten Nutzer bereit (ADR-0124): unter `/event/$eventId` die
 * Rechte an dieser Veranstaltung, sonst die der Verwaltung (Ausrichter bzw. Plattform). Kopfleiste,
 * Seitenleiste, App-Verzeichnis, `EntityTable` und Schreibknöpfe lesen `useUser()` und folgen damit
 * ohne eigene Prüfung des Kontexts. Dieselbe Verengung setzen die Routen-Guards (`routes.tsx`).
 *
 * In der Veranstaltung trägt der Nutzer auch ihre aktivierten Apps (`activeApps`, ADR-0125): das
 * App-Verzeichnis entscheidet damit „aktiviert und sichtbar" an einer Stelle. Bis die Antwort da ist
 * und bei einem Backend ohne das Feld gelten alle Apps als aktiviert; die Weiterleitung von der
 * Startseite (`EventPage`) wartet deshalb auf die Antwort.
 */
const EventUserScope = ({children}: PropsWithChildren) => {
    const user = useUser()
    const location = useLocation()
    const router = useRouter()
    const eventId = eventLocation(location.pathname, undefined, router.basepath)?.eventId ?? null
    const {data: event, reload} = useFetch(
        signal => getEvent({signal, path: {eventId: eventId ?? ''}}),
        {preCondition: () => eventId !== null, deps: [eventId]},
    )
    // Nur die Antwort zur offenen Veranstaltung zählt (beim Wechsel steht kurz noch die vorige).
    const activeApps = event?.id === eventId ? event?.apps : undefined
    const scoped = useMemo(
        () =>
            eventId !== null
                ? {...scopeUserToEvent(user, eventId), activeApps}
                : scopeUserOutside(user, readStoredOrganizer()),
        [user, eventId, activeApps],
    )
    return (
        <EventAppsReloadContext.Provider value={reload}>
            <UserContext.Provider value={scoped}>{children}</UserContext.Provider>
        </EventAppsReloadContext.Provider>
    )
}

export default EventUserScope
