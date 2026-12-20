import type {ReactNode} from 'react'
import type {EventDto} from '@api/types.gen'
import {useUser} from '@contexts/user/UserContext'
import {DisclosureGroup} from '@components/ui/DisclosureGroup'
import {OfficeCheck} from '../../learn/OfficeCheck'
import {PersonalChecklist} from './PersonalChecklist'
import type {VisibleEventApp} from './eventApps'

/** Auch beim Direkteinstieg bleiben die Prüfungen unter dem Arbeitsbereich erreichbar. */
export function EventChecks({
    event,
    apps,
    children,
}: {
    event: EventDto
    apps: VisibleEventApp[]
    children?: ReactNode
}) {
    const user = useUser()
    const areas = apps.find(app => app.id === 'raceOffice')?.visibleAreas.map(area => area.id) ?? []
    return (
        <DisclosureGroup key={JSON.stringify([event.id, user.loggedIn ? user.id : null])}>
            {user.loggedIn && <PersonalChecklist userId={user.id} apps={apps} eventId={event.id} />}
            {children}
            <OfficeCheck event={event} areas={areas} />
        </DisclosureGroup>
    )
}
