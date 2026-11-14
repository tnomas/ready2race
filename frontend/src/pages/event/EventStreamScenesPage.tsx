import {Box} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import StreamScenesPanel from '@components/event/stream/StreamScenesPanel'
import {eventStreamScenesRoute} from '@routes'

/**
 * Die Verwaltungsseite der Livestream-Szenen. Bis zum 31.08.2026 wohnte sie mit der
 * Board-Verwaltung zusammen auf der Info-Seite (`EventInfoPage`) — Entscheidung von Thomas:
 * öffentliche Anzeigen und Livestream sind zwei verschiedene Aufgaben mit zwei verschiedenen
 * Rollen und gehören getrennt aufgeführt. Seit dem 14.11.2026 der Bereich „Szenen" der App
 * Livestream (ADR-0112).
 *
 * Kein eigener Privilegien-Check im Rumpf: die Route (`eventStreamScenesRoute`) lässt nur
 * READ STREAM oder READ EVENT durch — dieselbe Tür wie das Kontroll-Panel.
 */
const EventStreamScenesPage = () => {
    const {t} = useTranslation()
    const {eventId} = eventStreamScenesRoute.useParams()

    return (
        <Box>
            <PageHeader title={t('apps.areas.scenes')} />
            <StreamScenesPanel eventId={eventId} />
        </Box>
    )
}

export default EventStreamScenesPage
