import {useMemo, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    LinearProgress,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {PlayCircleOutline, FileDownloadOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {format, addMinutes, parseISO} from 'date-fns'
import type {EventScheduleDto} from '@api/types.gen'
import {downloadBlob} from '@utils/download'
import {emergencySheet, rehearsalPlan} from './operations'

type Run = ReturnType<typeof rehearsalPlan>[number]
export function PlanTools({
    schedule,
    name,
    asOf,
}: {
    schedule: EventScheduleDto
    name: string
    asOf: number
}) {
    const {t} = useTranslation()
    const [copy, setCopy] = useState<Run[] | null>(null)
    const runs = useMemo(() => rehearsalPlan(schedule), [schedule])
    const save = () => {
        const text = emergencySheet(
            schedule,
            name,
            t('operations.paper'),
            t('operations.asOf', {date: format(asOf, t('format.datetime'))}),
        )
        downloadBlob(
            new Blob([text], {type: 'text/plain;charset=utf-8'}),
            'Ready2Race-' + format(asOf, 'yyyy-MM-dd-HHmm') + '.txt',
        )
    }
    return (
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>
            <Button
                startIcon={<PlayCircleOutline />}
                variant="outlined"
                disabled={!runs.length}
                onClick={() => setCopy(runs)}>
                {t('operations.try')}
            </Button>
            <Button
                startIcon={<FileDownloadOutlined />}
                disabled={!schedule.slots.length}
                onClick={save}>
                {t('operations.sheet')}
            </Button>
            {copy && <Exercise runs={copy} close={() => setCopy(null)} />}
        </Stack>
    )
}

function Exercise({runs, close}: {runs: Run[]; close: () => void}) {
    const {t} = useTranslation()
    const [index, setIndex] = useState(0)
    const [step, setStep] = useState(0)
    const [delay, setDelay] = useState(0)
    const current = runs[index]
    const next = runs[index + 1]
    const label = (r: Run) => format(addMinutes(parseISO(r.time), delay), t('format.datetime'))
    const advance = () => {
        if (step === 2) {
            setIndex(index + 1)
            setStep(0)
            if (next?.time.slice(0, 10) !== current.time.slice(0, 10)) setDelay(0)
        } else setStep(step + 1)
    }
    return (
        <Dialog open fullWidth maxWidth="sm" onClose={close} aria-labelledby="exercise-title">
            <DialogTitle id="exercise-title">{t('operations.try')}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{pt: 1}}>
                    <Alert severity="info">{t('operations.isolated')}</Alert>
                    <LinearProgress
                        variant="determinate"
                        value={(100 * (index + step / 3)) / runs.length}
                        aria-label={t('operations.try')}
                    />
                    {current ? (
                        <>
                            <TextField
                                select
                                size="small"
                                label={t('operations.run')}
                                value={index}
                                onChange={e => {
                                    setIndex(Number(e.target.value))
                                    setStep(0)
                                    setDelay(0)
                                }}>
                                {runs.map((r, i) => (
                                    <MenuItem key={r.id} value={i} sx={{whiteSpace: 'normal'}}>
                                        {i + 1} / {runs.length} · {r.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                            <Box sx={{borderLeft: 4, borderColor: 'primary.main', pl: 2}}>
                                <Typography variant="body2" color="text.secondary">
                                    {t(
                                        (
                                            [
                                                'operations.waiting',
                                                'operations.called',
                                                'operations.running',
                                            ] as const
                                        )[step],
                                    )}
                                </Typography>
                                <Typography variant="h3" sx={{fontVariantNumeric: 'tabular-nums'}}>
                                    {label(current)}
                                </Typography>
                                <Typography sx={{overflowWrap: 'anywhere'}}>
                                    {current.label}
                                </Typography>
                            </Box>
                            <TextField
                                select
                                size="small"
                                label={t('operations.delay')}
                                value={delay}
                                disabled={step > 0}
                                onChange={e => setDelay(Number(e.target.value))}>
                                {[0, 5, 10, 15, 20, 30, 45, 60].map(n => (
                                    <MenuItem key={n} value={n}>
                                        {n} min
                                    </MenuItem>
                                ))}
                            </TextField>
                            {next && (
                                <Typography variant="body2">
                                    {t('operations.next', {
                                        time:
                                            next.time.slice(0, 10) === current.time.slice(0, 10)
                                                ? label(next)
                                                : format(parseISO(next.time), t('format.datetime')),
                                        name: next.label,
                                    })}
                                </Typography>
                            )}
                            <Button variant="contained" onClick={advance}>
                                {step === 0
                                    ? t('operations.call')
                                    : step === 1
                                      ? t('operations.start')
                                      : t('operations.finish')}
                            </Button>
                        </>
                    ) : (
                        <Alert severity="success">{t('operations.complete')}</Alert>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button
                    onClick={() => {
                        setIndex(0)
                        setDelay(0)
                        setStep(0)
                    }}>
                    {t('operations.restart')}
                </Button>
                <Button onClick={close}>{t('common.close')}</Button>
            </DialogActions>
        </Dialog>
    )
}
