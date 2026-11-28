import {PropsWithChildren} from 'react'
import {useUser} from '@contexts/user/UserContext.ts'
import OrganizerChoice from './OrganizerChoice.tsx'

/**
 * Zeigt die Auswahl des Ausrichters statt des Inhalts, solange jemand mehrere Ausrichter erreicht und keinen
 * gewählt hat (ADR-0127): Seiten mit Daten des Ausrichters (Bereich „Ausrichter“, Rechnungen) bekämen sonst
 * 400 `ORGANIZER_REQUIRED`.
 */
const OrganizerGate = ({children}: PropsWithChildren) => {
    const user = useUser()
    const needsChoice = user.loggedIn && user.organizers.length > 1 && !user.organizerId
    return needsChoice ? <OrganizerChoice /> : <>{children}</>
}

export default OrganizerGate
