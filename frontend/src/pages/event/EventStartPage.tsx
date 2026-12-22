import {TestEventChip} from '@components/event/TestEventChip.tsx'
import {EventChecks} from './EventChecks'
import {PreparationPath} from './PreparationPath'
import {useGuideSource} from '../../learn/useGuideSource'
import {useRefreshAfterChange} from '@utils/eventChange/useRefreshAfterChange'
import {useEventChangeSocket} from '@utils/eventChange/useEventChangeSocket'
import {stretchedPollMs} from '@utils/eventChange/eventChangePush'
import {canRegisterClub} from '@contexts/user/scopeUser.ts'
import {EventGuide} from '../../learn/EventGuide'
import {ReactNode, useState, useEffect} from 'react'
import {
    Box,
    Alert,
    Card,
    Chip,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    Stack,
    Typography,
} from '@mui/material'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import AppsOutlined from '@mui/icons-material/AppsOutlined'
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline'
import Forward from '@mui/icons-material/Forward'
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty'
import PlaceIcon from '@mui/icons-material/Place'
import {format, parseISO} from 'date-fns'
import {formatDueDate} from './eventDetailsLogic.ts'
import {useTranslation} from 'react-i18next'
import {
    getBoards,
    getEventMatches,
    getMaterialOverview,
    getStreamScenes,
    getTimingStations,
} from '@api/sdk.gen.ts'
import {EventDto, MatchForRunningStatusDto} from '@api/types.gen.ts'
import {readEventGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
import {getRegistrationPeriods, getRegistrationState} from '@utils/helpers.ts'
import {
    ButtonLink,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeader,
    SectionHeader,
} from '@components/ui'
import AreaButton from '@components/event/apps/AreaButton.tsx'
import {requestFilterCounts} from '@components/material/materialWorkplace.ts'
import {primaryTextColor, statusTextColor} from '../../theme/themeColors.ts'
import {appPrimaryArea, appReadOnly, areaNameKey, VisibleEventApp} from './eventApps.ts'
import {livestreamStatus, raceOfficePhase, raceOfficeStatus} from './eventAppStatus.ts'
import {eventDateRange} from './eventPageLogic.ts'

type Props = {
    event: EventDto
    eventDays: string[]
    apps: VisibleEventApp[]
    /** Hat der eigene Verein schon gemeldet (nur mit Meldungs-Leserecht OWN verlässlich)? */
    hasOwnRegistration: boolean | null
    daysError?: boolean
    retryDays?: () => void
    daysPending?: boolean
}

/**
 * Startseite der Veranstaltung (Design 5.3, ADR-0112): ersetzt „Übersicht" und „Betrieb". Je
 * eigener App eine Karte mit Zustand und der häufigsten Handlung; darunter, was die Veranstaltung
 * ausmacht (Beschreibung, Ort, Meldezeitraum). Der Hinweis für alle Anzeigen wohnt jetzt im
 * Bereich Renntag des Regattabüros.
 *
 * Zustandszeilen kommen nur aus bestehenden Endpunkten (`eventAppStatus.ts`); Apps ohne günstige
 * Quelle (Schiedsrichter, Sprecher, Helfer) zeigen ihre Beschreibung.
 */
const EventStartPage = ({
    event,
    eventDays,
    apps,
    hasOwnRegistration,
    daysError,
    retryDays,
    daysPending,
}: Props) => {
    const {t} = useTranslation()
    const user = useUser()

    const registrationState = getRegistrationState(event)
    const hasRegistrationPeriod = Boolean(
        event.registrationAvailableFrom || event.registrationAvailableTo,
    )
    const canRegister =
        hasOwnRegistration !== null && canRegisterClub(user) && registrationState !== 'CLOSED'

    const showRaceStatus = apps.some(
        app => app.id === 'raceOffice' && app.visibleAreas.some(a => a.id === 'raceDay'),
    )
    const [version, notify] = useState(0)
    // Zeigt der Weg bis zum Regattatag den nächsten Schritt, ist der die eine gefüllte Aktion.
    const [pathLeads, setPathLeads] = useState(false)
    const {connected} = useEventChangeSocket(showRaceStatus ? event.id : null, () =>
        notify(n => n + 1),
    )
    useEffect(() => {
        if (!showRaceStatus) return
        const online = () => notify(n => n + 1)
        window.addEventListener('online', online)
        return () => window.removeEventListener('online', online)
    }, [showRaceStatus])
    const [offline, setOffline] = useState(false)
    const {
        data: loadedMatches,
        pending: matchesPending,
        error: matchError,
        reload: retryMatches,
    } = useFetch(signal => getEventMatches({signal, path: {eventId: event.id}}), {
        preCondition: () => showRaceStatus,
        deps: [showRaceStatus, event.id, connected],
        autoReloadInterval: stretchedPollMs(30000, connected),
        onPanic: () => setOffline(true),
        onResponse: () => setOffline(false),
    })
    useRefreshAfterChange(version, showRaceStatus, matchesPending, retryMatches)
    const matches = showRaceStatus && !offline ? loadedMatches : null

    const stations = useGuideSource(
        event.id,
        apps.some(app => app.id === 'timing'),
        signal => getTimingStations({signal, path: {eventId: event.id}}),
    )
    const guide = daysError ? (
        <ErrorState
            dense
            onRetry={retryDays}
            message={t('common.load.error.multiple.short', {entity: t('event.eventDay.eventDays')})}
        />
    ) : daysPending ? (
        <LoadingState />
    ) : (
        <EventGuide
            stations={stations}
            event={event}
            days={eventDays}
            version={version}
            connected={connected}
        />
    )
    const range = eventDateRange(eventDays)
    const formatDay = (date: string) => format(parseISO(date), t('format.date'))
    const subtitleParts = [
        range &&
            (range.from === range.to
                ? formatDay(range.from)
                : `${formatDay(range.from)} – ${formatDay(range.to)}`),
        event.location,
    ].filter((part): part is string => Boolean(part))

    const meta = (
        <>
            {event.test && <TestEventChip />}
            {user.checkPrivilege(readEventGlobal) && (
                <Chip
                    size={'small'}
                    variant={'outlined'}
                    icon={event.published ? <CheckCircleOutline /> : undefined}
                    sx={
                        event.published
                            ? {
                                  color: theme => statusTextColor(theme, 'success'),
                                  borderColor: 'currentColor',
                                  '& .MuiChip-icon': {color: 'inherit'},
                              }
                            : undefined
                    }
                    label={
                        event.published ? t('event.published.published') : t('event.published.not')
                    }
                />
            )}
            {hasRegistrationPeriod && <RegistrationChip state={registrationState} />}
        </>
    )

    // Die Einstellungen erreicht man über das Zahnrad der Kopfleiste (Spec 4.1), nicht hier.
    const actions = canRegister ? (
        <RegisterButton eventId={event.id} edit={hasOwnRegistration} />
    ) : undefined

    return (
        <Box>
            <PageHeader
                title={event.name}
                subtitle={subtitleParts.length > 0 ? subtitleParts.join(' · ') : undefined}
                meta={meta}
                actions={actions}
            />
            <Stack useFlexGap gap={{xs: 2, sm: 2.5}}>
                {event.test && <Alert severity={'warning'}>{t('testEvent.startHint')}</Alert>}
                {!daysError && !daysPending && (
                    <PreparationPath event={event} days={eventDays} onNext={setPathLeads} />
                )}
                <EventChecks event={event} apps={apps}>{guide}</EventChecks>
                {showRaceStatus && (matchError || offline) && (
                    <ErrorState dense message={t('appReview.raceError')} onRetry={retryMatches} />
                )}
                {apps.length === 0 ? (
                    <EmptyState
                        icon={<AppsOutlined />}
                        title={t('apps.start.noApps')}
                        description={t('apps.start.noAppsHint')}
                        action={
                            <ButtonLink
                                to={'/results/event/$eventId'}
                                params={{eventId: event.id}}
                                variant={'outlined'}>
                                {t('apps.start.publicPage')}
                            </ButtonLink>
                        }
                    />
                ) : (
                    <Box
                        component="section"
                        aria-label={t('apps.start.appsLabel')}
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 340px),1fr))',
                            gap: {xs: 1.5, sm: 2},
                        }}>
                        {apps.map(app => (
                            <AppRow
                                key={app.id}
                                app={app}
                                event={event}
                                hasOwnRegistration={hasOwnRegistration}
                                quiet={pathLeads}
                                stationCount={
                                    stations.error || stations.stale
                                        ? undefined
                                        : stations.data?.length
                                }
                                matches={matches ?? undefined}
                            />
                        ))}
                    </Box>
                )}

                <EventDetails event={event} />
            </Stack>
        </Box>
    )
}

export const RegistrationChip = ({state}: {state: ReturnType<typeof getRegistrationState>}) => {
    const {t} = useTranslation()
    return (
        <Chip
            size={'small'}
            variant={'outlined'}
            sx={
                state === 'CLOSED'
                    ? undefined
                    : {color: theme => primaryTextColor(theme), borderColor: 'currentColor'}
            }
            label={
                state === 'REGULAR'
                    ? t('event.overview.registration.open')
                    : state === 'LATE'
                      ? t('event.overview.registration.late')
                      : t('event.overview.registration.closed')
            }
        />
    )
}

/** „Jetzt melden" bzw. „Meldung ansehen und ändern" für Vereinskonten. */
export const RegisterButton = ({eventId, edit}: {eventId: string; edit: boolean}) => {
    const {t} = useTranslation()
    return (
        <ButtonLink
            to={'/event/$eventId/register'}
            params={{eventId}}
            variant={'contained'}
            endIcon={<Forward />}>
            {edit ? t('event.registerEdit') : t('event.registerNow')}
        </ButtonLink>
    )
}

/** Eine App auf der Startseite: Symbol, Name, Zustand, häufigste Handlung. */
const AppRow = ({
    app,
    event,
    hasOwnRegistration,
    matches,
    stationCount,
    quiet,
}: {
    stationCount?: number
    app: VisibleEventApp
    event: EventDto
    hasOwnRegistration: boolean | null
    matches: MatchForRunningStatusDto[] | undefined
    /** Eine andere Fläche trägt gerade die gefüllte Hauptaktion der Seite. */
    quiet?: boolean
}) => {
    const {t} = useTranslation()
    const Icon = app.icon
    const user = useUser()
    const phase =
        app.id === 'raceOffice' && matches
            ? raceOfficePhase(matches.length, event.registrationCount ?? 0)
            : undefined
    const office = app.id === 'raceOffice'
    const primary = appPrimaryArea(app, user, phase)
    const readOnly = appReadOnly(app, user)
    return (
        <Card
            component="article"
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: {xs: 1.5, sm: 2},
                p: {xs: 1.5, sm: 2},
                minWidth: 0,
                gridColumn: office ? '1 / -1' : undefined,
                borderColor: office ? 'primary.main' : 'divider',
                backgroundImage: 'none',
            }}>
            <Stack
                direction={'row'}
                useFlexGap
                gap={{xs: 1.5, sm: 2}}
                alignItems="flex-start"
                sx={{flex: 1, minWidth: 0}}>
                <Box
                    aria-hidden
                    sx={{
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        borderRadius: 1,
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: office ? 'primary.main' : 'action.hover',
                        color: office ? 'primary.contrastText' : 'primaryText',
                    }}>
                    <Icon />
                </Box>
                <Box sx={{minWidth: 0}}>
                    <Stack
                        direction="row"
                        flexWrap="wrap"
                        gap={0.75}
                        alignItems="center"
                        sx={{overflowWrap: 'anywhere'}}>
                        <Typography variant={'subtitle1'} component={'h2'} sx={{fontWeight: 600}}>
                            {t(app.nameKey)}
                        </Typography>
                        {readOnly && (
                            <Chip
                                size={'small'}
                                variant={'outlined'}
                                label={t('apps.frame.readOnly')}
                            />
                        )}
                    </Stack>
                    <Typography
                        variant={'body2'}
                        color={'text.secondary'}
                        sx={{overflowWrap: 'anywhere'}}>
                        <AppStatus
                            app={app}
                            event={event}
                            hasOwnRegistration={hasOwnRegistration}
                            stationCount={stationCount}
                            matches={matches ?? undefined}
                        />
                    </Typography>
                </Box>
            </Stack>
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: office
                        ? 'repeat(auto-fit,minmax(min(100%, 10rem),1fr))'
                        : 'minmax(0,1fr)',
                    gap: 1,
                    alignItems: 'stretch',
                    '& .MuiButton-root': {
                        minWidth: 0,
                        minHeight: 44,
                        overflowWrap: 'anywhere',
                        whiteSpace: 'normal',
                    },
                }}>
                <AreaButton
                    eventId={event.id}
                    target={primary.target}
                    variant={office && !quiet ? 'contained' : 'outlined'}
                    sx={{gridColumn: office ? {xs: '1 / -1', sm: 'auto'} : undefined}}>
                    {t('apps.start.openArea', {area: t(areaNameKey(primary))})}
                </AreaButton>
                {office &&
                    app.visibleAreas
                        .filter(a => a.id !== primary.id)
                        .map(a => (
                            <AreaButton
                                key={a.id}
                                eventId={event.id}
                                target={a.target}
                                variant="text"
                                startIcon={<a.icon />}
                                sx={{
                                    minHeight: 44,
                                    justifyContent: {xs: 'flex-start', sm: 'center'},

                                    minWidth: 0,
                                    px: 1,
                                    overflowWrap: 'anywhere',
                                }}>
                                {t(areaNameKey(a))}
                            </AreaButton>
                        ))}
            </Box>
        </Card>
    )
}

/** Zustandszeile einer App; bis die Daten da sind (oder ohne Quelle) die Beschreibung. */
const AppStatus = ({
    app,
    event,
    hasOwnRegistration,
    matches,
    stationCount,
}: {
    stationCount?: number
    app: VisibleEventApp
    event: EventDto
    hasOwnRegistration: boolean | null
    /** Läufe der Veranstaltung (nur Regattabüro, sonst `undefined`). */
    matches: MatchForRunningStatusDto[] | undefined
}): ReactNode => {
    const {t} = useTranslation()
    const has = (id: string) => app.visibleAreas.some(a => a.id === id)
    switch (app.id) {
        case 'raceOffice':
            return has('raceDay') && matches ? (
                <RaceOfficeStatus event={event} matches={matches} />
            ) : (
                t(app.descriptionKey)
            )
        case 'timing':
            return stationCount === undefined
                ? t(app.descriptionKey)
                : stationCount
                  ? t('apps.status.timing.stations', {count: stationCount})
                  : t('apps.status.timing.none')
        case 'boards':
            return <BoardStatus eventId={event.id} fallback={t(app.descriptionKey)} />
        case 'livestream':
            return <LivestreamStatus eventId={event.id} fallback={t(app.descriptionKey)} />
        case 'material':
            return <MaterialStatus eventId={event.id} fallback={t(app.descriptionKey)} />
        case 'club':
            if (hasOwnRegistration === null) return t(app.descriptionKey)
            return hasOwnRegistration
                ? t('apps.status.club.registered')
                : t('apps.status.club.notRegistered')
        default:
            return t(app.descriptionKey)
    }
}

const RaceOfficeStatus = ({
    event,
    matches,
}: {
    event: EventDto
    matches: MatchForRunningStatusDto[]
}): ReactNode => {
    const {t} = useTranslation()
    const registrations = event.registrationCount ?? 0
    // Vorbereitung (noch kein Lauf): Stand der Meldungen statt eines Renntag-Zustands (R-2).
    if (raceOfficePhase(matches.length, registrations) !== 'raceDay') {
        const state = getRegistrationState(event)
        return [
            registrations > 0
                ? t('apps.status.raceOffice.registrations', {count: registrations})
                : t('apps.status.raceOffice.noRegistrations'),
            !event.registrationAvailableFrom && !event.registrationAvailableTo
                ? t('apps.status.raceOffice.noPeriod')
                : state === 'REGULAR'
                  ? t('event.overview.registration.open')
                  : state === 'LATE'
                    ? t('event.overview.registration.late')
                    : t('event.overview.registration.closed'),
        ].join(' · ')
    }
    const status = raceOfficeStatus(matches)
    const parts = [
        status.called > 0
            ? t('apps.status.raceOffice.called', {count: status.called})
            : t('apps.status.raceOffice.none'),
        status.nextStart &&
            t(
                Date.parse(status.nextStart) < Date.now()
                    ? 'appReview.pastStart'
                    : 'apps.status.raceOffice.next',
                {
                    time: format(new Date(status.nextStart), t('format.datetime')),
                },
            ),
    ].filter(Boolean)
    return parts.join(' · ')
}

const BoardStatus = ({eventId, fallback}: {eventId: string; fallback: string}) => {
    const {t} = useTranslation()
    const {data} = useFetch(signal => getBoards({signal, path: {eventId}}), {deps: [eventId]})
    if (!data) return fallback
    return data.length > 0
        ? t('apps.status.boards.count', {count: data.length})
        : t('apps.status.boards.none')
}

const LivestreamStatus = ({eventId, fallback}: {eventId: string; fallback: string}) => {
    const {t} = useTranslation()
    const {data} = useFetch(signal => getStreamScenes({signal, path: {eventId}}), {
        deps: [eventId],
    })
    if (!data) return fallback
    const status = livestreamStatus(data)
    if (status.scenes === 0) return t('apps.status.livestream.none')
    return [
        t('apps.status.livestream.scenes', {count: status.scenes}),
        status.trial > 0 && t('apps.status.livestream.trial', {count: status.trial}),
    ]
        .filter(Boolean)
        .join(' · ')
}

/** Nur für Konten mit eigenem Anbieter; wer GLOBAL ohne Anbieter liest, sieht die Beschreibung. */
const MaterialStatus = ({eventId, fallback}: {eventId: string; fallback: string}) => {
    const {t} = useTranslation()
    const user = useUser()
    const providerId = user.loggedIn ? user.materialProviderId : undefined
    const {data} = useFetch(
        signal => getMaterialOverview({signal, path: {eventId, providerId: providerId ?? ''}}),
        {preCondition: () => providerId !== undefined, deps: [eventId, providerId]},
    )
    if (!data) return fallback
    const open = requestFilterCounts(data.requests).OPEN
    return [
        open > 0 ? t('apps.status.material.open', {count: open}) : t('apps.status.material.none'),
        data.requestsClosed && t('apps.status.material.closed'),
    ]
        .filter(Boolean)
        .join(' · ')
}

/**
 * Was die Veranstaltung ausmacht: Beschreibung, Ort, Meldezeitraum, Zahlungsziel. Stand bis
 * zum 14.11.2026 auf der „Übersicht".
 */
export const EventDetails = ({event}: {event: EventDto}) => {
    const {t} = useTranslation()
    const {registrationPeriod, lateRegistrationPeriod} = getRegistrationPeriods(event, t)
    const hasRegistrationPeriod = Boolean(
        event.registrationAvailableFrom || event.registrationAvailableTo,
    )
    const hasDetails = Boolean(
        event.description ||
            event.location ||
            hasRegistrationPeriod ||
            event.paymentDueBy ||
            event.latePaymentDueBy,
    )
    if (!hasDetails) return null
    return (
        <Card component={'section'} sx={{p: 2, display: 'flex', flexDirection: 'column', gap: 1}}>
            <SectionHeader level={2} title={t('apps.start.details')} />
            {event.description && (
                <Typography sx={{whiteSpace: 'pre-line'}}>{event.description}</Typography>
            )}
            <List disablePadding dense>
                {event.location && (
                    <ListItem disableGutters>
                        <ListItemIcon>
                            <PlaceIcon />
                        </ListItemIcon>
                        <ListItemText primary={event.location} />
                    </ListItem>
                )}
                {hasRegistrationPeriod && (
                    <ListItem disableGutters>
                        <ListItemIcon>
                            <AccessTimeIcon />
                        </ListItemIcon>
                        <ListItemText
                            primary={
                                t('event.registrationAvailable.timespan') +
                                ': ' +
                                registrationPeriod
                            }
                            secondary={
                                lateRegistrationPeriod &&
                                t('event.registrationAvailable.lateTimespan') +
                                    ': ' +
                                    lateRegistrationPeriod
                            }
                        />
                    </ListItem>
                )}
                {(event.paymentDueBy || event.latePaymentDueBy) && (
                    <ListItem disableGutters>
                        <ListItemIcon>
                            <HourglassEmptyIcon />
                        </ListItemIcon>
                        <ListItemText
                            primary={
                                event.paymentDueBy &&
                                t('event.invoice.paymentDueBy') +
                                    ': ' +
                                    formatDueDate(event.paymentDueBy, t('format.date'))
                            }
                            secondary={
                                event.latePaymentDueBy &&
                                t('event.invoice.latePaymentDueBy') +
                                    ': ' +
                                    formatDueDate(event.latePaymentDueBy, t('format.date'))
                            }
                        />
                    </ListItem>
                )}
            </List>
        </Card>
    )
}

export default EventStartPage
