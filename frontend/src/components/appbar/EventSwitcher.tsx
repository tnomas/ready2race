import {TestEventChip} from '@components/event/TestEventChip.tsx'
import {useEffect, useId, useMemo, useState} from 'react'
import {
    Box,
    Button,
    Chip,
    Divider,
    ListItemIcon,
    ListItemText,
    ListSubheader,
    Menu,
    MenuItem,
    Typography,
} from '@mui/material'
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import Check from '@mui/icons-material/Check'
import EventOutlined from '@mui/icons-material/EventOutlined'
import ListAltOutlined from '@mui/icons-material/ListAltOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {getEvent, getEvents} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {browserStore, readLastEvent, writeLastEvent} from '@utils/navigation/lastEvent.ts'
import {sortCurrentEvents} from '@components/dashboard/currentEventsLogic.ts'
import {EventPlace, switchEventLink} from '../../pages/event/eventApps.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {groupByOrganizer} from '@utils/organizerGrouping.ts'
import {ORGANIZER_HEADER} from '@utils/organizerHeader.ts'
import type {EventDto} from '@api/types.gen.ts'

/** Wie viele Veranstaltungen das Menü zeigt; der Rest liegt hinter „Alle Veranstaltungen". */
const SWITCHER_LIMIT = 8

type Props = {
    /** Die Veranstaltung, in der man ist; `null` außerhalb (Verwaltung). */
    eventId: string | null
    /** Wo man in der Veranstaltung ist: Der Wechsel führt in denselben Bereich. */
    place: EventPlace | null
    /** Schmale Kopfleiste: Name kürzer. */
    compact: boolean
}

/**
 * „Veranstaltung ▾" links in der Kopfleiste (Design 5.2, ADR-0112): zeigt, in welcher
 * Veranstaltung man ist; das Menü wechselt sie (laufende und kommende zuerst, Regel aus
 * `currentEventsLogic`; man bleibt im selben Bereich derselben App, `switchEventLink`), führt zur
 * Liste aller Veranstaltungen und in die Verwaltung. Außerhalb
 * einer Veranstaltung steht hier „Verwaltung", die zuletzt geöffnete ist im Menü markiert.
 */
const EventSwitcher = ({eventId, place, compact}: Props) => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const open = anchor !== null
    const menuId = useId()

    const {data: current} = useFetch(signal => getEvent({signal, path: {eventId: eventId ?? ''}}), {
        preCondition: () => eventId !== null,
        deps: [eventId],
    })
    const user = useUser()
    // Wer mehrere Ausrichter erreicht, sieht im Menü die Veranstaltungen aller, nach Ausrichter gruppiert
    // (Design 5.2): je Ausrichter ein Abruf mit seiner Kopfzeile statt nur der des gewählten.
    const organizerIds = user.loggedIn ? user.organizers.map(o => o.id) : []
    const organizersKey = organizerIds.join(',')
    const {
        data: events,
        error,
        pending,
        reload,
    } = useFetch(
        signal => {
            const query = {limit: 200, sort: JSON.stringify([{field: 'NAME', direction: 'ASC'}])}
            if (organizerIds.length < 2) return getEvents({signal, query})
            return Promise.all(
                organizerIds.map(id =>
                    getEvents({signal, query, headers: {[ORGANIZER_HEADER]: id}}),
                ),
            ).then(results => {
                const first = results.find(r => r.error !== undefined) ?? results[0]
                const seen = new Set<string>()
                const merged = results
                    .flatMap(r => r.data?.data ?? [])
                    .filter(e => !seen.has(e.id) && seen.add(e.id) !== undefined)
                return first.data
                    ? ({...first, data: {...first.data, data: merged}} as typeof first)
                    : first
            })
        },
        {preCondition: () => open, deps: [open, organizersKey]},
    )
    const remembered = eventId === null ? readLastEvent(browserStore()) : null

    // Die Veranstaltung, in der man ist, für die nächste Landung merken (je Gerät) — erst wenn
    // der Server sie geliefert hat: Ein Link auf eine fremde oder gelöschte Veranstaltung wird so
    // nicht gemerkt und zeigt seinen Fehler, statt still in die Liste umzuleiten.
    useEffect(() => {
        if (current && current.id === eventId) writeLastEvent(current.id, browserStore())
    }, [current, eventId])

    const entries = useMemo(
        () => (events ? sortCurrentEvents(events.data, new Date()).slice(0, SWITCHER_LIMIT) : []),
        [events],
    )
    // Mehrere Ausrichter unter den Einträgen: nach Ausrichter gruppiert (Design 5.2, ADR-0127).
    const organizers = user.loggedIn ? user.organizers : undefined
    const groups = useMemo(
        () =>
            groupByOrganizer<{event: EventDto}>(
                entries,
                e => e.event.organizerId,
                organizers ?? [],
            ) ?? [{organizer: null, items: entries}],
        [entries, organizers],
    )
    const grouped = groups.length > 1

    const label =
        eventId === null
            ? t('apps.frame.management')
            : current?.id === eventId
              ? current.name
              : t('event.event')

    const testEvent = eventId !== null && current?.id === eventId && current.test
    const go = (to: () => void) => {
        setAnchor(null)
        to()
    }

    return (
        <>
            <Button
                color={'inherit'}
                onClick={e => setAnchor(e.currentTarget)}
                aria-haspopup={'menu'}
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                aria-label={
                    `${t('apps.frame.eventSwitcher')}: ${label}` +
                    (testEvent && compact ? ' · ' + t('testEvent.chip') : '')
                }
                startIcon={eventId === null ? <AdminPanelSettingsOutlined /> : <EventOutlined />}
                endIcon={<ArrowDropDown />}
                sx={{
                    cursor: 'pointer',
                    minWidth: 0,
                    maxWidth: 360,
                    minHeight: 44,
                    flex: compact ? 1 : undefined,
                    justifyContent: 'flex-start',
                    textTransform: 'none',
                    fontWeight: 700,
                    fontSize: compact ? '0.875rem' : '1rem',
                    px: compact ? 0.5 : 1,
                    py: compact ? 0.25 : undefined,
                    '& .MuiButton-endIcon': compact ? {ml: 0, mr: 0} : undefined,
                    '& .MuiButton-startIcon': {display: compact ? 'none' : 'inherit'},
                }}>
                <Box
                    component="span"
                    sx={{display: 'grid', minWidth: 0, justifyItems: 'start', gap: 0.25}}>
                    <Box
                        component="span"
                        sx={{
                            maxWidth: '100%',
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            lineHeight: 1.4,
                        }}>
                        {label}
                    </Box>
                    {compact && testEvent && (
                        <TestEventChip
                            compact
                            sx={{
                                height: 18,
                                fontSize: '0.75rem',
                                maxWidth: '100%',
                                '& .MuiChip-label': {px: 0.75},
                            }}
                        />
                    )}
                </Box>
            </Button>
            {!compact && testEvent && <TestEventChip sx={{flexShrink: 0}} />}
            <Menu
                id={menuId}
                anchorEl={anchor}
                open={open}
                onClose={() => setAnchor(null)}
                slotProps={{
                    paper: {
                        sx: {
                            minWidth: 'min(280px, calc(100vw - 32px))',
                            maxWidth: 'min(32rem, calc(100vw - 32px))',
                            '& .MuiMenuItem-root': {
                                whiteSpace: 'normal',
                                overflowWrap: 'anywhere',
                                minHeight: 44,
                            },
                        },
                    },
                }}>
                {groups.flatMap(group => [
                    <ListSubheader
                        key={`h-${group.organizer?.id ?? 'other'}`}
                        sx={{
                            lineHeight: 1.4,
                            py: 1,
                            overflowWrap: 'anywhere',
                            whiteSpace: 'normal',
                        }}>
                        {grouped
                            ? (group.organizer?.name ?? t('organizer.otherOrganizers'))
                            : t('apps.frame.otherEvents')}
                    </ListSubheader>,
                    ...group.items.map(({event}) => {
                        const isCurrent = event.id === eventId
                        return (
                            <MenuItem
                                key={event.id}
                                selected={isCurrent}
                                onClick={() =>
                                    go(() => void navigate(switchEventLink(event.id, place)))
                                }
                                sx={{cursor: 'pointer'}}>
                                <ListItemIcon>
                                    {isCurrent && <Check fontSize={'small'} />}
                                </ListItemIcon>
                                <Box sx={{minWidth: 0}}>
                                    <ListItemText primary={event.name} />
                                    {(event.test || event.id === remembered) && (
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                flexWrap: 'wrap',
                                                gap: 0.5,
                                                mb: 0.5,
                                            }}>
                                            {event.test && <TestEventChip />}
                                            {event.id === remembered && (
                                                <Chip
                                                    size="small"
                                                    variant="outlined"
                                                    label={t('apps.frame.lastOpened')}
                                                />
                                            )}
                                        </Box>
                                    )}
                                </Box>
                            </MenuItem>
                        )
                    }),
                ])}
                {error && !pending && (
                    <MenuItem onClick={reload}>
                        <ListItemText
                            primary={t('ui.retry')}
                            secondary={t('ui.loadError')}
                            sx={{whiteSpace: 'normal'}}
                        />
                    </MenuItem>
                )}
                {pending && (
                    <MenuItem disabled>
                        <Typography variant={'body2'}>{t('ui.loading')}</Typography>
                    </MenuItem>
                )}
                <Divider />
                <MenuItem
                    onClick={() => go(() => void navigate({to: '/event'}))}
                    sx={{cursor: 'pointer'}}>
                    <ListItemIcon>
                        <ListAltOutlined fontSize={'small'} />
                    </ListItemIcon>
                    <ListItemText primary={t('apps.frame.allEvents')} />
                </MenuItem>
                <MenuItem
                    onClick={() => go(() => void navigate({to: '/dashboard'}))}
                    sx={{cursor: 'pointer'}}>
                    <ListItemIcon>
                        <AdminPanelSettingsOutlined fontSize={'small'} />
                    </ListItemIcon>
                    <ListItemText
                        primary={t('apps.frame.management')}
                        secondary={t('apps.frame.managementHint')}
                        sx={{whiteSpace: 'normal'}}
                    />
                </MenuItem>
            </Menu>
        </>
    )
}

export default EventSwitcher
