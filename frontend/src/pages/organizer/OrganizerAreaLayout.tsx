import {Outlet} from '@tanstack/react-router'
import OrganizerGate from '@components/organizer/OrganizerGate.tsx'

/**
 * Rahmen des Bereichs „Ausrichter“ (ADR-0127): Wer mehrere Ausrichter erreicht und keinen gewählt hat,
 * bekommt die Auswahl statt der Seite; sonst die Seite.
 */
const OrganizerAreaLayout = () => (
    <OrganizerGate>
        <Outlet />
    </OrganizerGate>
)

export default OrganizerAreaLayout
