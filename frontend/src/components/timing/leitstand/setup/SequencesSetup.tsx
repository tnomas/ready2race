import {DisclosurePanel} from '@components/ui'
import {Fragment, useState} from 'react'
import {Box, Button, ButtonBase, IconButton, Paper, Stack, Tooltip, Typography} from '@mui/material'
import Add from '@mui/icons-material/Add'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import EditOutlined from '@mui/icons-material/EditOutlined'
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import {useTranslation} from 'react-i18next'
import {deleteTimingMode, getTimingModes} from '@api/sdk.gen.ts'
import {ApiError, TimingModeDto} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {playToneSequence, unlockAudio} from '@utils/timing/feedback.ts'
import TimingModeDialog from '@components/event/timing/TimingModeDialog.tsx'
import ToneSetPanel from '@components/event/timing/ToneSetPanel.tsx'
import {FlowStep, timingFlow} from './timingFlow.ts'

type Props = {
    eventId: string
    /** Typen geändert: der Profilbaum wählt aus genau dieser Liste. */
    onChanged: () => void
}

/**
 * Abläufe (ADR-0118): jeder Zeitnahmetyp als Band Countdown → Start → Zwischenzeit → Ziel, der
 * Fehlstart als Abzweig. An jeder Stelle klingt, was dort wirklich klingt (▶). Die Ton-Sätze, aus
 * denen die Typen wählen, stehen über der Liste; bearbeitet werden Typ und Satz in ihren Dialogen.
 */
const SequencesSetup = ({eventId, onChanged}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [sounds, setSounds] = useState(false)
    const [reloaded, setReloaded] = useState(0)
    const reload = () => {
        setReloaded(Date.now())
        onChanged()
    }
    const [dialog, setDialog] = useState<{open: boolean; mode?: TimingModeDto}>({open: false})

    const {data: modes, pending} = useFetch(signal => getTimingModes({signal, path: {eventId}}), {
        deps: [eventId, reloaded],
        onResponse: ({error}) => {
            if (error) feedback.error(t('common.error.unexpected'))
        },
    })

    const remove = (mode: TimingModeDto) =>
        confirmAction(
            async () => {
                const {error} = (await deleteTimingMode({
                    path: {eventId, modeId: mode.id},
                })) as {error?: ApiError}
                if (error !== undefined) {
                    feedback.error(
                        error.status?.value === 409
                            ? t('event.timing.modes.deleteBlocked', {name: mode.name})
                            : t('common.error.unexpected'),
                    )
                } else {
                    feedback.success(t('event.timing.modes.deleted'))
                    reload()
                }
            },
            {content: t('event.timing.modes.deleteConfirm', {name: mode.name}), destructive: true},
        )

    return (
        <Box
            sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: 'minmax(0,1fr)',
                alignItems: 'start',
            }}>
            <DisclosurePanel
                title={t('event.timing.toneSets.title')}
                open={sounds}
                onChange={setSounds}>
                <Box sx={{px: 2, pb: 2}}>
                    <ToneSetPanel eventId={eventId} onChanged={reload} />
                </Box>
            </DisclosurePanel>
            <Stack spacing={2}>
                <Stack direction={'row'} alignItems={'center'} flexWrap="wrap" gap={1}>
                    <Typography variant={'body2'} color={'text.secondary'} sx={{flex: 1}}>
                        {t('timing.setup.flows.hint')}
                    </Typography>
                    <Button
                        variant={'contained'}
                        startIcon={<Add />}
                        onClick={() => setDialog({open: true})}
                        sx={{cursor: 'pointer', flexShrink: 0}}>
                        {t('event.timing.modes.add')}
                    </Button>
                </Stack>
                {(modes ?? []).length === 0 && !pending && (
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('event.timing.modes.none')}
                    </Typography>
                )}
                {(modes ?? []).map(mode => (
                    <ModeFlowCard
                        key={mode.id}
                        mode={mode}
                        onEdit={() => setDialog({open: true, mode})}
                        onDelete={() => remove(mode)}
                    />
                ))}
            </Stack>

            <TimingModeDialog
                open={dialog.open}
                onClose={() => setDialog({open: false})}
                eventId={eventId}
                entity={dialog.mode}
                reloadData={reload}
            />
        </Box>
    )
}

const ModeFlowCard = ({
    mode,
    onEdit,
    onDelete,
}: {
    mode: TimingModeDto
    onEdit: () => void
    onDelete: () => void
}) => {
    const {t} = useTranslation()
    const flow = timingFlow(mode)
    const facts = [
        t(`event.timing.modes.startGrouping.${mode.startGrouping}`),
        ...(mode.startSequenceEnabled
            ? [
                  mode.intervalSeconds != null
                      ? t('event.timing.modes.describe.interval', {seconds: mode.intervalSeconds})
                      : t('event.timing.modes.describe.manualStart'),
              ]
            : [t('event.timing.modes.describe.noStartSequence')]),
    ].join(' · ')
    return (
        <Paper variant={'outlined'} sx={{p: {xs: 1.5, sm: 2}}}>
            <Stack direction={'row'} alignItems={'center'} spacing={1}>
                <Box sx={{flex: 1, minWidth: 0}}>
                    <Typography variant={'subtitle1'} sx={{fontWeight: 700}}>
                        {mode.name}
                    </Typography>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {facts}
                    </Typography>
                </Box>
                <Tooltip title={t('event.timing.modes.edit')}>
                    <IconButton
                        aria-label={t('event.timing.modes.edit')}
                        onClick={onEdit}
                        sx={{cursor: 'pointer'}}>
                        <EditOutlined fontSize={'small'} />
                    </IconButton>
                </Tooltip>
                <Tooltip title={t('common.delete')}>
                    <IconButton
                        aria-label={t('common.delete')}
                        onClick={onDelete}
                        sx={{cursor: 'pointer'}}>
                        <DeleteOutline fontSize={'small'} />
                    </IconButton>
                </Tooltip>
            </Stack>
            {/* Das Band: auf schmalen Bildschirmen seitlich scrollbar. */}
            <Box sx={{overflowX: 'auto', mt: 1.5, pb: 0.5}}>
                <Stack direction={'row'} alignItems={'stretch'} sx={{minWidth: 520}}>
                    {flow.main.map((step, index) => (
                        <Fragment key={step.kind}>
                            {index > 0 && (
                                <Box
                                    aria-hidden
                                    sx={{
                                        alignSelf: 'center',
                                        width: 24,
                                        height: 2,
                                        bgcolor: 'divider',
                                        flexShrink: 0,
                                    }}
                                />
                            )}
                            <FlowNode step={step} />
                        </Fragment>
                    ))}
                </Stack>
                {flow.falseStart && (
                    <Stack
                        direction={'row'}
                        alignItems={'center'}
                        spacing={1}
                        sx={{mt: 1, pl: {xs: 0, sm: 4}}}>
                        <Typography variant={'caption'} color={'text.secondary'}>
                            ↳
                        </Typography>
                        <FlowNode step={flow.falseStart} compact />
                    </Stack>
                )}
            </Box>
        </Paper>
    )
}

const FlowNode = ({step, compact = false}: {step: FlowStep; compact?: boolean}) => {
    const {t} = useTranslation()
    const audible = step.tones.length > 0
    const label = t(`timing.setup.flows.step.${step.kind}`)
    const detail =
        step.kind === 'countdown'
            ? t('timing.setup.flows.leadIn', {seconds: step.leadInSeconds})
            : step.perBoat
              ? t('timing.setup.flows.perBoat')
              : audible
                ? t('timing.setup.flows.tones', {count: step.tones.length})
                : t('timing.setup.flows.silent')
    return (
        <ButtonBase
            disabled={!audible}
            onClick={() => {
                unlockAudio()
                playToneSequence(step.tones)
            }}
            aria-label={audible ? t('timing.setup.flows.listen', {step: label}) : label}
            sx={{
                flex: compact ? 'none' : 1,
                minWidth: 110,
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 0.25,
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                border: 1,
                borderColor: step.kind === 'falseStart' ? 'warning.main' : 'divider',
                bgcolor: step.kind === 'start' ? 'action.hover' : 'background.paper',
                cursor: audible ? 'pointer' : 'default',
                textAlign: 'left',
                '&:hover .flow-play': {bgcolor: 'primary.main', color: 'primary.contrastText'},
            }}>
            <Stack direction={'row'} alignItems={'center'} spacing={0.75} sx={{width: '100%'}}>
                <Typography variant={'body2'} sx={{fontWeight: 700, flex: 1}}>
                    {label}
                </Typography>
                {audible && (
                    <Box
                        className={'flow-play'}
                        aria-hidden
                        sx={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            display: 'grid',
                            placeItems: 'center',
                            border: 1,
                            borderColor: 'primary.main',
                            color: 'primary.main',
                            transition: 'background-color 120ms',
                        }}>
                        <PlayArrowRounded sx={{fontSize: 18}} />
                    </Box>
                )}
            </Stack>
            <Typography variant={'caption'} color={'text.secondary'}>
                {detail}
            </Typography>
            {audible && <ToneTicks step={step} />}
        </ButtonBase>
    )
}

/** Die Töne als Striche über der Zeit: Höhe = Tonhöhe, Breite = Dauer — man sieht den Rhythmus. */
const ToneTicks = ({step}: {step: FlowStep}) => {
    const end = Math.max(...step.tones.map(x => x.atMillis + x.step.durationMillis), 1)
    return (
        <Box aria-hidden sx={{position: 'relative', width: '100%', height: 18, mt: 0.5}}>
            {step.tones.map((tone, i) => (
                <Box
                    key={i}
                    sx={{
                        position: 'absolute',
                        left: `${(tone.atMillis / end) * 100}%`,
                        width: `max(3px, ${(tone.step.durationMillis / end) * 100}%)`,
                        bottom: 0,
                        height: `${Math.min(100, 25 + (tone.step.frequencyHz / 1200) * 75)}%`,
                        bgcolor: step.kind === 'falseStart' ? 'warning.main' : 'primary.main',
                        borderRadius: 0.5,
                        opacity: 0.75,
                    }}
                />
            ))}
        </Box>
    )
}

export default SequencesSetup
