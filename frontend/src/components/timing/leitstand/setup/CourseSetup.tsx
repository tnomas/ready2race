import {useMemo, useState} from 'react'
import {
    Box,
    ButtonBase,
    IconButton,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material'
import Add from '@mui/icons-material/Add'
import FlagOutlined from '@mui/icons-material/FlagOutlined'
import SportsScoreOutlined from '@mui/icons-material/SportsScoreOutlined'
import TimerOutlined from '@mui/icons-material/TimerOutlined'
import TvOutlined from '@mui/icons-material/TvOutlined'
import BoltOutlined from '@mui/icons-material/BoltOutlined'
import ShieldOutlined from '@mui/icons-material/ShieldOutlined'
import {useTranslation} from 'react-i18next'
import {
    createTimingStation,
    deleteTimingStation,
    getCompetitions,
    getCompetitionTimingStations,
} from '@api/sdk.gen.ts'
import {TimingStationDto, TimingStationRequest, TimingStationType} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {armedGateApplies} from '@utils/timing/armed.ts'
import {isRequestNetworkError, networkError} from '@utils/request.ts'
import {TextLink} from '@components/ui'
import TimingStationShareDialog from '@components/event/timing/TimingStationShareDialog.tsx'
import {courseLayout, CourseMarker, laneTypeAt, planInsert, planSwap} from './courseLayout.ts'
import StationEditor from './StationEditor.tsx'
import {writeStation} from './stationWrite.ts'

type Props = {
    eventId: string
    stations: TimingStationDto[]
    /** Lädt den Stand der Posten neu (nach jeder Änderung, der Kanal folgt ohnehin). */
    refetch: () => void
    /**
     * Der Stand der Posten ist (noch) nicht geladen: dann keine leere Bahn mit „+" zeigen — wer
     * dort einen Start anlegte, legte ihn doppelt an.
     */
    unavailable: boolean
}

const ICON: Record<TimingStationType, typeof FlagOutlined> = {
    START: FlagOutlined,
    SPLIT: TimerOutlined,
    FINISH: SportsScoreOutlined,
    ANZEIGE: TvOutlined,
}

/** Breite je Boje, ab der die Bahn auf schmalen Bildschirmen seitlich scrollt. */
const MARKER_MIN_WIDTH = 132

/**
 * Die Strecke (ADR-0118): Start links, Ziel rechts, Zwischenzeiten dazwischen; die Anzeigen hängen
 * unter der Bahn. Posten legt man an der Einfügestelle an („+") und stellt sie am Ort ein. Wer
 * einen Wettkampf wählt, sieht die Bojen auf dessen Metern — gepflegt werden die Meter weiter am
 * Wettkampf (sie gehören ihm, nicht dem Posten).
 */
const CourseSetup = ({eventId, stations, refetch, unavailable}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()

    const [competitionId, setCompetitionId] = useState<string>('')
    const {data: competitions} = useFetch(
        signal => getCompetitions({signal, path: {eventId}, query: {limit: 500}}),
        {deps: [eventId]},
    )
    const {data: assigned} = useFetch(
        signal => getCompetitionTimingStations({signal, path: {eventId, competitionId}}),
        {preCondition: () => competitionId !== '', deps: [eventId, competitionId]},
    )
    const meters = useMemo(
        () =>
            competitionId !== '' && assigned
                ? new Map(assigned.map(a => [a.timingStation, a.distanceMeters]))
                : undefined,
        [competitionId, assigned],
    )
    const layout = courseLayout(stations, meters)
    const lane = layout.lane.map(m => m.station)
    const starts = lane.filter(s => s.type === 'START')

    const [selectedId, setSelectedId] = useState<string | null>(null)
    const selected = stations.find(s => s.id === selectedId) ?? null
    const [busy, setBusy] = useState(false)
    const [sharing, setSharing] = useState<TimingStationDto | null>(null)

    const failed = (error: unknown) =>
        feedback.error(
            isRequestNetworkError(error) ? t('common.error.network') : t('common.error.unexpected'),
        )

    /**
     * Anlegen, Verschieben, Löschen: Schritte nacheinander, beim ersten Fehler Schluss. Die
     * Reihenfolge wird aus dem Ladestand geplant, deshalb ist die Strecke solange gesperrt.
     */
    const run = async (calls: (() => Promise<{error?: unknown; data?: unknown}>)[]) => {
        setBusy(true)
        try {
            for (const call of calls) {
                const {error} = await call()
                if (error) {
                    failed(error)
                    return false
                }
            }
            return true
        } catch (e) {
            failed(networkError(e))
            return false
        } finally {
            setBusy(false)
            refetch()
        }
    }

    // Felder eines Postens: frisch gelesen und je Veranstaltung nacheinander geschrieben
    // (`stationWrite.ts`) — ohne Sperre, ein schneller zweiter Klick geht nicht verloren.
    const put = (station: TimingStationDto, patch: Partial<TimingStationRequest>) => async () => {
        const result = await writeStation(eventId, station.id, patch)
        return result.ok ? {} : {error: result.error}
    }

    const save = (patch: Partial<TimingStationRequest>) =>
        selected &&
        void writeStation(eventId, selected.id, patch).then(result => {
            if (!result.ok) failed(result.error)
            refetch()
        })

    const insertAt = async (index: number, type?: TimingStationType, linkedStation?: string) => {
        const kind = type ?? laneTypeAt(index, lane.length)
        const plan =
            kind === 'ANZEIGE'
                ? {sorting: (lane[lane.length - 1]?.sorting ?? 0) + 1, renumber: []}
                : planInsert(lane, index)
        const count = stations.filter(s => s.type === kind).length + 1
        let createdId: string | null = null
        const ok = await run([
            ...plan.renumber.map(r => put(r.station, {sorting: r.sorting})),
            async () => {
                const result = (await createTimingStation({
                    path: {eventId},
                    body: {
                        name: t(`timing.setup.course.newName.${kind}`, {n: count}),
                        type: kind,
                        sorting: plan.sorting,
                        linkedStation: linkedStation ?? null,
                        captureMode: 'ONETOUCH',
                    },
                })) as {data?: string; error?: unknown}
                if (typeof result.data === 'string') createdId = result.data
                return result
            },
        ])
        if (ok && createdId) setSelectedId(createdId)
    }

    const move = (direction: -1 | 1) => {
        if (!selected) return
        const index = lane.findIndex(s => s.id === selected.id)
        const other = lane[index + direction]
        if (!other) return
        const [a, b] = direction === 1 ? [selected, other] : [other, selected]
        void run(planSwap(a, b).map(r => put(r.station, {sorting: r.sorting})))
    }

    const remove = () => {
        if (!selected) return
        confirmAction(
            async () => {
                setBusy(true)
                try {
                    const {error} = (await deleteTimingStation({
                        path: {eventId, stationId: selected.id},
                    })) as {error?: {status?: {value?: number}}}
                    if (error) {
                        feedback.error(
                            error.status?.value === 409
                                ? t('timing.station.error.hasTimeMarks')
                                : t('common.error.unexpected'),
                        )
                        return
                    }
                    setSelectedId(null)
                } finally {
                    setBusy(false)
                    refetch()
                }
            },
            {
                title: t('common.confirmDelete'),
                content: t('timing.setup.course.deleteConfirm', {name: selected.name}),
                okText: t('common.delete'),
                destructive: true,
            },
        )
    }

    const laneIndex = selected ? lane.findIndex(s => s.id === selected.id) : -1

    if (unavailable) {
        return (
            <Typography
                variant={'body2'}
                color={'text.secondary'}
                sx={{py: 4, textAlign: 'center'}}>
                {t('timing.setup.course.unavailable')}
            </Typography>
        )
    }

    return (
        <Stack spacing={2}>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} alignItems={{sm: 'center'}}>
                <Typography variant={'body2'} color={'text.secondary'} sx={{flex: 1}}>
                    {t('timing.setup.course.hint')}
                </Typography>
                <TextField
                    select
                    size={'small'}
                    label={t('timing.setup.course.distancesOf')}
                    value={competitionId}
                    onChange={e => setCompetitionId(e.target.value)}
                    slotProps={{select: {displayEmpty: true}, inputLabel: {shrink: true}}}
                    sx={{minWidth: 240}}>
                    <MenuItem value={''}>{t('timing.setup.course.order')}</MenuItem>
                    {(competitions?.data ?? []).map(c => (
                        <MenuItem key={c.id} value={c.id}>
                            {c.properties.identifier} {c.properties.shortName ?? c.properties.name}
                        </MenuItem>
                    ))}
                </TextField>
            </Stack>

            {/* Die Bahn: auf schmalen Bildschirmen seitlich scrollbar, damit jede Boje lesbar bleibt. */}
            <Paper variant={'outlined'} sx={{overflowX: 'auto', bgcolor: 'background.paper'}}>
                <Box
                    sx={{
                        position: 'relative',
                        minWidth: Math.max(lane.length + 1, 3) * MARKER_MIN_WIDTH,
                        px: `${MARKER_MIN_WIDTH / 2}px`,
                        pt: 2,
                        pb: 3,
                    }}>
                    <Box sx={{position: 'relative', height: 150}}>
                        {/* Wasser */}
                        <Box
                            aria-hidden
                            sx={{
                                position: 'absolute',
                                left: -24,
                                right: -24,
                                top: 78,
                                height: 30,
                                borderRadius: 15,
                                background:
                                    'repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0 14px, transparent 14px 40px), linear-gradient(180deg, #cfe6f5, #9fcbe8)',
                            }}
                        />
                        {lane.length === 0 && (
                            <Stack
                                alignItems={'center'}
                                sx={{position: 'absolute', left: 0, right: 0, top: 24}}>
                                <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 1}}>
                                    {t('timing.setup.course.empty')}
                                </Typography>
                            </Stack>
                        )}
                        {/* Einfügestellen: vor dem ersten, zwischen je zwei, nach dem letzten Posten. */}
                        {Array.from({length: lane.length + 1}, (_, index) => {
                            const left =
                                lane.length === 0
                                    ? 0.5
                                    : index === 0
                                      ? 0
                                      : index === lane.length
                                        ? 1
                                        : (layout.lane[index - 1].position +
                                              layout.lane[index].position) /
                                          2
                            const edge = lane.length > 0 && (index === 0 || index === lane.length)
                            const kind = laneTypeAt(index, lane.length)
                            const label = t('timing.setup.course.add', {
                                type: t(`timing.station.types.${kind}`),
                            })
                            return (
                                <Tooltip key={`add-${index}`} title={label}>
                                    <span
                                        style={{
                                            position: 'absolute',
                                            left: `calc(${left * 100}% + ${edge ? (index === 0 ? -48 : 48) : 0}px)`,
                                            top: 77,
                                            transform: 'translateX(-50%)',
                                        }}>
                                        <IconButton
                                            size={'small'}
                                            aria-label={label}
                                            disabled={busy}
                                            onClick={() => void insertAt(index)}
                                            sx={{
                                                width: 32,
                                                height: 32,
                                                bgcolor: 'background.paper',
                                                border: '1px dashed',
                                                borderColor: 'primary.main',
                                                color: 'primary.main',
                                                cursor: 'pointer',
                                                '&:hover': {bgcolor: 'background.paper'},
                                            }}>
                                            <Add fontSize={'small'} />
                                        </IconButton>
                                    </span>
                                </Tooltip>
                            )
                        })}
                        {layout.lane.map(marker => (
                            <Buoy
                                key={marker.station.id}
                                marker={marker}
                                selected={marker.station.id === selectedId}
                                onSelect={() => setSelectedId(marker.station.id)}
                                showMeters={meters !== undefined}
                            />
                        ))}
                    </Box>
                    {/* Anzeigen: unter der Bahn, je mit dem Start, den sie spiegeln. */}
                    <Stack
                        direction={'row'}
                        gap={1}
                        flexWrap={'wrap'}
                        alignItems={'center'}
                        sx={{mt: 1}}>
                        <Typography variant={'caption'} color={'text.secondary'} sx={{mr: 0.5}}>
                            {t('timing.setup.course.displays')}
                        </Typography>
                        {layout.displays.map(({station, mirrors}) => {
                            const Icon = ICON.ANZEIGE
                            const start = starts.find(s => s.id === mirrors)
                            return (
                                <ButtonBase
                                    key={station.id}
                                    onClick={() => setSelectedId(station.id)}
                                    aria-pressed={station.id === selectedId}
                                    sx={{
                                        cursor: 'pointer',
                                        gap: 0.75,
                                        px: 1.25,
                                        py: 0.75,
                                        borderRadius: 1,
                                        border: 1,
                                        borderColor:
                                            station.id === selectedId ? 'primary.main' : 'divider',
                                        bgcolor:
                                            station.id === selectedId
                                                ? 'action.selected'
                                                : 'background.paper',
                                    }}>
                                    <Icon fontSize={'small'} color={'action'} />
                                    <Typography variant={'body2'} sx={{fontWeight: 600}}>
                                        {station.name}
                                    </Typography>
                                    <Typography variant={'caption'} color={'text.secondary'}>
                                        {start
                                            ? t('timing.setup.course.mirrors', {name: start.name})
                                            : t('timing.station.linkedStation.all')}
                                    </Typography>
                                </ButtonBase>
                            )
                        })}
                        <ButtonBase
                            disabled={busy}
                            onClick={() => void insertAt(lane.length, 'ANZEIGE', starts[0]?.id)}
                            sx={{
                                cursor: 'pointer',
                                gap: 0.5,
                                px: 1.25,
                                py: 0.75,
                                borderRadius: 1,
                                border: '1px dashed',
                                borderColor: 'primary.main',
                                color: 'primary.main',
                            }}>
                            <Add fontSize={'small'} />
                            <Typography variant={'body2'}>
                                {t('timing.setup.course.addDisplay')}
                            </Typography>
                        </ButtonBase>
                    </Stack>
                </Box>
            </Paper>

            {meters !== undefined && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('timing.setup.course.metersHint')}{' '}
                    <TextLink
                        to={'/event/$eventId/competition/$competitionId'}
                        params={{eventId, competitionId}}
                        search={{tab: 'timing'}}>
                        {t('timing.setup.course.metersLink')}
                    </TextLink>
                </Typography>
            )}

            {selected ? (
                <Paper variant={'outlined'} sx={{p: {xs: 2, sm: 2.5}, borderColor: 'primary.main'}}>
                    <Typography variant={'overline'} color={'text.secondary'}>
                        {t(`timing.station.types.${selected.type}`)}
                    </Typography>
                    <StationEditor
                        key={selected.id}
                        eventId={eventId}
                        station={selected}
                        starts={starts}
                        busy={busy}
                        canMoveLeft={laneIndex > 0}
                        canMoveRight={laneIndex >= 0 && laneIndex < lane.length - 1}
                        onSave={save}
                        onMove={move}
                        onShare={() => setSharing(selected)}
                        onDelete={remove}
                    />
                </Paper>
            ) : (
                lane.length > 0 && (
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('timing.setup.course.select')}
                    </Typography>
                )
            )}

            {sharing && (
                <TimingStationShareDialog
                    open
                    onClose={() => setSharing(null)}
                    eventId={eventId}
                    station={sharing}
                />
            )}
        </Stack>
    )
}

const Buoy = ({
    marker,
    selected,
    onSelect,
    showMeters,
}: {
    marker: CourseMarker
    selected: boolean
    onSelect: () => void
    showMeters: boolean
}) => {
    const {t} = useTranslation()
    const {station} = marker
    const Icon = ICON[station.type]
    // Betriebsart als Zeichen an der Boje, nur wo sie wirkt (dieselbe Regel wie die Boards).
    const armed = armedGateApplies(station.type, 'ARMED') ? station.captureMode : null
    return (
        <ButtonBase
            onClick={onSelect}
            aria-pressed={selected}
            aria-label={`${t(`timing.station.types.${station.type}`)}: ${station.name}`}
            sx={{
                position: 'absolute',
                left: `${marker.position * 100}%`,
                top: 0,
                transform: 'translateX(-50%)',
                width: MARKER_MIN_WIDTH - 12,
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
                cursor: 'pointer',
                borderRadius: 1,
                opacity: marker.onCourse ? 1 : 0.45,
                py: 0.5,
            }}>
            <Typography
                variant={'body2'}
                sx={{
                    fontWeight: 700,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                }}>
                {station.name}
            </Typography>
            <Typography variant={'caption'} color={'text.secondary'} sx={{lineHeight: 1.2}}>
                {showMeters
                    ? marker.onCourse
                        ? t('timing.setup.course.meters', {meters: marker.meters})
                        : t('timing.setup.course.notOnCourse')
                    : t(`timing.station.types.${station.type}`)}
            </Typography>
            <Box
                sx={{
                    mt: 0.5,
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: selected ? 'primary.main' : 'background.paper',
                    color: selected ? 'primary.contrastText' : 'text.primary',
                    border: 3,
                    borderColor: selected
                        ? 'primary.dark'
                        : station.type === 'FINISH'
                          ? 'text.primary'
                          : 'primary.main',
                    boxShadow: selected ? 4 : 1,
                    position: 'relative',
                }}>
                <Icon fontSize={'small'} />
                {armed !== null && (
                    <Box
                        aria-hidden
                        sx={{
                            position: 'absolute',
                            right: -6,
                            bottom: -6,
                            width: 20,
                            height: 20,
                            borderRadius: '50%',
                            bgcolor: 'background.paper',
                            border: 1,
                            borderColor: 'divider',
                            display: 'grid',
                            placeItems: 'center',
                        }}>
                        {armed === 'ARMED' ? (
                            <ShieldOutlined sx={{fontSize: 13}} />
                        ) : (
                            <BoltOutlined sx={{fontSize: 13}} />
                        )}
                    </Box>
                )}
            </Box>
        </ButtonBase>
    )
}

export default CourseSetup
