import {lazy, ReactNode, Suspense, useEffect, useMemo, useState} from 'react'
import {Box, Button, Stack, Tab, Tabs} from '@mui/material'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {eventIndexRoute, eventRoute} from '@routes'
import {getEvent, getEventDays, getRegistrationsForEvent} from '@api/sdk.gen.ts'
import {EventDto, EventRegistrationViewDto} from '@api/types.gen.ts'
import {updateBoardGlobal, updateExecutionGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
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
import EventNoticeDialog from '@components/eventNotice/EventNoticeDialog.tsx'
import EventNoticeBanner from '@components/eventNotice/EventNoticeBanner.tsx'
import ClubRegistrationStatus from '@components/eventRegistration/ClubRegistrationStatus.tsx'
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
import {PersonalChecklist} from './PersonalChecklist'
import EventStartPage, {EventDetails} from './EventStartPage.tsx'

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

    // Wer nur eine App bedient, wird von der Startseite in sie weitergeleitet. Erst mit den Apps der
    // Veranstaltung (`activeApps`, ADR-0125): vorher gälten alle als aktiviert, und die Weiterleitung
    // führte in eine abgeschaltete App („nicht aktiviert“) statt auf die Startseite. Alte Adressen
    // der Einstellungen (`?settings=`) leitet schon die Route weiter.
    const directEntry = user.activeApps !== undefined ? startPageRedirect(user) : null

    const redirectArea = activeTab === null ? directEntry : null

    // Zeitraum für den Kopf der Startseite aus den Tagen; ohne Tage bleibt er einfach weg.
    const {
        data: eventDays,
        error: daysError,
        pending: daysPending,
        reload: retryDays,
    } = useFetch(signal => getEventDays({signal, path: {eventId}, query: {limit: 100}}), {
        deps: [eventId],
    })

    // Hat der eigene Verein schon gemeldet? Verlässlich nur mit Leserecht im Umfang OWN: dann
    // liefert die Meldungsliste genau die Meldung(en) des eigenen Vereins.
    const ownRegistrationScope =
        user.loggedIn &&
        Boolean(user.clubId) &&
        user.getPrivilegeScope('READ', 'REGISTRATION') === 'OWN'
    const {
        data: ownRegistrations,
        error: ownError,
        reload: retryOwn,
    } = useFetch(signal => getRegistrationsForEvent({signal, path: {eventId}, query: {limit: 1}}), {
        preCondition: () => ownRegistrationScope,
        deps: [eventId, ownRegistrationScope],
    })
    const hasOwnRegistration =
        ownRegistrationScope && !ownRegistrations
            ? null
            : (ownRegistrations?.pagination.total ?? 0) > 0
    // Die Meldung selbst für den Reiter „Meine Meldung“; `undefined`, solange sie lädt.
    const ownRegistration = ownRegistrations ? (ownRegistrations.data[0] ?? null) : undefined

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
            <>
                {' '}
                {ownError && (
                    <ErrorState dense onRetry={retryOwn} message={t('appReview.entriesError')} />
                )}
                <EventStartPage
                    daysPending={daysPending}
                    daysError={!!daysError}
                    retryDays={retryDays}
                    event={data}
                    eventDays={eventDays?.data.map(d => d.date) ?? []}
                    apps={apps}
                    hasOwnRegistration={hasOwnRegistration}
                />
            </>
        )
    }

    return (
        <>
            {' '}
            {ownError && (
                <ErrorState dense onRetry={retryOwn} message={t('appReview.entriesError')} />
            )}
            <EventAreaPage
                event={data}
                reloadEvent={reload}
                tab={activeTab}
                ownRegistration={ownRegistration}
                ownRegistrationFailed={!!ownError}
                reloadOwnRegistration={retryOwn}
            />
            {user.loggedIn && directEntry && (
                <Box sx={{mt: 2}}>
                    <PersonalChecklist
                        key={JSON.stringify([user.id, eventId])}
                        userId={user.id}
                        apps={apps}
                        eventId={eventId}
                    />
                </Box>
            )}
        </>
    )
}

/** Ein Bereich einer App auf der Veranstaltungsseite (`?tab=`). */
const EventAreaPage = ({
    event,
    reloadEvent,
    tab,
    ownRegistration,
    ownRegistrationFailed,
    reloadOwnRegistration,
}: {
    event: EventDto
    reloadEvent: () => void
    tab: EventTabKey
    /** Meldung des eigenen Vereins: `null` = keine, `undefined` = lädt (nur Vereinskonten). */
    ownRegistration: EventRegistrationViewDto | null | undefined
    ownRegistrationFailed: boolean
    reloadOwnRegistration: () => void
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

    const title = area ? t(area.labelKey) : ''

    // Den Hinweis für alle schaltet der Renntag oder wer die Anzeigen bedient (wie der Server).
    const canSetNotice =
        user.checkPrivilege(updateExecutionGlobal) || user.checkPrivilege(updateBoardGlobal)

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
            default:
                return undefined
        }
    })()

    const panel = (() => {
        switch (tab) {
            case 'competitions':
                return <CompetitionsAndEventDays isChallengeEvent={event.challengeEvent} />
            case 'registrations':
                // Der Verein sieht seinen Stand mit dem nächsten Schritt (die Hauptaktion steht
                // in der Karte, nicht im Kopf), das Regattabüro die Tabelle aller Meldungen.
                return place?.app.id === 'club' ? (
                    <Stack spacing={{xs: 2, sm: 3}}>
                        {!ownRegistrationFailed && (
                            <ClubRegistrationStatus
                                event={event}
                                registration={ownRegistration}
                                onChanged={reloadOwnRegistration}
                            />
                        )}
                        <EventDetails event={event} />
                    </Stack>
                ) : (
                    <Stack spacing={{xs: 2, sm: 3}}>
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
                    <Stack spacing={{xs: 2, sm: 3}}>
                        {/* Der geschaltete Hinweis für alle steht über dem Band, wie auf den
                            Anzeigen; geschaltet wird er über „Hinweis schalten" im Kopf. */}
                        {event.notice && <EventNoticeBanner notice={event.notice} />}
                        <EventSchedule key={event.id} event={event} />
                    </Stack>
                )
            case 'organization':
                return <OrganizationTab eventId={eventId} />
            case 'results':
                return <ResultsTab event={event} />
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
                    sx={{mb: 2, borderBottom: 1, borderColor: 'divider'}}>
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
