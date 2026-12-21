import {stateChipProps} from './scheduleStatus'
import {scheduleFocus} from '@utils/navigation/scheduleFocus'
import {useEventRefresh} from '@utils/eventChange/useEventRefresh'
import {isRequestNetworkError, runRequest} from '@utils/request'
import type {NetworkError} from '@utils/hooks'
import {StartCheck} from '../../../learn/StartCheck'
import {EmptyState, ErrorState} from '@components/ui'
import {PlanTools} from '../../../learn/Rehearsal'
import {useId, useEffect, useMemo, useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    Alert,
    Box,
    Button,
    Chip,
    IconButton,
    Stack,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tabs,
    Tooltip,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import {
    Add,
    Close,
    Delete,
    DirectionsRun,
    Edit,
    EventBusy,
    EventNoteOutlined,
    EventRepeat,
    ExpandMore,
    OpenInNew,
    PlayArrow,
    Replay,
    Stop,
    Undo,
    ViewSidebarOutlined,
} from '@mui/icons-material'
import {format} from 'date-fns'
import {formatHumanDuration} from '@utils/humanDuration.ts'
import {Link} from '@tanstack/react-router'
import {eventIndexRoute, eventRoute} from '@routes'
import {resolveScheduleDay, ScheduleDay} from '@utils/navigation/scheduleDay.ts'
import {
    deleteScheduleSlot,
    finishScheduleSlot,
    getEventSchedule,
    markMatchStartedFromExecution,
    reopenMatch,
    skipScheduleSlot,
    unskipScheduleSlot,
} from '@api/sdk.gen.ts'
import {
    EventDto,
    EventScheduleDto,
    EventScheduleSlotDto,
    UnplannedSetupMatchDto,
} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateExecutionGlobal} from '@authorization/privileges.ts'
import Throbber from '@components/Throbber.tsx'
import {
    advanceOffer,
    competitionTag,
    groupSlotsByDay,
    isCancellable,
    isEditable,
    slotLabel,
    slotsInRound,
} from './common.ts'
import {ScheduleApiError, slotActionErrorText, slotActionUnexpectedKey} from './scheduleError.ts'
import {useShortLabels} from '@components/event/shortLabels.ts'
import {
    EXECUTION_NEW_TAB_KEY,
    SCHEDULE_EVENT_MODE_KEY,
    useDeviceFlag,
} from '@components/event/deviceSettings.ts'
import {scheduleSlotsToEntries} from './timelineIndicator.ts'
import {EventModeSelection, isSlotSelected, nextEventModeSelection} from './eventMode.ts'
import CompetitionExecution from '@components/event/competition/excecution/CompetitionExecution.tsx'
import {useFullWidthLayout} from '../../../layouts/fullWidthLayout.ts'
import {debounce} from '@utils/debounce.ts'
import {delayChipColor, delayParts, latestStartDelaySeconds} from '@utils/scheduleDelay.ts'
import {
    deregisteredChip,
    matchStatusChip,
    slotMatchStatus,
    unplannedMatchStatus,
} from '@components/event/match/matchStatusChip.ts'
import StatusChip from '@components/event/match/StatusChip.tsx'
import {useMatchCall} from '@components/event/match/useMatchCall.ts'
import {
    callActionsOffered,
    matchCallKeys,
    MatchCallTarget,
} from '@components/event/match/matchCall.ts'
import {byeExplanation} from '@components/event/match/matchBye.ts'
import ScheduleStartlistExportButton from './ScheduleStartlistExportButton.tsx'
import ScheduleSlotDialog from './ScheduleSlotDialog.tsx'
import ScheduleShiftDialog from './ScheduleShiftDialog.tsx'
import ScheduleAdvanceDialog from './ScheduleAdvanceDialog.tsx'
import ScheduleImportDialog from './ScheduleImportDialog.tsx'
import ScheduleTimelineIndicator from './ScheduleTimelineIndicator.tsx'
import RaceDayBand from './RaceDayBand.tsx'
import PendingReleaseNotice from '@components/event/competition/excecution/PendingReleaseNotice.tsx'

/** Clock for the timeline's now-marker: the Zeitplan tab has no server-time feed of its own, so a
 * locally ticking clock (refreshed every 30s, plenty for a position marker) stands in for it. */
const useLocalClock = (intervalMs: number): Date => {
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), intervalMs)
        return () => window.clearInterval(id)
    }, [intervalMs])
    return now
}

/** Einheitliche Breite eines Aktions-Platzes (IconButton size=small: 20px Icon + 2×5px Padding). */
const actionSlotSx = {
    width: 30,
    height: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
} as const

type Props = {
    /** Die geladene Veranstaltung — der Veranstaltungs-Modus liest daraus den Auto-Refresh-Takt. */
    event: EventDto
}

const EventSchedule = ({event}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const {confirmAction} = useConfirmation()
    const {eventId} = eventRoute.useParams()
    const theme = useTheme()

    const canEdit = user.checkPrivilege(updateExecutionGlobal)

    // Eingaben vor automatischem Austausch der zugrunde liegenden Listen schützen.
    const toolsId = useId()
    const [toolsOpen, setToolsOpen] = useState(false)
    const [dialogOpen, setDialogOpen] = useState(false)
    const [shiftDialogOpen, setShiftDialogOpen] = useState(false)
    // Der eben entfallene Slot, solange das Vorziehen angeboten wird - undefined heißt "kein
    // offenes Angebot".
    const [advanceSlot, setAdvanceSlot] = useState<EventScheduleSlotDto | undefined>(undefined)
    const [importDialogOpen, setImportDialogOpen] = useState(false)
    const anyDialogOpen =
        dialogOpen || shiftDialogOpen || advanceSlot !== undefined || importDialogOpen
    // Tages-Auswahl in der Adresse (`?day=all|YYYY-MM-DD`), damit Neuladen und Zurück den Tag
    // behalten. Fehlt sie, gewinnt der heutige Tag, wenn die Veranstaltung heute läuft, sonst
    // alle Tage (resolveScheduleDay). Erst ein Klick legt die Wahl fest; er ersetzt den
    // Verlaufseintrag, statt für jeden Tageswechsel einen neuen anzulegen.
    const {day: selectedDay, run} = eventIndexRoute.useSearch()
    const navigate = eventIndexRoute.useNavigate()
    const setSelectedDay = (day: ScheduleDay) =>
        navigate({search: prev => ({...prev, day, run: undefined}), replace: true})

    const [editingSlot, setEditingSlot] = useState<EventScheduleSlotDto | undefined>(undefined)
    const [presetMatch, setPresetMatch] = useState<UnplannedSetupMatchDto | undefined>(undefined)

    const [shiftDaySlots, setShiftDaySlots] = useState<EventScheduleSlotDto[]>([])

    // Geteilt mit dem Schiedsrichter-Board (siehe shortLabels.ts). Seit dem 11.08.2026 startet
    // auch der Zeitplan in der Kurzform - die vollen Wettkampfnamen sprengten jede Zeile, und wer
    // sie will, schaltet einmal um und behält das überall. Umgeschaltet wird seit dem 11.08.2026
    // im Einstellungs-Popover der Kopfzeile statt am Spaltenkopf "Slot".
    // Geschaltet wird im Zahnrad des Regattabüros, Reiter „Dieses Gerät“ (ADR-0116).
    const [shortLabels] = useShortLabels(true)

    // Geräte-lokal (siehe deviceSettings.ts): ob der Sprung "Zur Durchführung" ein neues Fenster
    // öffnet. Am Regattatag lebt der Zeitplan oft auf einem eigenen Bildschirm - der Sprung soll
    // ihn dann nicht wegnavigieren.
    const [openExecutionInNewTab] = useDeviceFlag(EXECUTION_NEW_TAB_KEY)

    // Veranstaltungs-Modus: Zeitplan als Leitstand in nahezu voller Browserbreite, die
    // Durchführung des angeklickten Wettkampfs daneben statt auf der eigenen Seite. Die Wahl ist
    // geräte-lokal (deviceSettings.ts); unterhalb von lg fällt der Modus automatisch auf das
    // normale Verhalten zurück — ein Split auf Tablet-Breite hilft niemandem.
    const [eventModeStored, setEventModeStored] = useDeviceFlag(SCHEDULE_EVENT_MODE_KEY)
    const wideEnoughForEventMode = useMediaQuery(theme.breakpoints.up('lg'))
    const eventMode = eventModeStored && wideEnoughForEventMode
    // Nur State, keine Persistenz: Nach einem Tab- oder Seitenwechsel darf die Fläche wieder
    // leer starten, aber ein Re-Render (30-Sekunden-Abgleich!) soll die Auswahl nicht verlieren.
    const [eventModeSelection, setEventModeSelection] = useState<EventModeSelection>(null)
    useFullWidthLayout(eventMode)

    const now = useLocalClock(30_000)
    const rowRefs = useRef(new Map<string, HTMLTableRowElement>())
    const [highlightedSlotId, setHighlightedSlotId] = useState<string | null>(null)
    const highlightTimeoutRef = useRef<number | null>(null)

    const scrollToSlot = (slotId: string) => {
        rowRefs.current.get(slotId)?.scrollIntoView({behavior: 'smooth', block: 'center'})
        if (highlightTimeoutRef.current != null) {
            window.clearTimeout(highlightTimeoutRef.current)
        }
        setHighlightedSlotId(slotId)
        highlightTimeoutRef.current = window.setTimeout(() => setHighlightedSlotId(null), 1500)
    }

    useEffect(
        () => () => {
            if (highlightTimeoutRef.current != null) {
                window.clearTimeout(highlightTimeoutRef.current)
            }
        },
        [],
    )

    const [offline, setOffline] = useState(false)
    const [snapshot, setSnapshot] = useState<{
        schedule: EventScheduleDto
        asOf: number
        version: number
    } | null>(null)
    const {pending, reload} = useFetch(signal => getEventSchedule({signal, path: {eventId}}), {
        onPanic: () => setOffline(true),
        onResponse: ({data, response}) => {
            setOffline(!data)
            if (data) {
                const asOf = Date.now()
                setSnapshot(prev => ({schedule: data, asOf, version: (prev?.version ?? 0) + 1}))
            } else if (response.status < 500) {
                setSnapshot(null)
                setEventModeSelection(null)
            }
        },
        deps: [eventId],
    })
    useEventRefresh(eventId, 30000, pending || anyDialogOpen, reload)
    // Änderungen aus der rechten Durchführung als Serie einmal links nachladen.
    const reloadDebounced = useMemo(() => debounce(reload, 500), [reload])
    useEffect(() => () => reloadDebounced.cancel(), [reloadDebounced])
    const data = snapshot?.schedule
    // Warum die Slot-Aktion abgelehnt wurde, statt des bisherigen "Es ist ein Fehler aufgetreten".
    // [fallback] erlaubt der aufrufenden Aktion, für den unbekannten Rest bei ihrer eigenen,
    // spezifischeren Sammelmeldung zu bleiben (z. B. "Löschen fehlgeschlagen").
    const showSlotActionError = (error: ScheduleApiError | NetworkError, fallback?: string) => {
        if (isRequestNetworkError(error)) {
            setOffline(true)
            feedback.error(t('operations.notConfirmed'))
            return
        }
        const {key, values} = slotActionErrorText(error)
        feedback.error(
            key === slotActionUnexpectedKey && fallback !== undefined ? fallback : t(key, values),
        )
    }

    const openAddDialog = () => {
        setEditingSlot(undefined)
        setPresetMatch(undefined)
        setDialogOpen(true)
    }

    const openEditDialog = (slot: EventScheduleSlotDto) => {
        setEditingSlot(slot)
        setPresetMatch(undefined)
        setDialogOpen(true)
    }

    const openPlanDialog = (match: UnplannedSetupMatchDto) => {
        setEditingSlot(undefined)
        setPresetMatch(match)
        setDialogOpen(true)
    }

    const closeDialog = () => setDialogOpen(false)

    const openShiftDialog = (daySlots: EventScheduleSlotDto[]) => {
        setShiftDaySlots(daySlots)
        setShiftDialogOpen(true)
    }

    const closeShiftDialog = () => setShiftDialogOpen(false)

    const openImportDialog = () => setImportDialogOpen(true)
    const closeImportDialog = () => setImportDialogOpen(false)

    const handleDelete = (slot: EventScheduleSlotDto) => {
        confirmAction(async () => {
            const {error} = await runRequest(undefined, () =>
                deleteScheduleSlot({path: {eventId, slotId: slot.id}}),
            )
            if (error) {
                showSlotActionError(
                    error,
                    t('entity.delete.error', {entity: t('event.schedule.slot')}),
                )
            } else {
                feedback.success(t('entity.delete.success', {entity: t('event.schedule.slot')}))
            }
            reload()
        })
    }

    const handleSkip = (slot: EventScheduleSlotDto) => {
        const siblingCount = slot.setupRoundId
            ? slotsInRound(data?.slots ?? [], slot.setupRoundId).length - 1
            : 0
        confirmAction(
            async () => {
                const {error} = await runRequest(undefined, () =>
                    skipScheduleSlot({path: {eventId, slotId: slot.id}}),
                )
                if (error) {
                    showSlotActionError(error)
                } else if (advanceOffer(data?.slots ?? [], slot) !== null) {
                    // Erst nach der bestätigten Absage, und nur, wenn es überhaupt etwas
                    // vorzuziehen gibt: ein Dialog, der sich bloß öffnet, um "geht nicht" zu
                    // sagen, ist am Renntag ein Klick zu viel.
                    setAdvanceSlot(slot)
                }
                reload()
            },
            {
                // Der Umfang steht im Text UND auf dem Button: bei einer Runde aus mehreren Läufen
                // muss unmissverständlich sein, dass hier nur dieser eine Lauf entfällt.
                content: slot.setupRoundId
                    ? t(
                          siblingCount > 0
                              ? 'event.schedule.skipConfirm'
                              : 'event.schedule.skipConfirmOnly',
                          {
                              label: slotLabel(slot),
                              time: format(new Date(slot.startTime), t('format.time')),
                              round: slot.roundName ?? '',
                              count: siblingCount,
                          },
                      )
                    : t('event.schedule.skipConfirmFree', {
                          label: slotLabel(slot),
                          time: format(new Date(slot.startTime), t('format.time')),
                      }),
                okText: t(
                    slot.setupRoundId ? 'event.schedule.skipOk' : 'event.schedule.skipOkFree',
                ),
            },
        )
    }

    const handleUnskip = (slot: EventScheduleSlotDto) => {
        confirmAction(
            async () => {
                const {error} = await runRequest(undefined, () =>
                    unskipScheduleSlot({path: {eventId, slotId: slot.id}}),
                )
                if (error) {
                    showSlotActionError(error)
                } else {
                    // Das Gegenstück zum Vorziehen nach der Absage: Wer den Tag damals in die
                    // frei gewordene Zeit nachrücken ließ, braucht jetzt Platz für den
                    // zurückgekehrten Slot. Angeboten wird das vorhandene Verschieben-Werkzeug
                    // des Tages - vorgeöffnet, nicht erzwungen: Wer nie vorgezogen hat, schließt
                    // es einfach wieder.
                    const daySlots = (data?.slots ?? []).filter(
                        s => s.startTime.slice(0, 10) === slot.startTime.slice(0, 10),
                    )
                    if (daySlots.length > 0) {
                        feedback.success(t('event.schedule.unskipShiftHint'))
                        openShiftDialog(daySlots)
                    }
                }
                reload()
            },
            {
                content: t('event.schedule.unskipConfirm', {
                    label: slotLabel(slot),
                    time: format(new Date(slot.startTime), t('format.time')),
                }),
                okText: t('event.schedule.unskip'),
            },
        )
    }

    const handleFinishSlot = (slot: EventScheduleSlotDto) => {
        const mode = data?.chainProgressionMode ?? 'DEAKTIVIERT'
        const isOffice = mode === 'REGATTABUERO'

        confirmAction(
            async () => {
                const {error} = await runRequest(undefined, () =>
                    finishScheduleSlot({path: {eventId, slotId: slot.id}}),
                )
                if (error) {
                    showSlotActionError(error)
                }
                reload()
            },
            {
                content: isOffice ? (
                    t('event.schedule.finishConfirm', {
                        label: slotLabel(slot),
                        time: format(new Date(slot.startTime), t('format.time')),
                    })
                ) : (
                    <>
                        {t('event.schedule.finishConfirm', {
                            label: slotLabel(slot),
                            time: format(new Date(slot.startTime), t('format.time')),
                        })}
                        <br />
                        <br />
                        {t('event.schedule.refereeModeWarning')}
                    </>
                ),
                okText: isOffice ? t('event.schedule.finish') : t('event.schedule.finishAnyway'),
            },
        )
    }

    /** Ist-Start aus dem Büro — dasselbe „Läuft" wie im Schiedsrichter-Dashboard, ohne Dialog. */
    const handleMarkStarted = async (slot: EventScheduleSlotDto) => {
        if (!slot.matchId || !slot.competitionId) return
        const {error} = await runRequest(undefined, () =>
            markMatchStartedFromExecution({
                path: {
                    eventId,
                    competitionId: slot.competitionId!,
                    competitionMatchId: slot.matchId!,
                },
            }),
        )
        if (error) {
            showSlotActionError(error)
        }
        reload()
    }

    // Aufrufen und Zurücknehmen: dieselbe Handlung wie in Band, Durchführung und Dashboard
    // (useMatchCall, ADR-0114). Bis zum 14.11.2026 stand hier eine eigene Umsetzung mit
    // Rückfrage und Modus-Warnung; die Warnung trägt jetzt der Automatik-Satz im Band.
    const matchCall = useMatchCall(eventId, 'office', reload)
    const callTarget = (slot: EventScheduleSlotDto): MatchCallTarget | null =>
        slot.matchId
            ? {
                  matchId: slot.matchId,
                  competitionId: slot.competitionId,
                  label: `${format(new Date(slot.startTime), t('format.time'))} ${slotLabel(slot)}`,
              }
            : null

    /** Beenden zurücknehmen — der Server erlaubt es nur in der jüngsten Runde des Wettkampfs. */
    const handleReopen = (slot: EventScheduleSlotDto) => {
        if (!slot.matchId || !slot.competitionId) return
        confirmAction(
            async () => {
                const {error} = await runRequest(undefined, () =>
                    reopenMatch({
                        path: {
                            eventId,
                            competitionId: slot.competitionId!,
                            competitionMatchId: slot.matchId!,
                        },
                    }),
                )
                if (error) {
                    showSlotActionError(error)
                }
                reload()
            },
            {
                content: t('event.schedule.reopenConfirm', {
                    label: slotLabel(slot),
                    time: format(new Date(slot.startTime), t('format.time')),
                }),
                okText: t('event.schedule.reopen'),
            },
        )
    }

    const daySections = groupSlotsByDay(data?.slots ?? [])
    const unplannedSetupMatches = data?.unplannedSetupMatches ?? []

    // 'all' oder ein Datum (YYYY-MM-DD). Die Vorauswahl spart den täglichen Klick: Wer den
    // Zeitplan am Renntag öffnet, will fast immer den heutigen Tag sehen.
    const today = format(new Date(), 'yyyy-MM-dd')
    const target = run && data ? scheduleFocus(data, run) : null
    const focused = useRef<string>()
    useEffect(() => {
        if (!run) {
            focused.current = undefined
            return
        }
        if (!target?.key || offline || focused.current === run) return
        const row = rowRefs.current.get(target.key)
        if (!row) return
        const frame = window.requestAnimationFrame(() => {
            if (!row.isConnected) return
            focused.current = run
            row.focus({preventScroll: true})
            row.scrollIntoView({block: 'center', inline: 'nearest'})
            setHighlightedSlotId(target.key)
            if (highlightTimeoutRef.current != null)
                window.clearTimeout(highlightTimeoutRef.current)
            highlightTimeoutRef.current = window.setTimeout(() => setHighlightedSlotId(null), 3000)
        })
        return () => window.cancelAnimationFrame(frame)
    }, [run, target?.key, offline])
    const effectiveDay = resolveScheduleDay(
        target?.day ?? selectedDay,
        daySections.map(section => section.date),
        today,
    )
    const visibleSections =
        effectiveDay === 'all'
            ? daySections
            : daySections.filter(section => section.date === effectiveDay)

    // Aktuelle Verspätung aus den Ist-Starts der Slots — dieselbe Regel wie das
    // Verspätungs-Element der Boards (scheduleDelay.ts): der zuletzt gestartete Lauf zählt.
    // Die Daten liegen im Zeitplan-Tab bereits vor (matchStartedAt), kein eigener Endpoint.
    const delaySeconds = latestStartDelaySeconds(
        (data?.slots ?? []).map(slot => ({
            startTime: slot.startTime,
            startedAt: slot.matchStartedAt,
        })),
    )
    const delay = delaySeconds != null ? delayParts(delaySeconds) : null

    // Der eigentliche Zeitplan — im Normalfall die ganze Tab-Fläche, im Veranstaltungs-Modus die
    // linke Spalte des Splits.
    const editor = offline ? null : (
        <Stack spacing={{xs: 1.5, sm: 2}} sx={{minWidth: 0}}>
            {/* Band „Jetzt" (Design 5.5): was gerade ist, was die Automatik tut, wo ein Handgriff
                nötig ist. Ersetzt seit dem 14.11.2026 den Dialog „Laufende Läufe verwalten". */}
            {/* Was auf die Freigabe wartet (Befund N-22): am Renntag sichtbar, nicht nur je Lauf im Menü. */}
            <PendingReleaseNotice eventId={eventId} onReleased={() => reload()} />
            {data && (
                <RaceDayBand
                    eventId={eventId}
                    challengeEvent={event.challengeEvent}
                    schedule={data}
                    version={snapshot?.version ?? 0}
                    matchCall={matchCall}
                    now={now}
                />
            )}
            {/* flexWrap: in der schmalen Zeitplan-Spalte des Veranstaltungs-Modus passen Titel
                und Aktionen nicht nebeneinander — sie brechen dann um, statt rechts aus der
                Spalte zu laufen. In voller Breite ändert das nichts. */}
            <Stack
                direction={'row'}
                justifyContent={'space-between'}
                alignItems={'center'}
                flexWrap={'wrap'}
                gap={1}>
                <Stack direction="row" useFlexGap gap={1} flexWrap="wrap" alignItems="center">
                    <Typography variant={'h2'}>{t('event.schedule.tab')}</Typography>
                    {delay && (
                        <Chip
                            size={'small'}
                            // Dieselbe Ampel wie das Verspätungs-Element der Boards —
                            // eine Quelle (delayChipColor), keine eigene Zuordnung mehr.
                            color={delayChipColor(delay.kind)}
                            label={
                                delay.kind === 'onTime'
                                    ? t('event.boards.delay.onTime')
                                    : `${delay.kind === 'late' ? '+' : '−'}${formatHumanDuration(t, delay.minutes)}`
                            }
                            title={t('event.boards.delay.subtitle')}
                        />
                    )}
                </Stack>
                <Stack
                    direction="row"
                    useFlexGap
                    gap={1}
                    flexWrap="wrap"
                    alignItems="center"
                    sx={{display: 'contents'}}>
                    {canEdit && (
                        <>
                            <Button
                                sx={{ml: 'auto', minHeight: 44}}
                                aria-expanded={toolsOpen}
                                aria-controls={toolsId}
                                onClick={() => setToolsOpen(v => !v)}
                                endIcon={
                                    <ExpandMore
                                        sx={{transform: toolsOpen ? 'rotate(180deg)' : 'none'}}
                                    />
                                }>
                                {t('layoutTools.schedule')}
                            </Button>
                            <Button
                                sx={{width: {xs: '100%', sm: 'auto'}, minHeight: 44}}
                                variant="outlined"
                                startIcon={<Add />}
                                onClick={openAddDialog}>
                                {t('event.schedule.addSlot')}
                            </Button>
                        </>
                    )}
                    {wideEnoughForEventMode && (
                        <Tooltip
                            title={
                                eventMode
                                    ? t('event.schedule.eventMode.disable')
                                    : t('event.schedule.eventMode.enable')
                            }>
                            <IconButton
                                aria-label={
                                    eventMode
                                        ? t('event.schedule.eventMode.disable')
                                        : t('event.schedule.eventMode.enable')
                                }
                                color={eventMode ? 'primary' : 'default'}
                                onClick={() => setEventModeStored(!eventModeStored)}>
                                <ViewSidebarOutlined />
                            </IconButton>
                        </Tooltip>
                    )}
                </Stack>
            </Stack>
            {canEdit && (
                <Box
                    id={toolsId}
                    hidden={!toolsOpen}
                    sx={{
                        '&[hidden]': {display: 'none'},
                        p: 1.5,
                        bgcolor: 'background.paper',
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1.5,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 1,
                        '& > .MuiButton-root': {flex: {xs: '1 1 100%', sm: '0 1 auto'}},
                        '& > .MuiStack-root': {
                            maxWidth: '100%',
                            '& > .MuiButton-root': {flexGrow: {xs: 1, sm: 0}},
                        },
                    }}>
                    <StartCheck eventId={eventId} />
                    <ScheduleStartlistExportButton eventId={eventId} />
                    <Button variant="outlined" onClick={openImportDialog}>
                        {t('event.schedule.import')}
                    </Button>
                    {snapshot && snapshot.schedule.slots.length > 0 && (
                        <PlanTools
                            name={event.name}
                            schedule={snapshot.schedule}
                            asOf={snapshot.asOf}
                        />
                    )}
                </Box>
            )}
            {!data && pending && <Throbber />}
            {data && daySections.length === 0 && (
                <EmptyState
                    icon={<EventNoteOutlined />}
                    title={t('event.schedule.noSlots')}
                    description={canEdit ? t('event.schedule.noSlotsHint') : undefined}
                    action={
                        canEdit ? (
                            <Stack
                                direction={'row'}
                                gap={1}
                                flexWrap={'wrap'}
                                justifyContent={'center'}>
                                <Button
                                    variant={'outlined'}
                                    startIcon={<Add />}
                                    onClick={openAddDialog}
                                    sx={{cursor: 'pointer'}}>
                                    {t('event.schedule.addSlot')}
                                </Button>
                                <Button onClick={openImportDialog} sx={{cursor: 'pointer'}}>
                                    {t('event.schedule.import')}
                                </Button>
                            </Stack>
                        ) : undefined
                    }
                />
            )}
            {/* Ein Tab je Eventtag plus "Alle Eventtage" - erspart das Scrollen durch fremde Tage. */}
            {daySections.length > 1 && (
                <Tabs
                    value={effectiveDay}
                    onChange={(_, value: string) => setSelectedDay(value)}
                    variant={'scrollable'}
                    allowScrollButtonsMobile>
                    <Tab value={'all'} label={t('event.schedule.allDays')} />
                    {daySections.map(section => (
                        <Tab
                            key={section.date}
                            value={section.date}
                            label={format(new Date(section.date), t('format.date'))}
                        />
                    ))}
                </Tabs>
            )}
            {visibleSections.map(section => (
                <Box key={section.date}>
                    <Stack
                        direction={'row'}
                        justifyContent={'space-between'}
                        alignItems={'center'}
                        flexWrap="wrap"
                        gap={1}
                        sx={{mb: 1}}>
                        <Typography variant={'h3'}>
                            {format(new Date(section.date), t('format.date'))}
                        </Typography>
                        {canEdit && (
                            <Button
                                size={'small'}
                                variant={'text'}
                                onClick={() => openShiftDialog(section.slots)}>
                                {t('event.schedule.adjust')}
                            </Button>
                        )}
                    </Stack>
                    <Box sx={{mb: 2}}>
                        <ScheduleTimelineIndicator
                            entries={scheduleSlotsToEntries(section.slots)}
                            now={now}
                            onEntryClick={scrollToSlot}
                        />
                    </Box>
                    <TableContainer>
                        <Table size={'small'}>
                            <TableHead>
                                <TableRow>
                                    <TableCell width={'10%'}>
                                        {t('event.schedule.startTime')}
                                    </TableCell>
                                    <TableCell width={'40%'}>{t('event.schedule.slot')}</TableCell>
                                    <TableCell width={'20%'}>
                                        {t('event.schedule.status')}
                                    </TableCell>
                                    <TableCell width={'15%'}>
                                        {t('event.schedule.duration')}
                                    </TableCell>
                                    {canEdit && <TableCell width={'15%'} />}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {section.slots.map(slot => {
                                    const chip = stateChipProps(slot, now, t)
                                    // Für den zweiten, leisen Chip neben dem Zustand. Null ohne
                                    // verknüpften Lauf - dort gibt es keine Mannschaften.
                                    const matchStatus = slotMatchStatus(slot)
                                    // Der Schlüssel steht erst zur Laufzeit fest, deshalb die
                                    // gelockerte Signatur — dasselbe Muster wie in stateChipProps.
                                    const translate = t as (
                                        key: string,
                                        values?: Record<string, string>,
                                    ) => string
                                    const bye = byeExplanation(slot.bye)
                                    return (
                                        <TableRow
                                            key={slot.id}
                                            tabIndex={-1}
                                            ref={el => {
                                                if (el) {
                                                    rowRefs.current.set(slot.id, el)
                                                } else {
                                                    rowRefs.current.delete(slot.id)
                                                }
                                            }}
                                            // Im Veranstaltungs-Modus lädt die GANZE Zeile die
                                            // Durchführung rechts, nicht nur das kleine Symbol —
                                            // aber nur bei Zeilen mit Wettkampfbezug, und nie,
                                            // wenn der Klick eigentlich einem Element in der
                                            // Zeile galt (Aktions-Icons, Links): deren Klicks
                                            // steigen hierher auf, das closest() erkennt sie am
                                            // Ziel und lässt sie ihren eigenen Zweck erfüllen.
                                            onClick={
                                                eventMode && slot.competitionId
                                                    ? event => {
                                                          const target = event.target as HTMLElement
                                                          if (target.closest('button, a')) {
                                                              return
                                                          }
                                                          setEventModeSelection(
                                                              nextEventModeSelection(
                                                                  eventModeSelection,
                                                                  slot,
                                                              ),
                                                          )
                                                      }
                                                    : undefined
                                            }
                                            sx={{
                                                backgroundColor:
                                                    highlightedSlotId === slot.id ||
                                                    // Im Veranstaltungs-Modus: alle Läufe des
                                                    // rechts geladenen Wettkampfs.
                                                    (eventMode &&
                                                        isSlotSelected(eventModeSelection, slot))
                                                        ? 'action.selected'
                                                        : undefined,
                                                transition: 'background-color 0.3s ease',
                                                // Nur im Modus und nur mit Wettkampf: die Zeile
                                                // zeigt an, dass sie als Ganzes klickbar ist.
                                                // Außerhalb des Modus bleibt alles wie bisher.
                                                ...(eventMode &&
                                                    slot.competitionId && {
                                                        cursor: 'pointer',
                                                        '&:hover': {
                                                            backgroundColor: 'action.hover',
                                                        },
                                                    }),
                                            }}>
                                            <TableCell>
                                                {format(new Date(slot.startTime), t('format.time'))}
                                            </TableCell>
                                            <TableCell>
                                                {/* Der Sprung zur Durchführung sitzt immer am rechten
                                                    Rand der Spalte - und zwar auf einem festen Platz,
                                                    der auch dann bleibt, wenn eine Zeile keinen Lauf
                                                    hat. Sonst wandert das Symbol mit der Textlänge
                                                    jeder Zeile mit. */}
                                                <Stack
                                                    direction={'row'}
                                                    spacing={1}
                                                    alignItems={'center'}
                                                    justifyContent={'space-between'}>
                                                    <Box component={'span'}>
                                                        {competitionTag(slot) && (
                                                            <Box
                                                                component={'span'}
                                                                sx={{
                                                                    color: 'text.secondary',
                                                                    mr: 1,
                                                                }}>
                                                                {competitionTag(slot)}
                                                            </Box>
                                                        )}
                                                        {slotLabel(
                                                            slot,
                                                            shortLabels ? 'short' : 'full',
                                                        )}
                                                    </Box>
                                                    <Box sx={{...actionSlotSx, flexShrink: 0}}>
                                                        {slot.matchId &&
                                                            (eventMode ? (
                                                                // Im Veranstaltungs-Modus lädt der
                                                                // Sprung die Durchführung in die
                                                                // Spalte rechts — kein Navigieren,
                                                                // kein neues Fenster; der Tooltip
                                                                // erklärt, dass der Geräteschalter
                                                                // hier nicht greift.
                                                                <Tooltip
                                                                    title={t(
                                                                        'event.schedule.eventMode.loadHint',
                                                                    )}>
                                                                    <IconButton
                                                                        size={'small'}
                                                                        color={
                                                                            isSlotSelected(
                                                                                eventModeSelection,
                                                                                slot,
                                                                            )
                                                                                ? 'primary'
                                                                                : 'default'
                                                                        }
                                                                        onClick={() =>
                                                                            setEventModeSelection(
                                                                                nextEventModeSelection(
                                                                                    eventModeSelection,
                                                                                    slot,
                                                                                ),
                                                                            )
                                                                        }>
                                                                        <ViewSidebarOutlined
                                                                            fontSize={'small'}
                                                                        />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            ) : (
                                                                <Tooltip
                                                                    title={t(
                                                                        'event.schedule.goToExecution',
                                                                    )}>
                                                                    <Link
                                                                        to={
                                                                            '/event/$eventId/competition/$competitionId'
                                                                        }
                                                                        params={{
                                                                            eventId,
                                                                            competitionId:
                                                                                slot.competitionId!,
                                                                        }}
                                                                        search={{
                                                                            tab: 'execution',
                                                                            match:
                                                                                slot.matchId ??
                                                                                undefined,
                                                                        }}
                                                                        // Auf Wunsch je Gerät in
                                                                        // einem neuen Fenster (siehe
                                                                        // Einstellungs-Popover).
                                                                        target={
                                                                            openExecutionInNewTab
                                                                                ? '_blank'
                                                                                : undefined
                                                                        }
                                                                        style={{
                                                                            display: 'inline-flex',
                                                                            color: 'inherit',
                                                                        }}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            component={'span'}>
                                                                            <OpenInNew
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Link>
                                                                </Tooltip>
                                                            ))}
                                                    </Box>
                                                </Stack>
                                                {bye && (
                                                    // Beim „muss gefahren werden"-Freilos trägt
                                                    // der Tooltip die volle Begründung (Fairness,
                                                    // Zeit zählt nicht) - die Zeile selbst bleibt
                                                    // beim kurzen Suffix.
                                                    <Tooltip
                                                        title={
                                                            bye.mustRace
                                                                ? translate(
                                                                      'event.match.bye.mustRaceExplanation',
                                                                  )
                                                                : ''
                                                        }>
                                                        <Typography
                                                            variant={'caption'}
                                                            display={'block'}
                                                            sx={{color: 'text.secondary'}}>
                                                            {translate(bye.key, bye.values) +
                                                                (bye.mustRace
                                                                    ? ` – ${translate('event.match.bye.mustRace')}`
                                                                    : '')}
                                                        </Typography>
                                                    </Tooltip>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {/* Zustand und Abmelde-Ausweis nebeneinander:
                                                    der zweite Chip ist bewusst leise und sagt
                                                    über den Zustand nichts (siehe
                                                    deregisteredChip). */}
                                                <Stack
                                                    direction={'row'}
                                                    spacing={0.5}
                                                    useFlexGap
                                                    sx={{flexWrap: 'wrap'}}>
                                                    <Chip
                                                        size={'small'}
                                                        label={chip.label}
                                                        color={chip.color}
                                                        sx={chip.sx}
                                                    />
                                                    <StatusChip
                                                        chip={
                                                            matchStatus
                                                                ? deregisteredChip(matchStatus)
                                                                : null
                                                        }
                                                    />
                                                </Stack>
                                            </TableCell>
                                            <TableCell>
                                                {slot.durationMinutes != null
                                                    ? t('event.schedule.durationValue', {
                                                          minutes: slot.durationMinutes,
                                                      })
                                                    : '–'}
                                            </TableCell>
                                            {canEdit && (
                                                <TableCell>
                                                    {/* Feste Spalten pro Aktion: fehlt eine, bleibt ihr
                                                        Platz leer — so stehen gleiche Symbole über alle
                                                        Zeilen sauber untereinander. */}
                                                    <Stack direction={'row'} spacing={0.5}>
                                                        <Box sx={actionSlotSx}>
                                                            {isEditable(slot) && (
                                                                <Tooltip title={t('common.edit')}>
                                                                    <IconButton
                                                                        size={'small'}
                                                                        onClick={() =>
                                                                            openEditDialog(slot)
                                                                        }>
                                                                        <Edit fontSize={'small'} />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            )}
                                                        </Box>
                                                        {/*
                                                            Die Lebenszyklus-Aktionen standen bis zum 11.08.2026 zusammen
                                                            in EINEM 30-px-Slot; bei einem aktivierten, noch nicht
                                                            gestarteten Lauf sind es aber drei Knöpfe gleichzeitig
                                                            (Läuft festhalten, Deaktivieren, Beenden) — sie überlappten
                                                            sich und die Nachbarzeilen. Jetzt hat jede Aktion ihren
                                                            eigenen festen Slot, wie die übrigen Spalten auch.
                                                        */}
                                                        <Box sx={actionSlotSx}>
                                                            {/*
                                                                Ein Freilos wird nicht gefahren: Aktivieren ergibt dort
                                                                keinen Sinn, das Quittieren (= Beenden, setzt finished_at
                                                                wie der Beenden-Klick im Dashboard) ist die einzige offene
                                                                Handlung - und sie darf nicht an der Aktivierung hängen,
                                                                die ein Freilos nie bekommt.
                                                            */}
                                                            {slot.state === 'LINKED' &&
                                                                !slot.bye &&
                                                                !slot.matchFinishedAt &&
                                                                slot.matchActivatedAt == null &&
                                                                callActionsOffered(
                                                                    matchStatus?.state,
                                                                ) && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            matchCallKeys.call,
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            aria-label={t(
                                                                                matchCallKeys.call,
                                                                            )}
                                                                            disabled={
                                                                                matchCall.busyMatchId ===
                                                                                slot.matchId
                                                                            }
                                                                            onClick={() => {
                                                                                const target =
                                                                                    callTarget(slot)
                                                                                if (target)
                                                                                    void matchCall.call(
                                                                                        target,
                                                                                    )
                                                                            }}>
                                                                            <PlayArrow
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                            {slot.state === 'LINKED' &&
                                                                !slot.bye &&
                                                                !slot.matchFinishedAt &&
                                                                slot.matchActivatedAt != null &&
                                                                !slot.matchStartedAt && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            'event.schedule.markStarted',
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            onClick={() =>
                                                                                handleMarkStarted(
                                                                                    slot,
                                                                                )
                                                                            }>
                                                                            <DirectionsRun
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                        </Box>
                                                        <Box sx={actionSlotSx}>
                                                            {slot.state === 'LINKED' &&
                                                                !slot.matchFinishedAt &&
                                                                slot.matchActivatedAt != null &&
                                                                callActionsOffered(
                                                                    matchStatus?.state,
                                                                ) && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            matchCallKeys.uncall,
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            aria-label={t(
                                                                                matchCallKeys.uncall,
                                                                            )}
                                                                            onClick={() => {
                                                                                const target =
                                                                                    callTarget(slot)
                                                                                if (target)
                                                                                    matchCall.uncall(
                                                                                        target,
                                                                                    )
                                                                            }}>
                                                                            <Undo
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                        </Box>
                                                        <Box sx={actionSlotSx}>
                                                            {slot.state === 'LINKED' &&
                                                                (slot.bye
                                                                    ? !slot.matchFinishedAt
                                                                    : slot.matchActivatedAt !=
                                                                      null) && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            slot.bye
                                                                                ? 'event.schedule.acknowledgeBye'
                                                                                : 'event.schedule.finish',
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            onClick={() =>
                                                                                handleFinishSlot(
                                                                                    slot,
                                                                                )
                                                                            }>
                                                                            <Stop
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                            {slot.state === 'LINKED' &&
                                                                !!slot.matchFinishedAt && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            'event.schedule.reopen',
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            onClick={() =>
                                                                                handleReopen(slot)
                                                                            }>
                                                                            <Replay
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                        </Box>
                                                        <Box sx={actionSlotSx}>
                                                            {slot.state === 'SKIPPED' ? (
                                                                <Tooltip
                                                                    title={t(
                                                                        'event.schedule.unskip',
                                                                    )}>
                                                                    <IconButton
                                                                        size={'small'}
                                                                        onClick={() =>
                                                                            handleUnskip(slot)
                                                                        }>
                                                                        <EventRepeat
                                                                            fontSize={'small'}
                                                                        />
                                                                    </IconButton>
                                                                </Tooltip>
                                                            ) : (
                                                                isCancellable(slot) && (
                                                                    <Tooltip
                                                                        title={t(
                                                                            slot.setupRoundId
                                                                                ? 'event.schedule.skip'
                                                                                : 'event.schedule.skipFree',
                                                                        )}>
                                                                        <IconButton
                                                                            size={'small'}
                                                                            onClick={() =>
                                                                                handleSkip(slot)
                                                                            }>
                                                                            <EventBusy
                                                                                fontSize={'small'}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )
                                                            )}
                                                        </Box>
                                                        <Box sx={actionSlotSx}>
                                                            <Tooltip title={t('common.delete')}>
                                                                <IconButton
                                                                    size={'small'}
                                                                    onClick={() =>
                                                                        handleDelete(slot)
                                                                    }>
                                                                    <Delete fontSize={'small'} />
                                                                </IconButton>
                                                            </Tooltip>
                                                        </Box>
                                                    </Stack>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            ))}
            <Box>
                <Typography variant={'h3'} sx={{mb: 1}}>
                    {t('event.schedule.unplanned')}
                </Typography>
                {unplannedSetupMatches.length === 0 ? (
                    <Typography color={'text.secondary'}>
                        {t('event.schedule.noUnplanned')}
                    </Typography>
                ) : (
                    <TableContainer>
                        <Table size={'small'}>
                            <TableHead>
                                <TableRow>
                                    <TableCell width={'25%'}>
                                        {t('event.schedule.competition')}
                                    </TableCell>
                                    <TableCell width={'20%'}>{t('event.schedule.round')}</TableCell>
                                    <TableCell width={'20%'}>{t('event.schedule.match')}</TableCell>
                                    <TableCell width={'20%'}>
                                        {t('event.schedule.status')}
                                    </TableCell>
                                    {canEdit && <TableCell width={'15%'} />}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {unplannedSetupMatches.map(match => {
                                    // Vor allem für die Dauer-Freilose: "Freilos · offen" heißt,
                                    // hier wartet noch eine Quittierung.
                                    const status = unplannedMatchStatus(match)
                                    const chip = status && matchStatusChip(status, null, now)
                                    return (
                                        <TableRow
                                            key={match.setupMatchId}
                                            tabIndex={-1}
                                            ref={el => {
                                                const key = 'match:' + match.setupMatchId
                                                if (el) rowRefs.current.set(key, el)
                                                else rowRefs.current.delete(key)
                                            }}
                                            selected={
                                                highlightedSlotId === 'match:' + match.setupMatchId
                                            }>
                                            <TableCell>
                                                {competitionTag(match) && (
                                                    <Box
                                                        component={'span'}
                                                        sx={{color: 'text.secondary', mr: 1}}>
                                                        {competitionTag(match)}
                                                    </Box>
                                                )}
                                                {/* Dieselbe Kürzung wie in der Slot-Spalte: mit
                                                    Kürzel davor sagt der ausgeschriebene Name nichts
                                                    Neues mehr. */}
                                                {(!shortLabels || !competitionTag(match)) &&
                                                    match.competitionName}
                                            </TableCell>
                                            <TableCell>{match.roundName}</TableCell>
                                            <TableCell>{match.matchName ?? '–'}</TableCell>
                                            <TableCell>
                                                {chip && (
                                                    <Chip
                                                        size={'small'}
                                                        // Der Schlüssel steht erst zur Laufzeit
                                                        // fest - dasselbe Muster wie StatusChip.
                                                        label={(
                                                            t as (
                                                                key: string,
                                                                values?: Record<
                                                                    string,
                                                                    string | number
                                                                >,
                                                            ) => string
                                                        )(chip.labelKey, chip.values)}
                                                        color={chip.color}
                                                        sx={
                                                            chip.strikeThrough
                                                                ? {textDecoration: 'line-through'}
                                                                : undefined
                                                        }
                                                    />
                                                )}
                                            </TableCell>
                                            {canEdit && (
                                                <TableCell>
                                                    <Button
                                                        size={'small'}
                                                        variant={'text'}
                                                        onClick={() => openPlanDialog(match)}>
                                                        {t('event.schedule.plan')}
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Box>
            {canEdit && (
                <ScheduleSlotDialog
                    eventId={eventId}
                    open={dialogOpen}
                    onClose={closeDialog}
                    reloadData={reload}
                    unplannedSetupMatches={unplannedSetupMatches}
                    slots={data?.slots ?? []}
                    editingSlot={editingSlot}
                    presetMatch={presetMatch}
                />
            )}
            {canEdit && (
                <ScheduleShiftDialog
                    eventId={eventId}
                    open={shiftDialogOpen}
                    onClose={closeShiftDialog}
                    reloadData={reload}
                    slots={shiftDaySlots}
                />
            )}
            {canEdit && (
                <ScheduleAdvanceDialog
                    eventId={eventId}
                    open={advanceSlot !== undefined}
                    onClose={() => setAdvanceSlot(undefined)}
                    reloadData={reload}
                    skippedSlot={advanceSlot}
                    slots={data?.slots ?? []}
                />
            )}
            {canEdit && (
                <ScheduleImportDialog
                    eventId={eventId}
                    open={importDialogOpen}
                    onClose={closeImportDialog}
                    reloadData={reload}
                    slots={data?.slots ?? []}
                />
            )}
        </Stack>
    )
    const scheduleContent = (
        <Stack spacing={2}>
            {offline && <ErrorState onRetry={reload} message={t('operations.scheduleOffline')} />}
            {offline && canEdit && snapshot && snapshot.schedule.slots.length > 0 && (
                <PlanTools name={event.name} schedule={snapshot.schedule} asOf={snapshot.asOf} />
            )}
            {run && data && !offline && !target && (
                <Alert severity="info">{t('operations.runGone')}</Alert>
            )}
            {editor}
        </Stack>
    )
    if (!eventMode) {
        return scheduleContent
    }

    // Veranstaltungs-Modus: Zeitplan links (kompakt, eigener Scroll), Durchführung rechts
    // (eigener Scroll). Die Höhe bindet sich ans Fenster, damit beide Spalten unabhängig
    // scrollen, statt gemeinsam mit der Seite zu wandern.
    const splitColumnSx = {
        minWidth: 0,
        maxHeight: 'calc(100vh - 220px)',
        minHeight: 400,
        overflowY: 'auto',
    } as const

    return (
        <Stack direction={'row'} spacing={2} alignItems={'stretch'}>
            <Box sx={{...splitColumnSx, flex: '0 0 40%', pr: 1}}>{scheduleContent}</Box>
            <Box
                sx={{
                    ...splitColumnSx,
                    flex: 1,
                    borderLeft: 1,
                    borderColor: 'divider',
                    pl: 2,
                }}>
                {eventModeSelection !== null ? (
                    <>
                        <Stack
                            direction={'row'}
                            justifyContent={'space-between'}
                            alignItems={'center'}>
                            <Typography variant={'h2'}>
                                {eventModeSelection.competitionName ||
                                    t('event.schedule.eventMode.execution')}
                            </Typography>
                            <Tooltip title={t('event.schedule.eventMode.close')}>
                                <IconButton onClick={() => setEventModeSelection(null)}>
                                    <Close />
                                </IconButton>
                            </Tooltip>
                        </Stack>
                        {/* key: beim Wettkampf-Wechsel frisch aufsetzen, statt Formulare und
                            Accordion-Zustand des vorherigen Wettkampfs mitzuschleppen. */}
                        <CompetitionExecution
                            key={eventModeSelection.competitionId}
                            eventId={eventId}
                            competitionId={eventModeSelection.competitionId}
                            focusMatchId={eventModeSelection.matchId}
                            onDataChanged={reloadDebounced}
                            autoRefresh={{
                                enabled: event.executionAutoRefresh,
                                seconds: event.executionAutoRefreshSeconds,
                            }}
                            resultsRequireRelease={event.resultsRequireRelease}
                        />
                    </>
                ) : (
                    <Stack
                        alignItems={'center'}
                        justifyContent={'center'}
                        sx={{height: 1, minHeight: 240}}>
                        <Typography color={'text.secondary'}>
                            {t('event.schedule.eventMode.empty')}
                        </Typography>
                    </Stack>
                )}
            </Box>
        </Stack>
    )
}

export default EventSchedule
