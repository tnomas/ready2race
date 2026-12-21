import {PropsWithChildren, useMemo} from 'react'
import {useLocation, useRouter} from '@tanstack/react-router'
import {UserContext, useUser} from './UserContext.ts'
import {scopeUserAtEvent, scopeUserOutside} from './scopeUser.ts'
import {useFetch} from '@utils/hooks.ts'
import {getEvent} from '@api/sdk.gen.ts'
import {eventLocation} from '../../pages/event/eventApps.ts'
import {EventAppsReloadContext} from './eventAppsReload.ts'
import {useEventChangeSocket} from '@utils/eventChange/useEventChangeSocket.ts'
import type {EventAppKey} from '@api/types.gen.ts'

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
 *
 * Ein offener Arbeitsplatz merkt das Abschalten seiner App ohne Neuladen: Das Speichern der Apps
 * bumpt den Änderungsmarker, der öffentliche Kanal (`useEventChangeSocket`) meldet ihn, und die
 * Veranstaltung wird neu gelesen. Die Liste behält ihre Identität, solange sich die Auswahl nicht
 * ändert – sonst zöge jeder Marker (Ergebnisse, Aufrufe …) ein Neuzeichnen aller `useUser`-Leser nach.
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
    useEventChangeSocket(eventId, reload)
    // Nur die Antwort zur offenen Veranstaltung zählt (beim Wechsel steht kurz noch die vorige).
    const fetchedApps = event?.id === eventId ? event?.apps : undefined
    const appsKey = fetchedApps?.join(',')
    // eslint-disable-next-line react-hooks/exhaustive-deps -- bewusst nur am Inhalt (appsKey)
    const activeApps = useMemo<readonly EventAppKey[] | undefined>(() => fetchedApps, [appsKey])
    // Der Ausrichter der Veranstaltung gehört zur Verengung: sonst sähe die Leitung eines anderen
    // Ausrichters hier die volle Oberfläche, obwohl der Server jede Anfrage abweist.
    const challengeEvent = event?.id === eventId ? event.challengeEvent : undefined
    const loadedId = event?.id
    const loadedOrganizerId = event?.organizerId
    const scoped = useMemo(
        () =>
            eventId !== null
                ? {
                      ...scopeUserAtEvent(
                          user,
                          eventId,
                          loadedId ? {id: loadedId, organizerId: loadedOrganizerId} : null,
                      ),
                      activeApps,
                      challengeEvent,
                  }
                : scopeUserOutside(user),
        [user, eventId, activeApps, challengeEvent, loadedId, loadedOrganizerId],
    )
    return (
        <EventAppsReloadContext.Provider value={reload}>
            <UserContext.Provider value={scoped}>{children}</UserContext.Provider>
        </EventAppsReloadContext.Provider>
    )
}

export default EventUserScope
