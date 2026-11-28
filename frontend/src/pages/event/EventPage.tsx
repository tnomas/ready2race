import {lazy, ReactNode, Suspense, useEffect, useMemo, useState} from 'react'
import {Box, Button, Card, Stack, Tab, Tabs, Typography} from '@mui/material'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {eventIndexRoute, eventRoute} from '@routes'
import {getEvent, getEventDays, getRegistrationsForEvent} from '@api/sdk.gen.ts'
import {EventDto} from '@api/types.gen.ts'
import {
    updateBoardGlobal,
    updateExecutionGlobal,
    updateTimingGlobal,
} from '@authorization/privileges.ts'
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
import {ErrorState, LoadingState, PageHeader, TextLink} from '@components/ui'
import CompetitionsAndEventDays from '@components/event/CompetitionsAndEventDays.tsx'
import EventNoticeDialog from '@components/eventNotice/EventNoticeDialog.tsx'
import EventNoticeBanner from '@components/eventNotice/EventNoticeBanner.tsx'
import AreaButton from '@components/event/apps/AreaButton.tsx'
import {
    areaLink,
    appSettingsVisible,
    areaViews,
    EVENT_APPS,
    EventArea,
    EventTabKey,
    locateInEvent,
    resolveEventTab,
    startPageRedirect,
    visibleEventApps,
} from './eventApps.ts'
import EventStartPage, {EventDetails, RegisterButton} from './EventStartPage.tsx'
import {
    landingCarry,
    parseSettingsParam,
    settingsWaitsForLanding,
    settingsWorkplaceTarget,
} from './appSettingsLogic.ts'
import {useAppSettings, useAppSettingsChanged} from '@components/appbar/appSettingsContext.ts'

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
const InvoicesTab = lazy(() => loadChunk(() => import('./tabs/InvoicesTab.tsx')))
const ResultsTab = lazy(() => loadChunk(() => import('./tabs/ResultsTab.tsx')))
const TimingStationPanel = lazy(() =>
    loadChunk(() => import('@components/event/timing/TimingStationPanel.tsx')),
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

    const {data, error, reload} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
    // Änderungen aus der Seitenfläche der Einstellungen zeigen sich sofort (ADR-0116).
    useAppSettingsChanged(reload)

    // `?settings=<app>[.<abschnitt>]` öffnet die Seitenfläche (Sprung aus alten Adressen, Band,
    // Wettkampf) und verschwindet danach aus der Adresse.
    const search = eventIndexRoute.useSearch()
    const appSettings = useAppSettings()
    const settingsRequest = parseSettingsParam(search.settings, search.pane)
    // Zeitnahme und Livestream richtet man in ihrem Arbeitsplatz ein (ADR-0118):
    // `?settings=timing|livestream` führt dorthin — aber nur, wer das Zahnrad der App sieht; alle
    // anderen bleiben auf der Startseite (sonst endete der Sprung in einer Sperre oder einem
    // Arbeitsplatz, den das App-Verzeichnis ihnen gar nicht zeigt).
    const workplaceTarget = settingsRequest ? settingsWorkplaceTarget(settingsRequest) : null
    const workplaceApp = EVENT_APPS.find(a => a.id === settingsRequest?.app)
    const workplaceSetup =
        workplaceTarget && workplaceApp && appSettingsVisible(workplaceApp, user)
            ? workplaceTarget
            : null
    // Wer nur eine App bedient, wird von der Startseite in sie weitergeleitet. Der Sprung ins
    // Einrichten hat Vorrang – sonst überholte die Weiterleitung ihn. Erst mit den Apps der
    // Veranstaltung (`activeApps`, ADR-0125): vorher gälten alle als aktiviert, und die Weiterleitung
    // führte in eine abgeschaltete App („nicht aktiviert“) statt auf die Startseite.
    const redirectArea =
        activeTab === null && !workplaceSetup && user.activeApps !== undefined
            ? startPageRedirect(user)
            : null
    // Leitet die Startseite weiter, öffnet die Fläche erst am Ziel – sie gehört zu ihrem Ort, der
    // Wechsel schlösse sie sonst gleich wieder. Die Weiterleitung nimmt `?settings=` dafür mit.
    const settingsWaiting = settingsWaitsForLanding({
        onStartPage: activeTab === null,
        workplaceSetup: workplaceSetup !== null,
        appsKnown: user.activeApps !== undefined,
        redirects: redirectArea !== null,
    })
    useEffect(() => {
        if (!settingsRequest || !appSettings.available || settingsWaiting) return
        if (workplaceTarget) {
            void navigate(
                workplaceSetup
                    ? {...areaLink(eventId, workplaceSetup), replace: true}
                    : {
                          to: '/event/$eventId',
                          params: {eventId},
                          search: {tab: search.tab, day: search.day},
                          replace: true,
                      },
            )
            return
        }
        appSettings.open(settingsRequest)
        void navigate({
            to: '/event/$eventId',
            params: {eventId},
            search: {tab: search.tab, day: search.day},
            replace: true,
        })
        // nur wenn der Parameter kommt
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search.settings, search.pane, appSettings.available, settingsWaiting])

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
        const link = areaLink(eventId, redirectArea.target)
        // Nur ein Reiter der Veranstaltungsseite trägt die Fläche (`?settings=`).
        const carry =
            redirectArea.target.kind === 'tab'
                ? {
                      search: {
                          tab: redirectArea.target.tab,
                          ...landingCarry({settings: search.settings, pane: search.pane}),
                      },
                  }
                : {}
        void navigate({...link, ...carry, replace: true})
    }, [redirectArea, eventId, navigate, search.settings, search.pane])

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
    // „Hinweis schalten" (Handlung im Renntag); `?notice=true` öffnet ihn direkt — der Sprung aus
    // den Apps Anzeigen und Sprecher.
    const {notice: noticeRequested} = eventIndexRoute.useSearch()
    const [noticeOpen, setNoticeOpen] = useState(false)
    const closeNotice = () => {
        setNoticeOpen(false)
        if (noticeRequested) {
            void navigate({
                to: '/event/$eventId',
                params: {eventId},
                search: {tab: 'schedule'},
                replace: true,
            })
        }
    }

    const place = locateInEvent({segment: null, tab}, user)
    const area: EventArea | null = place?.area ?? null
    const views = area ? areaViews(area) : []
    const leitstand = place?.app.visibleAreas.find(a => a.id === 'leitstand')

    const title = area ? t(area.labelKey) : ''

    // Den Hinweis für alle schaltet der Renntag oder wer die Anzeigen bedient (wie der Server).
    const canSetNotice =
        user.checkPrivilege(updateExecutionGlobal) || user.checkPrivilege(updateBoardGlobal)
    const canShareStations = user.checkPrivilege(updateTimingGlobal)
    const registrationOpen = getRegistrationState(event) !== 'CLOSED'

    const actions: ReactNode = (() => {
        switch (tab) {
            // Der Hinweis für alle ist eine Handlung am Renntag, keine Einstellung (Design 7.3);
            // die Lesesicht sieht nur den geschalteten Hinweis.
            case 'schedule':
                return canSetNotice ? (
                    <Button
                        variant={'outlined'}
                        startIcon={<CampaignOutlined />}
                        onClick={() => setNoticeOpen(true)}
                        sx={{minHeight: 44}}>
                        {t('event.notice.action')}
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
                        {/* Der geschaltete Hinweis für alle steht über dem Band, wie auf den
                            Anzeigen; geschaltet wird er über „Hinweis schalten" im Kopf. */}
                        {event.notice && <EventNoticeBanner notice={event.notice} />}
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
                            {canShareStations
                                ? t('apps.stations.hint')
                                : t('apps.stations.hintOpen')}
                        </Typography>
                        {/* Angelegt und eingestellt wird auf der Strecke im Leitstand (ADR-0118). */}
                        {canShareStations && (
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {t('apps.stations.setupHint')}{' '}
                                <TextLink
                                    {...areaLink(eventId, {
                                        kind: 'workplace',
                                        workplace: 'leitstand',
                                        setup: true,
                                    })}>
                                    {t('apps.stations.setupLink')}
                                </TextLink>
                            </Typography>
                        )}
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
            {tab === 'schedule' && canSetNotice && (
                <EventNoticeDialog
                    open={noticeOpen || noticeRequested === true}
                    onClose={closeNotice}
                    eventId={eventId}
                    notice={event.notice}
                    onChanged={reloadEvent}
                />
            )}
        </Box>
    )
}

export default EventPage
