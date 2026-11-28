import {Outlet} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import OrganizerChoice from '@components/organizer/OrganizerChoice.tsx'

/**
 * Rahmen des Bereichs „Ausrichter“ (ADR-0127): Wer mehrere Ausrichter erreicht und keinen gewählt hat,
 * bekommt die Auswahl statt der Seite; sonst die Seite.
 */
const OrganizerAreaLayout = () => {
    const user = useUser()
    const needsChoice = user.loggedIn && user.organizers.length > 1 && !user.organizerId
    return needsChoice ? <OrganizerChoice /> : <Outlet />
}

export default OrganizerAreaLayout
