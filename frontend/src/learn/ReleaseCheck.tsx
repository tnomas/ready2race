import {useEffect, useState} from 'react'
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {format} from 'date-fns'
import {getEventSchedule} from '@api/sdk.gen'
import {LoadingState, ErrorState} from '@components/ui'
import InlineLink from '@components/InlineLink'
import {executionMatches} from './executionCheck'
import {finishedRuns, pendingRuns} from './eventChecks'

async function review(eventId: string, signal: AbortSignal) {
    const asOf = Date.now()
    const {data} = await getEventSchedule({path: {eventId}, signal})
    if (!data) throw Error()
    const runs = finishedRuns(data)
    const matches = await executionMatches(
        eventId,
        runs.map(run => run.competitionId),
        signal,
    )
    return {asOf, total: runs.length, pending: pendingRuns(runs, matches)}
}

export function ReleaseCheck({eventId}: {eventId: string}) {
    const {t} = useTranslation()
    const [open, setOpen] = useState(false)
    const [version, refresh] = useState(0)
    const close = () => setOpen(false)
    const retry = () => refresh(n => n + 1)
    return (
        <>
            <Button onClick={() => setOpen(true)}>{t('operations.checkReleases')}</Button>
            {open && (
                <Dialog
                    open
                    fullWidth
                    maxWidth="sm"
                    onClose={close}
                    aria-labelledby="release-title">
                    <DialogTitle id="release-title">{t('operations.checkReleases')}</DialogTitle>
                    <DialogContent>
                        <Review key={version} eventId={eventId} close={close} retry={retry} />
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={retry}>{t('operations.refresh')}</Button>
                        <Button onClick={close}>{t('common.close')}</Button>
                    </DialogActions>
                </Dialog>
            )}
        </>
    )
}

function Review({eventId, close, retry}: {eventId: string; close: () => void; retry: () => void}) {
    const {t} = useTranslation()
    const [result, setResult] = useState<Awaited<ReturnType<typeof review>> | null>(null)
    const [failed, setFailed] = useState(false)
    useEffect(() => {
        const controller = new AbortController()
        const {signal} = controller
        review(eventId, signal)
            .then(data => {
                if (!signal.aborted) setResult(data)
            })
            .catch(() => {
                if (!signal.aborted) {
                    controller.abort()
                    setFailed(true)
                }
            })
        return () => controller.abort()
    }, [eventId])
    if (failed) return <ErrorState message={t('operations.releaseUnknown')} onRetry={retry} />
    if (!result) return <LoadingState />
    return (
        <Stack spacing={1.5}>
            <Typography color="text.secondary" variant="body2">
                {t('operations.releaseSnapshot', {
                    date: format(result.asOf, t('format.datetime')),
                    total: result.total,
                })}
            </Typography>
            {result.pending.length ? (
                <>
                    <Alert severity="warning">
                        {t('operations.releaseAction', {total: result.pending.length})}
                    </Alert>
                    {result.pending.map(run => (
                        <InlineLink
                            key={run.id}
                            to="/event/$eventId/competition/$competitionId"
                            params={{eventId, competitionId: run.competitionId}}
                            search={{tab: 'execution', match: run.id}}
                            onClick={close}>
                            {run.name}
                        </InlineLink>
                    ))}
                </>
            ) : (
                <Alert severity="info">
                    {t(result.total ? 'operations.releaseClear' : 'operations.releaseEmpty')}
                </Alert>
            )}
        </Stack>
    )
}
