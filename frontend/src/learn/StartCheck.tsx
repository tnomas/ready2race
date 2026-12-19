import {ProgramReview} from './ProgramReview'
import {programWindows} from './programWindows'
import {RunLink} from './RunLink'
import {useEffect, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogContent,
    DialogActions,
    DialogTitle,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {format} from 'date-fns'
import {executionMatches} from './executionCheck'
import {getEventSchedule} from '@api/sdk.gen'
import {CheckPanel, ErrorState} from '@components/ui'
import {activeRuns} from './operations'
import {
    sameCheckSchedule,
    startsForCheck,
    previewMatches,
    compareShift,
    type ShiftTimes,
} from './startConflicts'

/** Erst auf Anforderung laden. Höchstens zwei Wettkämpfe gleichzeitig, keine dauerhafte Ablage von Personendaten. */
export function StartCheck({eventId, rows}: {eventId: string; rows?: ShiftTimes}) {
    const {t} = useTranslation()
    const [open, setOpen] = useState(false)
    return (
        <>
            <Button onClick={() => setOpen(true)}>
                {t(rows ? 'operations.compare' : 'operations.checkStarts')}
            </Button>
            {open && (
                <Dialog
                    open
                    fullWidth
                    maxWidth="sm"
                    onClose={() => setOpen(false)}
                    aria-labelledby="starts-title">
                    <DialogTitle id="starts-title">{t('operations.checkStarts')}</DialogTitle>
                    <DialogContent>
                        <Check
                            close={() => setOpen(false)}
                            key={JSON.stringify([eventId, rows])}
                            eventId={eventId}
                            rows={rows}
                        />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setOpen(false)}>{t('common.close')}</Button>
                    </DialogActions>
                </Dialog>
            )}
        </>
    )
}
async function load(eventId: string, signal: AbortSignal, rows?: ShiftTimes) {
    const {data: schedule} = await getEventSchedule({path: {eventId}, signal})
    if (!schedule) throw Error()
    if (rows && !previewMatches(schedule, rows)) throw new Error('preview-stale')
    const ids = activeRuns(schedule).flatMap(s =>
        s.matchId && s.competitionId ? [s.competitionId] : [],
    )
    const matches = await executionMatches(eventId, ids, signal)
    if (rows && ids.length) {
        if (signal.aborted) throw Error()
        const {data: latest} = await getEventSchedule({path: {eventId}, signal})
        if (!latest) throw Error()
        if (!sameCheckSchedule(schedule, latest)) throw new Error('preview-stale')
    }
    const checked = startsForCheck(schedule, matches)
    if (rows && checked.changed.length) throw new Error('preview-stale')
    return {...checked, program: programWindows(schedule, rows)}
}
function Check({eventId, rows, close}: {eventId: string; rows?: ShiftTimes; close: () => void}) {
    const {t} = useTranslation()
    const [version, retry] = useState(0)
    const [data, setData] = useState<Awaited<ReturnType<typeof load>> | null>(null)
    const [failed, setFailed] = useState(false)
    const [stale, setStale] = useState(false)
    const [minutes, setMinutes] = useState('15')
    useEffect(() => {
        const controller = new AbortController()
        const {signal} = controller
        load(eventId, signal, rows)
            .then(result => {
                if (!signal.aborted) setData(result)
            })
            .catch(error => {
                if (!signal.aborted) {
                    controller.abort()
                    if (error instanceof Error && error.message === 'preview-stale') setStale(true)
                    else setFailed(true)
                }
            })
        return () => controller.abort()
    }, [eventId, version, rows])
    if (stale) return <Alert severity="warning">{t('operations.stale')}</Alert>
    if (failed)
        return (
            <ErrorState
                onRetry={() => {
                    setFailed(false)
                    retry(v => v + 1)
                }}
            />
        )
    if (!data) return <LinearProgress aria-label={t('operations.checkStarts')} />
    const valid = /^\d+$/.test(minutes) && Number(minutes) <= 1440
    const report = valid ? compareShift(data.starts, rows ?? [], Number(minutes)) : null
    const conflicts = report?.current ?? []
    const link = (run: {id: string; label: string}) => (
        <RunLink close={close} eventId={rows ? undefined : eventId} target={'slot:' + run.id}>
            {run.label}
        </RunLink>
    )
    const stamp = t('format.date') + ' ' + t('format.timeWithSeconds')
    const entry = (run: (typeof data.starts)[number]) => (
        <Box sx={{mt: 0.5}}>
            <Typography variant="caption" component="div">
                {t(
                    !run.recorded
                        ? 'operations.plannedStart'
                        : run.offsetMs
                          ? 'operations.offsetStart'
                          : 'operations.recordedStart',
                )}
            </Typography>
            {link({...run, label: format(run.time, stamp) + ' · ' + run.label})}
        </Box>
    )
    const gapText = (gap: number) =>
        t('operations.exactGap', {
            minutes: Math.floor(gap),
            seconds: Math.floor(Math.round(gap * 60000) / 1000) % 60,
        })
    const limited =
        data.unavailable > 0 ||
        data.incomplete > 0 ||
        data.missingDuration.length > 0 ||
        data.outside.length > 0 ||
        data.program.current.length > 0
    return (
        <Stack spacing={2} sx={{pt: 1}}>
            <Typography variant="body2">{t('operations.checkHint')}</Typography>
            <Button
                sx={{alignSelf: 'flex-start'}}
                onClick={() => {
                    setData(null)
                    retry(v => v + 1)
                }}>
                {t('operations.refreshStarts')}
            </Button>
            {rows && report && (
                <Alert severity={report.added || report.changedRisk ? 'warning' : 'info'}>
                    {t('operations.difference', {
                        previous: report.previous,
                        after: conflicts.length,
                        added: report.added,
                    })}
                    {report.changedRisk > 0 && (
                        <Typography variant="body2" fontWeight={600}>
                            {t('operations.changedRisk', {total: report.changedRisk})}
                        </Typography>
                    )}
                </Alert>
            )}
            {rows && report && report.resolved.length > 0 && (
                <details>
                    <summary style={{cursor: 'pointer'}}>
                        {t('operations.resolvedPairs', {total: report.resolved.length})}
                    </summary>
                    {report.resolved.map(({person, before, after}, i) => (
                        <Typography key={i} variant="body2" sx={{mt: 1, overflowWrap: 'anywhere'}}>
                            {person.name} · {before.label} / {after.label}
                        </Typography>
                    ))}
                </details>
            )}
            {data.changed.length > 0 && (
                <Alert severity="warning">
                    {t('operations.changedStarts')}
                    <ul>
                        {data.changed.map(run => (
                            <li key={run.id}>{link(run)}</li>
                        ))}
                    </ul>
                </Alert>
            )}
            <ProgramReview
                report={data.program}
                preview={!!rows}
                eventId={rows ? undefined : eventId}
                close={close}
            />
            <TextField
                label={t('operations.minimum')}
                type="number"
                value={minutes}
                onChange={e => setMinutes(e.target.value)}
                error={!valid}
                helperText={!valid ? t('operations.limit') : undefined}
                slotProps={{htmlInput: {min: 0, max: 1440, step: 1}}}
            />
            <Typography variant="body2">
                {t('operations.coverage', {total: data.checked, unknown: data.unavailable})}
            </Typography>
            {data.incomplete > 0 && (
                <Alert severity="info">
                    {t('operations.partialTeams', {total: data.incomplete})}
                </Alert>
            )}
            {data.missingDuration.length > 0 && (
                <Alert severity="info">
                    <details>
                        <summary style={{cursor: 'pointer'}}>
                            {t('operations.noDuration', {total: data.missingDuration.length})}
                        </summary>
                        <ul>
                            {data.missingDuration.map(run => (
                                <li key={run.id}>{link(run)}</li>
                            ))}
                        </ul>
                    </details>
                </Alert>
            )}
            <CheckPanel
                items={data.outside.map((run, i) => ({
                    id: run.id + '-' + i,
                    severity: 'warning',
                    title: t('operations.outsideSlot', {number: run.startNumber}),
                    detail: (
                        <>
                            {link(run)}
                            <br />
                            {t('operations.offsetHint', {
                                minutes: Math.floor(run.offsetMs / 60000),
                                seconds: (run.offsetMs / 1000) % 60,
                                duration: run.duration,
                            })}
                        </>
                    ),
                }))}
            />
            {valid && data.starts.length > 0 && (
                <Alert severity={conflicts.length ? 'warning' : limited ? 'info' : 'success'}>
                    {t('operations.found', {total: conflicts.length})}
                </Alert>
            )}
            <CheckPanel
                items={conflicts.map(
                    (
                        {
                            person,
                            before,
                            after,
                            gap,
                            overlaps,
                            isNew,
                            previousGap,
                            newCollision,
                            shorter,
                        },
                        i,
                    ) => ({
                        id: String(i),
                        title: person.name + ' · ' + gapText(gap),
                        severity: overlaps || gap === 0 ? 'error' : 'warning',
                        detail: (
                            <>
                                {rows && isNew && (
                                    <Typography variant="body2" fontWeight={600}>
                                        {t('operations.newOverlap')}
                                    </Typography>
                                )}
                                {rows && (newCollision || shorter) && (
                                    <Typography variant="body2" fontWeight={600}>
                                        {t(
                                            newCollision
                                                ? 'operations.newCollision'
                                                : 'operations.shorter',
                                        )}
                                    </Typography>
                                )}
                                {rows && previousGap !== undefined && previousGap !== gap && (
                                    <Typography variant="body2">
                                        {t('operations.priorGap', {gap: gapText(previousGap)})}
                                    </Typography>
                                )}
                                {overlaps && before.end !== undefined && (
                                    <Typography variant="body2" fontWeight={600}>
                                        {t(
                                            before.recorded
                                                ? 'operations.estimatedOverlap'
                                                : 'operations.slotOverlap',
                                            {
                                                time: format(before.end, stamp),
                                            },
                                        )}
                                    </Typography>
                                )}
                                {entry(before)}
                                {entry(after)}
                            </>
                        ),
                    }),
                )}
            />
        </Stack>
    )
}
