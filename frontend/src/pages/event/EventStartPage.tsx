import {EventGuide} from '../../learn/EventGuide'
import {ReactNode} from 'react'
import {
    Box,
    Card,
    Chip,
    Divider,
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
import {ButtonLink, EmptyState, PageHeader, SectionHeader} from '@components/ui'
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
    hasOwnRegistration: boolean
}

/**
 * Startseite der Veranstaltung (Design 5.3, ADR-0112): ersetzt „Übersicht" und „Betrieb". Je
 * eigener App eine Zeile mit Zustand und der häufigsten Handlung; darunter, was die Veranstaltung
 * ausmacht (Beschreibung, Ort, Meldezeitraum). Der Hinweis für alle Anzeigen wohnt jetzt im
 * Bereich Renntag des Regattabüros.
 *
 * Zustandszeilen kommen nur aus bestehenden Endpunkten (`eventAppStatus.ts`); Apps ohne günstige
 * Quelle (Schiedsrichter, Sprecher, Helfer) zeigen ihre Beschreibung.
 */
const EventStartPage = ({event, eventDays, apps, hasOwnRegistration}: Props) => {
    const {t} = useTranslation()
    const user = useUser()

    const registrationState = getRegistrationState(event)
    const hasRegistrationPeriod = Boolean(
        event.registrationAvailableFrom || event.registrationAvailableTo,
    )
    const canRegister = user.loggedIn && Boolean(user.clubId) && registrationState !== 'CLOSED'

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
            <Stack spacing={3}>
                <EventGuide event={event} days={eventDays.length} />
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
                    <Card
                        component={'section'}
                        aria-label={t('apps.start.appsLabel')}
                        sx={{p: 0, overflow: 'hidden'}}>
                        <Stack divider={<Divider flexItem />}>
                            {apps.map(app => (
                                <AppRow
                                    key={app.id}
                                    app={app}
                                    event={event}
                                    hasOwnRegistration={hasOwnRegistration}
                                />
                            ))}
                        </Stack>
                    </Card>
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
}: {
    app: VisibleEventApp
    event: EventDto
    hasOwnRegistration: boolean
}) => {
    const {t} = useTranslation()
    const Icon = app.icon
    const user = useUser()
    // Regattabüro: alle Läufe (auch gewertete), damit die Vorbereitung vom Renntag unterscheidbar
    // ist (R-2); der Zustand rechnet die offenen selbst heraus.
    const raceOfficeMatches =
        app.id === 'raceOffice' && app.visibleAreas.some(a => a.id === 'raceDay')
    const {data: matches} = useFetch(
        signal => getEventMatches({signal, path: {eventId: event.id}}),
        {preCondition: () => raceOfficeMatches, deps: [event.id, raceOfficeMatches]},
    )
    const phase = matches
        ? raceOfficePhase(matches.length, event.registrationCount ?? 0)
        : undefined
    const primary = appPrimaryArea(app, user, phase)
    const readOnly = appReadOnly(app, user)
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: {xs: 'column', sm: 'row'},
                alignItems: {xs: 'stretch', sm: 'center'},
                gap: {xs: 1.5, sm: 2},
                px: {xs: 2, sm: 3},
                py: 2,
            }}>
            <Stack direction={'row'} spacing={2} alignItems={'center'} sx={{flex: 1, minWidth: 0}}>
                <Box
                    aria-hidden
                    sx={{
                        width: 40,
                        height: 40,
                        flexShrink: 0,
                        borderRadius: 1,
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: 'action.hover',
                        color: 'primary.main',
                    }}>
                    <Icon />
                </Box>
                <Box sx={{minWidth: 0}}>
                    <Stack direction={'row'} spacing={1} alignItems={'center'}>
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
                    <Typography variant={'body2'} color={'text.secondary'}>
                        <AppStatus
                            app={app}
                            event={event}
                            hasOwnRegistration={hasOwnRegistration}
                            matches={matches ?? undefined}
                        />
                    </Typography>
                </Box>
            </Stack>
            <Box sx={{flexShrink: 0}}>
                <AreaButton
                    eventId={event.id}
                    target={primary.target}
                    variant={'outlined'}
                    fullWidth>
                    {t('apps.start.openArea', {area: t(areaNameKey(primary))})}
                </AreaButton>
            </Box>
        </Box>
    )
}

/** Zustandszeile einer App; bis die Daten da sind (oder ohne Quelle) die Beschreibung. */
const AppStatus = ({
    app,
    event,
    hasOwnRegistration,
    matches,
}: {
    app: VisibleEventApp
    event: EventDto
    hasOwnRegistration: boolean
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
            return (
                <CountStatus kind={'timing'} eventId={event.id} fallback={t(app.descriptionKey)} />
            )
        case 'boards':
            return (
                <CountStatus kind={'boards'} eventId={event.id} fallback={t(app.descriptionKey)} />
            )
        case 'livestream':
            return <LivestreamStatus eventId={event.id} fallback={t(app.descriptionKey)} />
        case 'material':
            return <MaterialStatus eventId={event.id} fallback={t(app.descriptionKey)} />
        case 'club':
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
            state === 'REGULAR'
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
            t('apps.status.raceOffice.next', {
                time: format(new Date(status.nextStart), 'HH:mm'),
            }),
    ].filter(Boolean)
    return parts.join(' · ')
}

const CountStatus = ({
    kind,
    eventId,
    fallback,
}: {
    kind: 'timing' | 'boards'
    eventId: string
    fallback: string
}) => {
    const {t} = useTranslation()
    const {data} = useFetch<unknown[], unknown>(
        signal =>
            kind === 'timing'
                ? getTimingStations({signal, path: {eventId}})
                : getBoards({signal, path: {eventId}}),
        {deps: [eventId, kind]},
    )
    if (!data) return fallback
    if (kind === 'timing') {
        return data.length > 0
            ? t('apps.status.timing.stations', {count: data.length})
            : t('apps.status.timing.none')
    }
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
