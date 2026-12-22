import {Box} from '@mui/material'
import {useEntityAdministration} from '@utils/hooks.ts'
import EventTable from '@components/event/EventTable.tsx'
import EventDialog from '@components/event/EventDialog.tsx'
import {useTranslation} from 'react-i18next'
import {EventDto} from '@api/types.gen.ts'
import {PageHeader} from '@components/ui'

const EventsPage = () => {
    const {t} = useTranslation()

    // Bearbeitet wird eine Veranstaltung auf ihrer Einstellungsseite (ADR-0131), nicht hier.
    const administrationProps = useEntityAdministration<EventDto>(t('event.event'), {
        entityUpdate: false,
    })

    return (
        <Box>
            <PageHeader title={t('event.events')} scope={'organizer'} />
            {/* Ohne Tabellentitel: der Seitenkopf trägt ihn bereits. */}
            <EventTable {...administrationProps.table} />
            <EventDialog {...administrationProps.dialog} />
        </Box>
    )
}

export default EventsPage
