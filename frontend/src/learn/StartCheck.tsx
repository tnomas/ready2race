import {ProgramReview} from './ProgramReview'
import {programWindows} from './programWindows'
import {RunLink} from './RunLink'
import {useEffect, useState} from 'react'
import {
    Alert,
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
import type {CompetitionMatchDto} from '@api/types.gen'
import {getCompetitionExecutionProgress, getEventSchedule} from '@api/sdk.gen'
import {CheckPanel, ErrorState} from '@components/ui'
import {activeRuns} from './operations'
import {startsForCheck, compareShift, type ShiftTimes} from './startConflicts'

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
                            key={eventId}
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
    const times = new Map(schedule.slots.map(s => [s.id, Date.parse(s.startTime)]))
    if (rows?.some(r => times.get(r.slotId) !== Date.parse(r.oldStartTime)))
        throw new Error('preview-stale')
    const ids = [
        ...new Set(
            activeRuns(schedule).flatMap(s =>
                s.matchId && s.competitionId ? [s.competitionId] : [],
            ),
        ),
    ]
    const matches = new Map<string, CompetitionMatchDto>()
    const worker = async () => {
        while (!signal.aborted) {
            const competitionId = ids.pop()
            if (!competitionId) return
            const {data} = await getCompetitionExecutionProgress({
                path: {eventId, competitionId},
                signal,
            })
            if (!data) throw Error()
            for (const round of data.rounds)
                for (const match of round.matches) matches.set(match.id, match)
        }
    }
    await Promise.all([worker(), worker()])
    return {...startsForCheck(schedule, matches), program: programWindows(schedule, rows)}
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
    const limited =
        data.unavailable > 0 ||
        data.incomplete > 0 ||
        data.missingDuration.length > 0 ||
        data.outside.length > 0 ||
        data.program.current.length > 0
    return (
        <Stack spacing={2} sx={{pt: 1}}>
            <Typography variant="body2">{t('operations.checkHint')}</Typography>
            {rows && report && (
                <Alert severity={report.added ? 'warning' : 'info'}>
                    {t('operations.difference', {
                        previous: report.previous,
                        after: conflicts.length,
                        added: report.added,
                    })}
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
                items={conflicts.map(({person, before, after, gap, overlaps}, i) => ({
                    id: String(i),
                    title:
                        person.name +
                        ' · ' +
                        t('operations.exactGap', {
                            minutes: Math.floor(gap),
                            seconds: Math.floor((after.time - before.time) / 1000) % 60,
                        }),
                    severity: overlaps || gap === 0 ? 'error' : 'warning',
                    detail: (
                        <>
                            {overlaps && before.end !== undefined && (
                                <Typography variant="body2" fontWeight={600}>
                                    {t('operations.slotOverlap', {
                                        time: format(before.end, t('format.timeWithSeconds')),
                                    })}
                                </Typography>
                            )}
                            <RunLink
                                close={close}
                                eventId={rows ? undefined : eventId}
                                target={'slot:' + before.id}>
                                {format(
                                    before.time,
                                    t('format.date') + ' ' + t('format.timeWithSeconds'),
                                )}{' '}
                                · {before.label}
                            </RunLink>
                            <br />
                            <RunLink
                                close={close}
                                eventId={rows ? undefined : eventId}
                                target={'slot:' + after.id}>
                                {format(
                                    after.time,
                                    t('format.date') + ' ' + t('format.timeWithSeconds'),
                                )}{' '}
                                · {after.label}
                            </RunLink>
                        </>
                    ),
                }))}
            />
        </Stack>
    )
}
