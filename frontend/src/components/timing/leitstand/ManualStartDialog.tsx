import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useEffect, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {recordManualStart} from '@api/sdk.gen.ts'
import {useFeedback} from '@utils/hooks.ts'
import {parseServerLocalDateTime, serverZoneOffsetMs} from '@utils/timing/serverTime.ts'
import {
    formatClock,
    manualStartProblem,
    MissingStart,
    parseClockOnDay,
} from '@components/timing/leitstand/manualStart.ts'
import {formatTimeOfDay} from '@components/timing/leitstand/format.ts'

export type ManualStartDialogProps = {
    open: boolean
    onClose: () => void
    eventId: string
    matchId: string
    /** „Wettkampf · Lauf“ für die Überschrift. */
    matchLabel: string
    /** Ist-Start des Laufs laut Steg (zonenlose Wanduhr des Servers), der Vorschlag für das Feld. */
    matchStartedAt: string | undefined
    missing: MissingStart
    onSaved: () => void
}

/** Die Fehlercodes des Servers, die der Dialog in Klartext übersetzt. */
const KNOWN_CODES = [
    'TIMING_MANUAL_START_NOT_NEEDED',
    'TIMING_MANUAL_START_NO_STATION',
    'TIMING_MANUAL_START_IN_FUTURE',
] as const
type KnownCode = (typeof KNOWN_CODES)[number]

function errorCodeOf(error: unknown): KnownCode | null {
    if (typeof error !== 'object' || error === null) return null
    const code = (error as {errorCode?: unknown}).errorCode
    return KNOWN_CODES.find(known => known === code) ?? null
}

/**
 * „Start nachtragen“ (Befund N-9 vom 21.12.2026): Der Start eines Laufs wurde nicht gemessen, die
 * Boote sind im Ziel, und ohne Start gibt es keine Zeit. Der Leitstand trägt die Uhrzeit des Starts
 * nach - für alle Boote des Laufs ohne Startzeit. Die Handlung wird mit Konto und Grund
 * protokolliert; ein gemessener Start wird dabei nie überschrieben.
 *
 * Eingegeben wird eine Uhrzeit, keine Dauer: Wer am Steg auf die Uhr gesehen oder die Startzeit
 * notiert hat, kennt die Uhrzeit. Der Tag ist der der ersten Zielzeit des Laufs (sonst der des
 * Starts laut Steg, sonst heute).
 */
const ManualStartDialog = ({
    open,
    onClose,
    eventId,
    matchId,
    matchLabel,
    matchStartedAt,
    missing,
    onSaved,
}: ManualStartDialogProps) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const [timeInput, setTimeInput] = useState('')
    const [reason, setReason] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [serverProblem, setServerProblem] = useState<KnownCode | null>(null)
    const [touched, setTouched] = useState(false)

    const jettyStartMillis =
        matchStartedAt !== undefined
            ? parseServerLocalDateTime(matchStartedAt, serverZoneOffsetMs())
            : undefined
    const jettyStart =
        jettyStartMillis !== undefined && !Number.isNaN(jettyStartMillis)
            ? jettyStartMillis
            : undefined

    // Nur beim Öffnen vorbelegen (wie der Bearbeiten-Dialog): Ein Push darf die Eingabe nicht
    // überschreiben.
    useEffect(() => {
        if (!open) return
        setTimeInput(jettyStart !== undefined ? formatClock(jettyStart) : '')
        setReason('')
        setServerProblem(null)
        setTouched(false)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, matchId])

    const day = missing.earliestFinishMillis ?? jettyStart ?? Date.now()
    const startMillis = parseClockOnDay(timeInput, day)
    const problem = manualStartProblem(startMillis, Date.now(), missing.earliestFinishMillis)
    const showProblem = problem !== null && (touched || timeInput.trim().length > 0)

    const handleSave = () => {
        setTouched(true)
        if (problem !== null || startMillis === null) return
        setSubmitting(true)
        setServerProblem(null)
        void (async () => {
            try {
                const {error} = await recordManualStart({
                    path: {eventId, matchId},
                    body: {
                        timestampMillis: startMillis,
                        ...(reason.trim().length > 0 ? {reason: reason.trim()} : {}),
                    },
                })
                if (error !== undefined) {
                    const code = errorCodeOf(error)
                    if (code !== null) setServerProblem(code)
                    else feedback.error(t('timing.leitstand.results.manualStart.error'))
                    return
                }
                feedback.success(
                    t('timing.leitstand.results.manualStart.success', {
                        match: matchLabel,
                        time: formatClock(startMillis),
                    }),
                )
                onSaved()
                onClose()
            } catch {
                feedback.error(t('common.error.unexpected'))
            } finally {
                setSubmitting(false)
            }
        })()
    }

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle>{t('timing.leitstand.results.manualStart.title')}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    <Typography variant="body2" color="text.secondary">
                        {matchLabel}
                    </Typography>
                    <Typography variant="body2">
                        {t('timing.leitstand.results.manualStart.intro', {
                            count: missing.withoutStart,
                        })}
                    </Typography>
                    <TextField
                        autoFocus
                        label={t('timing.leitstand.results.manualStart.time')}
                        placeholder="14:03:27.45"
                        value={timeInput}
                        disabled={submitting}
                        error={showProblem}
                        helperText={
                            showProblem
                                ? t(`timing.leitstand.results.manualStart.problem.${problem}`, {
                                      finish:
                                          missing.earliestFinishMillis !== undefined
                                              ? formatTimeOfDay(missing.earliestFinishMillis)
                                              : '',
                                  })
                                : jettyStart !== undefined
                                  ? t('timing.leitstand.results.manualStart.timeHelpJetty', {
                                        time: formatClock(jettyStart),
                                    })
                                  : t('timing.leitstand.results.manualStart.timeHelp')
                        }
                        onChange={event => setTimeInput(event.target.value)}
                        onBlur={() => setTouched(true)}
                        onKeyDown={event => {
                            if (event.key === 'Enter') handleSave()
                        }}
                        inputProps={{inputMode: 'decimal', style: {fontFamily: 'monospace'}}}
                    />
                    <TextField
                        label={t('timing.leitstand.results.manualStart.reason')}
                        helperText={t('timing.leitstand.results.manualStart.reasonHelp')}
                        value={reason}
                        disabled={submitting}
                        onChange={event => setReason(event.target.value)}
                        inputProps={{maxLength: 255}}
                    />
                    {serverProblem !== null && (
                        <Alert severity="warning">
                            {t(`timing.leitstand.results.manualStart.server.${serverProblem}`)}
                        </Alert>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={submitting}>
                    {t('common.cancel')}
                </Button>
                <Button variant="contained" onClick={handleSave} disabled={submitting}>
                    {t('timing.leitstand.results.manualStart.submit')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

export default ManualStartDialog
