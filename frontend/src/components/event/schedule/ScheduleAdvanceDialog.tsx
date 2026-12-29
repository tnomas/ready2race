import {ShiftPreview} from './ShiftPreview'
import {shiftDialogLayout} from './shiftDialogLayout'
import {useSchedulePreview} from './useSchedulePreview'
import {StartCheck} from '../../../learn/StartCheck'
import {useEffect, useMemo, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {FormContainer, useForm, useWatch} from 'react-hook-form-mui'
import {
    Alert,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material'
import {format} from 'date-fns'
import BaseDialog from '@components/BaseDialog.tsx'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {advanceAfterSkippedSlot} from '@api/sdk.gen.ts'
import {EventScheduleSlotDto} from '@api/types.gen.ts'
import {useFeedback} from '@utils/hooks.ts'
import {advanceOffer, slotLabel} from './common.ts'
import {ScheduleErrorText, advanceErrorText} from './scheduleError.ts'

type AdvanceForm = {
    targetSlotId: string
}

type Props = {
    eventId: string
    open: boolean
    onClose: () => void
    reloadData: () => void
    /** Der eben entfallene Slot — Ausgangspunkt und Quelle des Delta. */
    skippedSlot: EventScheduleSlotDto | undefined
    slots: EventScheduleSlotDto[]
}

/**
 * Das Angebot nach einer Absage: Soll der Zeitplan in die frei gewordene Zeit nachrücken, und bis
 * wohin? Bewusst ein eigener Dialog neben dem Verschieben-Werkzeug, obwohl beide dieselbe Vorschau
 * zeigen — hier gibt es nur eine Entscheidung zu treffen (den Bis-Slot), Startpunkt und Minutenzahl
 * stehen mit der Absage schon fest. Wer den Dialog schließt, lässt den Zeitplan so, wie die Absage
 * ihn hinterlassen hat; das Vorziehen ist ein Angebot, keine Folge.
 */
const ScheduleAdvanceDialog = ({eventId, open, onClose, reloadData, skippedSlot, slots}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const formContext = useForm<AdvanceForm>({defaultValues: {targetSlotId: ''}})

    const [previewError, setPreviewError] = useState<ScheduleErrorText | null>(null)

    const watched = useWatch({control: formContext.control})

    const offer = useMemo(
        () => (skippedSlot ? advanceOffer(slots, skippedSlot) : null),
        [slots, skippedSlot],
    )

    const targetOptions = useMemo(
        () =>
            (offer?.targets ?? []).map(s => ({
                id: s.id,
                label: `${format(new Date(s.startTime), t('format.datetime'))} – ${slotLabel(s)}`,
            })),
        [offer, t],
    )

    // Wie im Verschieben-Dialog: jede Änderung nach der Vorschau entwertet sie, "Anwenden" bleibt
    // dann gesperrt, bis erneut vorgeschaut wurde.

    const errorContext = useMemo(
        () => ({
            slotName: (slotId: string) => {
                const slot = slots.find(s => s.id === slotId)
                return slot ? slotLabel(slot) : undefined
            },
            formatTime: (isoDateTime: string) =>
                format(new Date(isoDateTime), t('format.datetime')),
        }),
        [slots, t],
    )

    const showError = (
        error: {status: {value: number}} & Parameters<typeof advanceErrorText>[0],
    ) => {
        // 409 (nicht abgesagt) und 422 (kein Delta, unbrauchbarer Bis-Slot) sind beide fachliche
        // Ablehnungen mit eigenem Text — nur alles Übrige ist ein echter Ausfall.
        if (error.status.value === 409 || error.status.value === 422) {
            setPreviewError(advanceErrorText(error, errorContext))
        } else {
            feedback.error(t('common.error.unexpected'))
        }
    }

    const {
        previewRows,
        previewSnapshot,
        previewing,
        applying,
        problem,
        resetPreview,
        close,
        preview,
        apply,
    } = useSchedulePreview(slots, onClose, reloadData, showError)
    const request = (data: AdvanceForm) => (dryRun: boolean) =>
        advanceAfterSkippedSlot({
            path: {eventId, slotId: skippedSlot!.id},
            body: {targetSlotId: data.targetSlotId, dryRun},
        })
    const runPreview = (data: AdvanceForm) => {
        if (!skippedSlot) return
        setPreviewError(null)
        return preview(JSON.stringify(data), request({...data}))
    }
    const handleApply = () => {
        if (!skippedSlot) return
        const data = {...formContext.getValues()}
        return apply(JSON.stringify(data), request(data), () =>
            feedback.success(
                t('event.schedule.advance.success', {minutes: offer?.deltaMinutes ?? 0}),
            ),
        )
    }
    const changed = previewRows?.filter(row => row.changed).length ?? 0
    const previewStale = previewSnapshot !== null && previewSnapshot !== JSON.stringify(watched)
    const canApply = changed > 0 && !previewStale && !applying && !previewing && !problem
    useEffect(() => {
        if (open) {
            formContext.reset({targetSlotId: ''})
            resetPreview()
            setPreviewError(null)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open])
    return (
        <BaseDialog sx={shiftDialogLayout} open={open} onClose={close} maxWidth={'sm'}>
            <DialogTitle>{t('event.schedule.advance.title')}</DialogTitle>
            <FormContainer formContext={formContext} onSuccess={runPreview}>
                <DialogContent dividers>
                    <Stack spacing={{xs: 1.5, sm: 2}}>
                        {skippedSlot && offer && (
                            <>
                                <Typography>
                                    {t('event.schedule.advance.intro', {
                                        label: slotLabel(skippedSlot),
                                        time: format(
                                            new Date(skippedSlot.startTime),
                                            t('format.datetime'),
                                        ),
                                        minutes: offer.deltaMinutes,
                                    })}
                                </Typography>
                                <FormInputSelect
                                    name={'targetSlotId'}
                                    label={t('event.schedule.advance.targetSlot')}
                                    required
                                    options={targetOptions}
                                />
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {t('event.schedule.advance.help', {
                                        minutes: offer.deltaMinutes,
                                    })}
                                </Typography>
                            </>
                        )}
                        {previewError && (
                            <Alert severity={'warning'}>
                                {t(previewError.key, previewError.values)}
                            </Alert>
                        )}
                        {problem && (
                            <Alert severity="warning">
                                {t(
                                    problem === 'uncertain'
                                        ? 'operations.uncertain'
                                        : 'operations.stale',
                                )}
                            </Alert>
                        )}
                        {previewRows && !previewStale && (
                            <>
                                <Typography>
                                    {t('operations.affected', {total: changed})}
                                </Typography>
                                {changed > 0 && <StartCheck eventId={eventId} rows={previewRows} />}
                            </>
                        )}
                        {previewRows && !previewStale && <ShiftPreview rows={previewRows} />}
                        {previewStale && (
                            <Typography role="status" color={'text.secondary'} variant={'body2'}>
                                {t('event.schedule.shift.unchanged')}
                            </Typography>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions disableSpacing>
                    <Button onClick={close} disabled={previewing || applying}>
                        {t('event.schedule.advance.decline')}
                    </Button>
                    <SubmitButton disabled={applying || !!problem} submitting={previewing}>
                        {t('event.schedule.shift.preview')}
                    </SubmitButton>
                    <SubmitButton
                        type={'button'}
                        submitting={applying}
                        disabled={!canApply}
                        onClick={handleApply}>
                        {t('event.schedule.advance.apply')}
                    </SubmitButton>
                </DialogActions>
            </FormContainer>
        </BaseDialog>
    )
}

export default ScheduleAdvanceDialog
