import BaseDialog from '@components/BaseDialog.tsx'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {
    hasPracticeProgress,
    practiceHeatConflicts,
    practiceDayChanges,
    laterPracticeDelay,
    practiceDelays,
    beginTeam,
    teamExercise,
    practiceRole,
    nextOpen,
    practiceProgram,
    practiceOverlaps,
    practiceForecast,
} from './exercise'
import {useMemo, useReducer, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    FormControlLabel,
    Switch,
    DialogActions,
    DialogContent,
    DialogTitle,
    LinearProgress,
    IconButton,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {InfoOutlined, PlayCircleOutline, FileDownloadOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {format, addMinutes, parseISO} from 'date-fns'
import type {EventScheduleDto} from '@api/types.gen'
import {downloadBlob} from '@utils/download'
import {emergencySheet, rehearsalPlan} from './operations'

type Run = ReturnType<typeof rehearsalPlan>[number]
type Snapshot = {runs: Run[]; program: ReturnType<typeof practiceProgram>}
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
    const [info, setInfo] = useState(false)
    const [copy, setCopy] = useState<Snapshot | null>(null)
    const runs = useMemo(() => rehearsalPlan(schedule), [schedule])
    const save = () => {
        const text = emergencySheet(
            schedule,
            name,
            t('operations.paper'),
            t('operations.asOf', {
                date: format(asOf, t('format.date') + ' ' + t('format.time')),
            }),
            new Date(asOf),
            t,
            t('operations.notes'),
        )
        downloadBlob(
            new Blob([text], {type: 'text/plain;charset=utf-8'}),
            'Ready2Race-' + format(asOf, 'yyyy-MM-dd-HHmm') + '.txt',
        )
    }
    return (
        <Stack
            direction="row"
            flexWrap="wrap"
            useFlexGap
            gap={1}
            sx={{
                minWidth: 0,
                '& .MuiButton-root': {
                    minHeight: 44,
                    overflowWrap: 'anywhere',
                    whiteSpace: 'normal',
                },
                '& > .MuiButton-root': {width: {xs: '100%', sm: 'auto'}},
            }}>
            <Stack
                direction="row"
                alignItems="center"
                gap={0.5}
                sx={{
                    width: {xs: '100%', sm: 'auto'},
                    minWidth: 0,
                    maxWidth: '100%',
                    '& .MuiButton-root': {flex: 1},
                }}>
                <Button
                    startIcon={<PlayCircleOutline />}
                    variant="outlined"
                    disabled={!runs.length}
                    onClick={() => setCopy({runs, program: practiceProgram(schedule)})}>
                    {t('operations.try')}
                </Button>
                <IconButton
                    sx={{width: 44, height: 44, flexShrink: 0}}
                    aria-label={t('operations.probeInfo')}
                    aria-expanded={info}
                    size="small"
                    onClick={() => setInfo(!info)}>
                    <InfoOutlined fontSize="small" />
                </IconButton>
            </Stack>
            <Button
                startIcon={<FileDownloadOutlined />}
                disabled={!schedule.slots.length}
                onClick={save}>
                {t('operations.sheet')}
            </Button>
            {info && (
                <Typography
                    sx={{flexBasis: '100%', maxWidth: '65ch'}}
                    variant="body2"
                    color="text.secondary">
                    {t('operations.isolated')}
                </Typography>
            )}
            {copy && <Exercise {...copy} close={() => setCopy(null)} />}
        </Stack>
    )
}

function Exercise({runs, program, close}: Snapshot & {close: () => void}) {
    const {t} = useTranslation()
    const [{session: state, team, handover}, dispatch] = useReducer(teamExercise, runs, beginTeam)
    const {confirmAction} = useConfirmation()
    const leave = (restart: boolean) => {
        const action = restart ? () => dispatch({type: 'restart'}) : close
        if (!hasPracticeProgress(state)) return action()
        confirmAction(action, {
            title: t(restart ? 'drill.resetTitle' : 'drill.endTitle'),
            content: t('drill.discardHint'),
            cancelText: t('drill.resume'),
            okText: t(restart ? 'operations.restart' : 'drill.end'),
            destructive: true,
        })
    }
    const conflicts = useMemo(() => practiceHeatConflicts(state), [state])
    const role = practiceRole(state)
    const {index, offline} = state
    const current = state.runs[index]
    const checking = current?.phase === 'unconfirmed'
    const dayChanges = practiceDayChanges(state)
    const forecast = practiceForecast(state, program)
    const hasConflicts = !!(conflicts.length || forecast.length)
    const later = useMemo(
        () => (hasConflicts ? laterPracticeDelay(state, program) : undefined),
        [hasConflicts, state, program],
    )
    const overlaps =
        current && current.phase !== 'waiting' ? practiceOverlaps(current, program) : []
    const next = state.runs[nextOpen(state.runs, index)]
    const finished = state.runs.filter(r => r.phase === 'finished')
    const label = (run: typeof current) =>
        format(addMinutes(parseISO(run.time), run.delay), t('format.datetime'))
    const duration = (seconds: number) =>
        String(Math.floor(seconds / 60)).padStart(2, '0') +
        ':' +
        String(seconds % 60).padStart(2, '0')
    const count = t('drill.count', {done: finished.length, total: runs.length})
    return (
        <BaseDialog
            open
            maxWidth="sm"
            onClose={() => leave(false)}
            aria-labelledby="exercise-title">
            <DialogTitle id="exercise-title">{t('operations.try')}</DialogTitle>
            <DialogContent dividers>
                <Stack
                    spacing={{xs: 1.5, sm: 2}}
                    sx={{
                        overflowWrap: 'anywhere',
                        minWidth: 0,
                        '& .MuiButton-root': {
                            minHeight: 44,
                            whiteSpace: 'normal',
                            overflowWrap: 'anywhere',
                        },
                    }}>
                    <Alert severity="info">{t('operations.isolated')}</Alert>
                    <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1}>
                        <Box sx={{flex: '1 1 10rem'}}>
                            <Typography variant="body2" role="status">
                                {count}
                            </Typography>
                            <LinearProgress
                                variant="determinate"
                                value={(100 * finished.length) / runs.length}
                                aria-label={count}
                            />
                        </Box>
                        <FormControlLabel
                            control={
                                <Switch checked={team} onChange={() => dispatch({type: 'team'})} />
                            }
                            label={t('handover.mode')}
                            sx={{
                                m: 0,
                                minHeight: 44,
                                maxWidth: '100%',
                                '& .MuiFormControlLabel-label': {fontSize: '0.875rem'},
                            }}
                        />
                    </Stack>
                    {team && role && (
                        <Alert severity="info" role="status">
                            <Typography variant="subtitle2">{t(`handover.${role}`)}</Typography>
                            {handover && current && (
                                <>
                                    <Typography sx={{overflowWrap: 'anywhere'}}>
                                        {label(current)} · {current.label} ·{' '}
                                        {t(`drill.${current.phase}`)}
                                    </Typography>
                                    <Typography variant="body2">{t('handover.hint')}</Typography>
                                    <Button
                                        variant="contained"
                                        sx={{mt: 1, minHeight: 44}}
                                        onClick={() => dispatch({type: 'accept'})}>
                                        {t('handover.accept')}
                                    </Button>
                                </>
                            )}
                        </Alert>
                    )}
                    {handover ? null : current ? (
                        <>
                            <TextField
                                select
                                size="small"
                                label={t('operations.run')}
                                value={index}
                                disabled={offline || checking}
                                onChange={e =>
                                    dispatch({type: 'select', index: Number(e.target.value)})
                                }>
                                {state.runs.map((r, i) => (
                                    <MenuItem
                                        key={r.id}
                                        value={i}
                                        disabled={r.phase === 'finished'}
                                        sx={{whiteSpace: 'normal'}}>
                                        {i + 1} / {runs.length} · {r.label} ·{' '}
                                        {t(`drill.${r.phase}`)}
                                    </MenuItem>
                                ))}
                            </TextField>
                            <Box
                                sx={{borderLeft: 4, borderColor: 'primary.main', pl: 2}}
                                aria-live="polite">
                                <Typography variant="body2" color="text.secondary">
                                    {current.phase === 'unconfirmed'
                                        ? t('drill.unconfirmed')
                                        : current.phase === 'pending'
                                          ? t('drill.pending')
                                          : current.phase === 'finished'
                                            ? t('drill.finished')
                                            : t(`operations.${current.phase}`)}
                                </Typography>
                                <Typography variant="h3" sx={{fontVariantNumeric: 'tabular-nums'}}>
                                    {label(current)}
                                </Typography>
                                <Typography sx={{overflowWrap: 'anywhere'}}>
                                    {current.label}
                                </Typography>
                                {current.restarts > 0 && (
                                    <Typography color="text.secondary" variant="body2">
                                        {t('drill.restarts', {total: current.restarts})}
                                    </Typography>
                                )}
                            </Box>
                            {current.phase === 'waiting' && (
                                <TextField
                                    select
                                    size="small"
                                    sx={{
                                        '& .MuiSelect-select': {
                                            whiteSpace: 'normal',
                                            overflowWrap: 'anywhere',
                                        },
                                    }}
                                    label={t('operations.delay')}
                                    value={current.delay}
                                    onChange={e =>
                                        dispatch({type: 'delay', minutes: Number(e.target.value)})
                                    }>
                                    {practiceDelays.map(n => (
                                        <MenuItem
                                            key={n}
                                            value={n}
                                            sx={{
                                                minHeight: 44,
                                                whiteSpace: 'normal',
                                                overflowWrap: 'anywhere',
                                            }}>
                                            {n} min · {label({...current, delay: n})}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                            {dayChanges.length > 0 && (
                                <Alert
                                    severity="info"
                                    role="status"
                                    sx={{
                                        '& .MuiAlert-message': {
                                            minWidth: 0,
                                            overflowWrap: 'anywhere',
                                        },
                                    }}>
                                    <Typography variant="body2" fontWeight={600}>
                                        {t('drill.dayChange', {total: dayChanges.length})}
                                    </Typography>
                                    <Box sx={{maxHeight: '20vh', overflowY: 'auto'}}>
                                        {dayChanges.map(run => (
                                            <Typography
                                                key={run.id}
                                                variant="body2"
                                                sx={{mt: 0.5, fontVariantNumeric: 'tabular-nums'}}>
                                                {run.label} · {label({...run, delay: 0})} →{' '}
                                                {label(run)}
                                            </Typography>
                                        ))}
                                    </Box>
                                </Alert>
                            )}
                            {(current.phase === 'running' ||
                                current.phase === 'pending' ||
                                checking) && (
                                <Box
                                    sx={{
                                        border: 1,
                                        borderColor: 'divider',
                                        borderRadius: 2,
                                        p: 1.5,
                                    }}>
                                    <Stack
                                        direction="row"
                                        gap={1}
                                        alignItems="baseline"
                                        flexWrap="wrap">
                                        <Typography
                                            variant="h2"
                                            component="span"
                                            sx={{fontVariantNumeric: 'tabular-nums'}}>
                                            {duration(current.elapsed)}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {t('drill.clock')}
                                        </Typography>
                                    </Stack>
                                    {current.phase === 'running' && (
                                        <Stack
                                            direction="row"
                                            useFlexGap
                                            flexWrap="wrap"
                                            gap={1}
                                            sx={{mt: 1}}>
                                            {([30, 60, 300] as const).map(seconds => (
                                                <Button
                                                    variant="outlined"
                                                    sx={{
                                                        minWidth: 0,
                                                        flex: 1,
                                                        px: 0.5,
                                                        whiteSpace: 'nowrap',
                                                    }}
                                                    key={seconds}
                                                    onClick={() =>
                                                        dispatch({type: 'tick', seconds})
                                                    }>
                                                    + {duration(seconds)}
                                                </Button>
                                            ))}
                                        </Stack>
                                    )}
                                </Box>
                            )}
                            {[
                                {
                                    rows: conflicts,
                                    title: t('drill.fixedHeats', {total: conflicts.length}),
                                    hint: t('drill.fixedHint'),
                                    id: 'heats',
                                },
                                {
                                    rows: forecast,
                                    title: t('drill.forecast', {total: forecast.length}),
                                    hint: t('drill.fixedProgram'),
                                    id: 'program',
                                },
                            ].map(
                                ({rows, title, hint, id}) =>
                                    rows.length > 0 && (
                                        <Alert
                                            key={id}
                                            severity="warning"
                                            sx={{overflowWrap: 'anywhere'}}>
                                            <Box
                                                component="details"
                                                sx={{
                                                    '& summary': {
                                                        cursor: 'pointer',
                                                        fontWeight: 600,
                                                    },
                                                }}>
                                                <summary>{title}</summary>
                                                <Typography variant="body2">{hint}</Typography>
                                                {rows.map(({run, item, start}) => (
                                                    <Box key={run.id + ':' + item.id} sx={{mt: 1}}>
                                                        <Typography
                                                            variant="body2"
                                                            fontWeight={600}>
                                                            {format(start, t('format.datetime'))} ·{' '}
                                                            {run.label}
                                                        </Typography>
                                                        <Typography variant="body2">
                                                            {format(
                                                                item.start,
                                                                t('format.datetime'),
                                                            )}{' '}
                                                            · {item.label}
                                                        </Typography>
                                                    </Box>
                                                ))}
                                            </Box>
                                        </Alert>
                                    ),
                            )}
                            {hasConflicts &&
                                (later !== undefined ? (
                                    <Button
                                        variant="outlined"
                                        sx={{minHeight: 44, overflowWrap: 'anywhere'}}
                                        onClick={() => dispatch({type: 'delay', minutes: later})}>
                                        {t('drill.tryLater', {minutes: later})} ·{' '}
                                        {label({...current, delay: later})}
                                    </Button>
                                ) : (
                                    <Typography variant="body2" role="status">
                                        {t('drill.noLater')}
                                    </Typography>
                                ))}
                            {overlaps.length > 0 && (
                                <Alert severity="warning" sx={{overflowWrap: 'anywhere'}}>
                                    <Typography variant="subtitle2">
                                        {t('drill.overlap')}
                                    </Typography>
                                    {overlaps.map(item => (
                                        <Typography key={item.id} variant="body2">
                                            {format(item.start, t('format.datetime'))} ·{' '}
                                            {item.label}
                                        </Typography>
                                    ))}
                                    <Typography variant="body2">
                                        {t('drill.fixedProgram')}
                                    </Typography>
                                </Alert>
                            )}
                            {checking && (
                                <>
                                    <Alert severity="warning">{t('drill.verifyHint')}</Alert>
                                    <Button
                                        variant="contained"
                                        onClick={() => dispatch({type: 'verify'})}>
                                        {t('drill.verify')}
                                    </Button>
                                </>
                            )}
                            {offline && (
                                <Alert severity="warning">
                                    {current.phase === 'pending'
                                        ? t('drill.buffer')
                                        : t('drill.disconnected')}
                                </Alert>
                            )}
                            {current.phase === 'waiting' && (
                                <Button
                                    variant="contained"
                                    onClick={() => dispatch({type: 'call'})}>
                                    {t('operations.call')}
                                </Button>
                            )}
                            {(current.phase === 'called' || current.phase === 'running') && (
                                <Stack
                                    direction={{xs: 'column', sm: 'row'}}
                                    gap={1}
                                    sx={{'& .MuiButton-root': {flex: {sm: '1 1 0'}, minWidth: 0}}}>
                                    {current.phase === 'called' && (
                                        <>
                                            <Button
                                                variant="contained"
                                                onClick={() => dispatch({type: 'start'})}>
                                                {t('operations.start')}
                                            </Button>
                                            <Button onClick={() => dispatch({type: 'withdraw'})}>
                                                {t('drill.withdraw')}
                                            </Button>
                                        </>
                                    )}
                                    {current.phase === 'running' && (
                                        <>
                                            <Button
                                                variant="contained"
                                                onClick={() => dispatch({type: 'finish'})}>
                                                {t('operations.finish')}
                                            </Button>
                                            {!offline && (
                                                <Button
                                                    variant="outlined"
                                                    onClick={() => dispatch({type: 'falseStart'})}>
                                                    {t('drill.falseStart')}
                                                </Button>
                                            )}
                                        </>
                                    )}
                                </Stack>
                            )}
                            {(current.phase === 'running' || offline) && (
                                <Button
                                    variant={offline ? 'contained' : 'outlined'}
                                    onClick={() => dispatch({type: 'network'})}>
                                    {offline ? t('drill.restore') : t('drill.interrupt')}
                                </Button>
                            )}
                            {current.phase === 'pending' && (
                                <Button
                                    variant="outlined"
                                    onClick={() => dispatch({type: 'loseReply'})}>
                                    {t('drill.loseReply')}
                                </Button>
                            )}
                            {next && (
                                <Typography variant="body2">
                                    {t('drill.next', {time: label(next), name: next.label})}
                                </Typography>
                            )}
                        </>
                    ) : (
                        <Alert severity="success">{t('operations.complete')}</Alert>
                    )}
                    {finished.length > 0 && (
                        <Box>
                            <Typography variant="subtitle2">{t('drill.summary')}</Typography>
                            {finished.map(r => (
                                <Stack
                                    direction="row"
                                    key={r.id}
                                    justifyContent="space-between"
                                    gap={1}
                                    sx={{borderTop: 1, borderColor: 'divider', py: 1}}>
                                    <Typography variant="body2" sx={{overflowWrap: 'anywhere'}}>
                                        {label(r)} · {r.label}
                                        {r.reconciled && (
                                            <Box
                                                component="span"
                                                sx={{display: 'block', fontWeight: 600}}>
                                                {t('drill.reconciled')}
                                            </Box>
                                        )}
                                        {r.restarts > 0
                                            ? ' · ' + t('drill.restarts', {total: r.restarts})
                                            : ''}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{fontVariantNumeric: 'tabular-nums'}}>
                                        {r.elapsed ? duration(r.elapsed) : '–'}
                                    </Typography>
                                </Stack>
                            ))}
                        </Box>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions
                disableSpacing
                sx={{
                    flexWrap: 'wrap',
                    gap: 1,
                    pb: {xs: 'max(12px, env(safe-area-inset-bottom))', sm: 1.5},
                    '& button': {
                        minHeight: 44,
                        flex: {xs: '1 1 auto', sm: '0 1 auto'},
                        overflowWrap: 'anywhere',
                    },
                }}>
                <Button onClick={() => leave(true)}>{t('operations.restart')}</Button>
                <Button onClick={() => leave(false)}>{t('common.close')}</Button>
            </DialogActions>
        </BaseDialog>
    )
}
