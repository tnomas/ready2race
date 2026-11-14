import {lazy, ReactNode, Suspense, useEffect, useMemo, useState} from 'react'
import {Box, Button, Card, Stack, Tab, Tabs, Typography} from '@mui/material'
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {eventIndexRoute, eventRoute} from '@routes'
import {getEvent, getEventDays, getRegistrationsForEvent} from '@api/sdk.gen.ts'
import {EventDto} from '@api/types.gen.ts'
import {updateEventGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
import {getRegistrationState} from '@utils/helpers.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import {loadChunk} from '@utils/chunkReload.ts'
import {
    browserStore,
    forgetLastEvent,
    forgetsLastEvent,
    readLastEvent,
} from '@utils/navigation/lastEvent.ts'
import {ErrorState, LoadingState, PageHeader} from '@components/ui'
import CompetitionsAndEventDays from '@components/event/CompetitionsAndEventDays.tsx'
import EventNoticeCard from '@components/eventNotice/EventNoticeCard.tsx'
import AreaButton from '@components/event/apps/AreaButton.tsx'
import {
    areaLink,
    areaViews,
    EventArea,
    EventTabKey,
    locateInEvent,
    resolveEventTab,
    startPageRedirect,
    visibleEventApps,
} from './eventApps.ts'
import EventStartPage, {EventDetails, RegisterButton} from './EventStartPage.tsx'

// Bereiche mit schweren Abhängigkeiten (Zeitplan mit Drag-and-drop, Schichtplan-Kalender,
// PDF-Dialoge, Rechnungen) laden erst, wenn sie gezeigt werden. `loadChunk` lädt nach einem
// Deployment einmal neu, statt an einem alten Stück zu hängen.
const EventSchedule = lazy(() =>
    loadChunk(() => import('@components/event/schedule/EventSchedule.tsx')),
)
const EventRegistrations = lazy(() =>
    loadChunk(() => import('@components/event/competition/registration/EventRegistrations.tsx')),
)
const ParticipantsTab = lazy(() => loadChunk(() => import('./tabs/ParticipantsTab.tsx')))
const OrganizationTab = lazy(() => loadChunk(() => import('./tabs/OrganizationTab.tsx')))
const SettingsTab = lazy(() => loadChunk(() => import('./tabs/SettingsTab.tsx')))
const InvoicesTab = lazy(() => loadChunk(() => import('./tabs/InvoicesTab.tsx')))
const ResultsTab = lazy(() => loadChunk(() => import('./tabs/ResultsTab.tsx')))
const TimingStationPanel = lazy(() =>
    loadChunk(() => import('@components/event/timing/TimingStationPanel.tsx')),
)
const ManageRunningMatchesDialog = lazy(() =>
    loadChunk(() => import('@components/event/match/ManageRunningMatchesDialog.tsx')),
)

/**
 * Die Veranstaltungsseite `/event/$eventId` (ADR-0112): ohne `?tab=` die Startseite mit den
 * eigenen Apps, mit `?tab=` ein Bereich einer App. Welcher Reiter zu welcher App gehört und wer
 * ihn sieht, steht im App-Verzeichnis (`eventApps.ts`); ein unbekannter oder nicht erlaubter
 * Reiter (auch die alten `general` und `betrieb`) zeigt die Startseite. Wer genau eine App hat,
 * wird von der Startseite in sie weitergeleitet.
 */
const EventPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()

    const {eventId} = eventRoute.useParams()
    const {tab} = eventIndexRoute.useSearch()

    const activeTab = resolveEventTab(tab, user)
    const apps = useMemo(() => visibleEventApps(user), [user])
    const redirectArea = activeTab === null ? startPageRedirect(user) : null

    const {data, error, reload} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })

    // Zeitraum für den Kopf der Startseite aus den Tagen; ohne Tage bleibt er einfach weg.
    const {data: eventDays} = useFetch(
        signal => getEventDays({signal, path: {eventId}, query: {limit: 100}}),
        {deps: [eventId]},
    )

    // Hat der eigene Verein schon gemeldet? Verlässlich nur mit Leserecht im Umfang OWN: dann
    // liefert die Meldungsliste genau die Meldung(en) des eigenen Vereins.
    const ownRegistrationScope =
        user.loggedIn &&
        Boolean(user.clubId) &&
        user.getPrivilegeScope('READ', 'REGISTRATION') === 'OWN'
    const {data: ownRegistrations} = useFetch(
        signal => getRegistrationsForEvent({signal, path: {eventId}, query: {limit: 1}}),
        {preCondition: () => ownRegistrationScope, deps: [eventId, ownRegistrationScope]},
    )
    const hasOwnRegistration = ownRegistrationScope && (ownRegistrations?.pagination.total ?? 0) > 0

    useDocumentTitle(data?.name)

    // Die gemerkte Veranstaltung ist nicht (mehr) sichtbar: vergessen und in die Liste — so endet
    // die Landung auf `/` nie auf einer Fehlerseite. Direkt geöffnete Links zeigen den Fehler
    // (gemerkt wird erst eine geladene Veranstaltung, siehe EventSwitcher).
    const errorStatus = error?.status
    const gone = errorStatus === 404 || errorStatus === 403
    useEffect(() => {
        if (forgetsLastEvent(readLastEvent(browserStore()), eventId, errorStatus)) {
            forgetLastEvent(browserStore())
            void navigate({to: '/event', replace: true})
        }
    }, [errorStatus, eventId, navigate])

    // Genau eine App: die Startseite führt direkt hinein (Design 5.2).
    useEffect(() => {
        if (redirectArea === null) return
        void navigate({...areaLink(eventId, redirectArea.target), replace: true})
    }, [redirectArea, eventId, navigate])

    if (!data) {
        if (error) {
            return (
                <Box>
                    <PageHeader title={t('event.event')} />
                    <ErrorState
                        message={
                            gone ? t('event.overview.notFound') : t('event.overview.loadError')
                        }
                        onRetry={reload}
                    />
                </Box>
            )
        }
        return <LoadingState variant={'page'} />
    }

    if (activeTab === null) {
        if (redirectArea !== null) return <LoadingState variant={'page'} />
        return (
            <EventStartPage
                event={data}
                reloadEvent={reload}
                eventDays={eventDays?.data.map(d => d.date) ?? []}
                apps={apps}
                hasOwnRegistration={hasOwnRegistration}
            />
        )
    }

    return (
        <EventAreaPage
            event={data}
            reloadEvent={reload}
            tab={activeTab}
            hasOwnRegistration={hasOwnRegistration}
        />
    )
}

/** Ein Bereich einer App auf der Veranstaltungsseite (`?tab=`). */
const EventAreaPage = ({
    event,
    reloadEvent,
    tab,
    hasOwnRegistration,
}: {
    event: EventDto
    reloadEvent: () => void
    tab: EventTabKey
    hasOwnRegistration: boolean
}) => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()
    const eventId = event.id
    const [manageRunningOpen, setManageRunningOpen] = useState(false)

    const place = locateInEvent({segment: null, tab}, user)
    const area: EventArea | null = place?.area ?? null
    const views = area ? areaViews(area) : []
    const leitstand = place?.app.visibleAreas.find(a => a.id === 'leitstand')

    const title = area ? t(area.labelKey) : t('apps.frame.settings')

    const canManage = user.checkPrivilege(updateEventGlobal)
    const registrationOpen = getRegistrationState(event) !== 'CLOSED'

    const actions: ReactNode = (() => {
        switch (tab) {
            // „Laufende Läufe verwalten" (A2 ersetzt den Dialog durch das Band „Jetzt"): nur mit
            // UPDATE EVENT — der Server verlangt es zum Umlegen, früher stand der Knopf schon mit
            // dem Leserecht da und endete im 403.
            case 'schedule':
                return canManage && !event.challengeEvent ? (
                    <Button
                        variant={'outlined'}
                        startIcon={<PlayCircleOutlined />}
                        onClick={() => setManageRunningOpen(true)}>
                        {t('event.competition.execution.match.manageRunning')}
                    </Button>
                ) : undefined
            case 'stations':
                return leitstand ? (
                    <AreaButton eventId={eventId} target={leitstand.target} variant={'contained'}>
                        {t('apps.start.openArea', {area: t(leitstand.labelKey)})}
                    </AreaButton>
                ) : undefined
            case 'registrations':
                return place?.app.id === 'club' &&
                    user.loggedIn &&
                    user.clubId &&
                    registrationOpen ? (
                    <RegisterButton eventId={eventId} edit={hasOwnRegistration} />
                ) : undefined
            default:
                return undefined
        }
    })()

    const panel = (() => {
        switch (tab) {
            case 'competitions':
                return <CompetitionsAndEventDays isChallengeEvent={event.challengeEvent} />
            case 'settings':
                return <SettingsTab event={event} reloadEvent={reloadEvent} />
            case 'registrations':
                return (
                    <Stack spacing={3}>
                        {place?.app.id === 'club' && <EventDetails event={event} />}
                        <EventRegistrations
                            registrationsFinalized={event.registrationsFinalized}
                            eventDto={event}
                            reloadEvent={reloadEvent}
                        />
                    </Stack>
                )
            case 'participants':
                return <ParticipantsTab event={event} />
            case 'invoices':
                return <InvoicesTab event={event} reloadEvent={reloadEvent} />
            case 'schedule':
                return (
                    <Stack spacing={3}>
                        {/* Hinweis für alle (Wetterwarnung u. ä.): erscheint auf allen öffentlichen
                            Anzeigen und im Schiedsrichter-Dashboard; bis 14.11.2026 auf der
                            Übersicht, seitdem im Renntag des Regattabüros (Design 5.4). */}
                        {canManage && (
                            <EventNoticeCard
                                eventId={eventId}
                                notice={event.notice}
                                onChanged={reloadEvent}
                            />
                        )}
                        <EventSchedule event={event} />
                    </Stack>
                )
            case 'organization':
                return <OrganizationTab eventId={eventId} />
            case 'results':
                return <ResultsTab event={event} />
            case 'stations':
                // Bis 14.11.2026 unten im Betrieb; die Posten gehören der App Zeitnahme.
                return (
                    <Card sx={{p: 2, display: 'flex', flexDirection: 'column', gap: 1}}>
                        <TimingStationPanel />
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('apps.stations.hint')}
                        </Typography>
                    </Card>
                )
        }
    })()

    return (
        <Box>
            <PageHeader title={title} actions={actions} />
            {views.length > 1 && (
                <Tabs
                    value={tab}
                    onChange={(_, next: EventTabKey) =>
                        void navigate({
                            to: '/event/$eventId',
                            params: {eventId},
                            search: {tab: next},
                        })
                    }
                    variant={'scrollable'}
                    allowScrollButtonsMobile
                    sx={{mb: 3, borderBottom: 1, borderColor: 'divider'}}>
                    {views.map(view => (
                        <Tab
                            key={view}
                            value={view}
                            label={t(`apps.views.${view as 'registrations' | 'participants'}`)}
                            sx={{cursor: 'pointer'}}
                        />
                    ))}
                </Tabs>
            )}
            <Box component={'section'} aria-label={title}>
                <Suspense fallback={<LoadingState />}>{panel}</Suspense>
            </Box>
            {manageRunningOpen && (
                <Suspense fallback={null}>
                    <ManageRunningMatchesDialog
                        open={manageRunningOpen}
                        onClose={() => setManageRunningOpen(false)}
                        eventId={eventId}
                    />
                </Suspense>
            )}
        </Box>
    )
}

export default EventPage
