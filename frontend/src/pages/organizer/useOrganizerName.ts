import {useUser} from '@contexts/user/UserContext.ts'

/**
 * Name des Ausrichters der Verwaltung für Seitenköpfe im Bereich „Ausrichter“ (ADR-0127) – nur, wenn es mehr
 * als einen erreichbaren gibt; bei genau einem bleibt der Kopf wie bisher.
 */
export const useOrganizerName = (): string | undefined => {
    const user = useUser()
    if (!user.loggedIn || user.organizers.length < 2) return undefined
    return user.organizers.find(o => o.id === user.organizerId)?.name
}
