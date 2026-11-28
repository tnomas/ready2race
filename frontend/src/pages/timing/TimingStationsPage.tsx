import {Alert, Box} from '@mui/material'
import {useEffect} from 'react'
import {useTranslation} from 'react-i18next'
import {getEvent, getTimingStations} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import {LoadingState} from '@components/ui'
import StationCaptureList from '@components/timing/StationCaptureList.tsx'
import WorkplaceBar, {WorkplaceCloseAction} from '@components/workplace/WorkplaceBar.tsx'

export type TimingStationsPageProps = {
    eventId: string
    /** „Schließen“ aus `useWorkplaceClose('stations', …)`: Fenster schließen, Startseite, Konto-Menü. */
    close: WorkplaceCloseAction
}

/**
 * Die Posten-Seite der Zeitnahme (Spec 5.2): der Arbeitsplatz für alle, die Posten besetzen, aber den
 * Leitstand nicht bedienen (APP_TIMING, etwa eine eigene Rolle nur zum Erfassen). Im Kleid der
 * Arbeitsplätze (eigenes Fenster, `WorkplaceBar`), schlank: die Posten mit „Erfassung öffnen“ und
 * der Weg in die mobile Erfassung. Ein Zahnrad gibt es nicht – eingerichtet wird im Leitstand.
 */
const TimingStationsPage = ({eventId, close}: TimingStationsPageProps) => {
    const {t} = useTranslation()
    useDocumentTitle(t('workplace.names.stations'))

    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
    const {
        data: stations,
        error,
        reload,
    } = useFetch(signal => getTimingStations({signal, path: {eventId}}), {deps: [eventId]})

    // Posten kommen und gehen im Leitstand; wer zurück in den Tab kommt, sieht den aktuellen Stand.
    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === 'visible') reload()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => document.removeEventListener('visibilitychange', onVisible)
    }, [reload])

    return (
        // Wie Leitstand und Erfassung: aus dem Fluss genommen über dem Rahmen der Hauptanwendung
        // (unter den Dialog- und Meldungsebenen von MUI).
        <Box
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: theme => theme.zIndex.drawer + 1,
                bgcolor: 'background.default',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                pt: 'env(safe-area-inset-top)',
                pb: 'env(safe-area-inset-bottom)',
                pl: 'env(safe-area-inset-left)',
                pr: 'env(safe-area-inset-right)',
            }}>
            <WorkplaceBar
                title={t('workplace.names.stations')}
                eventName={event?.name}
                close={close}
            />
            <Box sx={{flexGrow: 1, minHeight: 0, overflowY: 'auto', p: 2}}>
                <Box sx={{maxWidth: 880, mx: 'auto'}}>
                    {error ? (
                        <Alert severity={'error'}>{t('timing.stationList.loadError')}</Alert>
                    ) : stations === null ? (
                        <LoadingState />
                    ) : (
                        <StationCaptureList
                            eventId={eventId}
                            stations={stations}
                            emptyText={t('timing.stationList.emptyOpen')}
                        />
                    )}
                </Box>
            </Box>
        </Box>
    )
}

export default TimingStationsPage
