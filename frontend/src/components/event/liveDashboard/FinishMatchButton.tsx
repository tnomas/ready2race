import {useState} from 'react'
import {
    Box,
    Button,
    CircularProgress,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Stack,
} from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import {useTranslation} from 'react-i18next'
import BaseDialog from '@components/BaseDialog.tsx'
import {MatchResultStatus, matchResultStatuses} from '@utils/matchResultStatus.ts'
import {TOUCH_TARGET_PX} from './cardActionPlan.ts'

type Props = {
    /** Der gewählte Status gilt für alle Boote ohne Ergebnis; null lässt sie offen. */
    onFinish: (openResults: MatchResultStatus | null) => Promise<void>
    /** Anzahl der Boote ohne Ergebnis; dann fragt die Rückfrage zusätzlich, was mit ihnen geschieht. */
    openTeamCount: number
    disabled?: boolean
    /**
     * `primary` (Standard): gefüllt in dunklem Grün — die Hauptaktion der Karte. `secondary`:
     * umrandet, wenn auf derselben Karte eine andere Handlung vorn steht (in Vorbereitung).
     */
    emphasis?: 'primary' | 'secondary'
    /** Füllt die verfügbare Breite (Hauptknopf am Telefon). */
    grow?: boolean
}

const statusLabelKeys = {
    DNS: 'event.liveDashboard.control.openResults.DNS',
    DNF: 'event.liveDashboard.control.openResults.DNF',
    DSQ: 'event.liveDashboard.control.openResults.DSQ',
} as const satisfies Record<MatchResultStatus, string>

/**
 * „Lauf beenden“ mit Rückfrage in Klartext (Befund N-14 vom 21.12.2026, ADR-0138): Ein Tipper am
 * Steg beendet nichts mehr. Die Rückfrage sagt, was das Beenden auslöst, und nennt den Rückweg
 * („Wieder öffnen“, solange die nächste Runde nicht steht). Sie ersetzt die frühere Bedenkzeit von
 * fünf Sekunden: Die lief ab, ohne dass jemand hinsah, und sagte nichts über die Folgen.
 *
 * Fehlen noch Ergebnisse, fragt dieselbe Rückfrage, was mit diesen Booten geschieht. Abmelden
 * gehört nicht dazu — das bleibt dem Regattabüro vorbehalten.
 */
const FinishMatchButton = ({
    onFinish,
    openTeamCount,
    disabled,
    emphasis = 'primary',
    grow = false,
}: Props) => {
    const {t} = useTranslation()
    const [submitting, setSubmitting] = useState(false)
    const [asking, setAsking] = useState(false)

    const confirm = async (openResults: MatchResultStatus | null) => {
        setAsking(false)
        setSubmitting(true)
        try {
            await onFinish(openResults)
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <>
            <Button
                variant={emphasis === 'primary' ? 'contained' : 'outlined'}
                // dunkles Grün statt des hellen Theme-Tons: der Button muss auch bei Sonne stehen
                sx={{
                    minHeight: TOUCH_TARGET_PX,
                    flex: grow ? '1 1 auto' : undefined,
                    fontWeight: 700,
                    ...(emphasis === 'primary'
                        ? {
                              backgroundColor: 'success.dark',
                              '&:hover': {backgroundColor: 'success.dark'},
                          }
                        : {color: 'success.dark', borderColor: 'success.dark'}),
                }}
                disabled={disabled || submitting}
                startIcon={
                    submitting ? (
                        <Box display="flex">
                            <CircularProgress size={16} color="inherit" />
                        </Box>
                    ) : (
                        <CheckIcon />
                    )
                }
                onClick={() => setAsking(true)}>
                {submitting
                    ? t('event.liveDashboard.control.finishing')
                    : t('event.liveDashboard.control.finish')}
            </Button>
            <BaseDialog open={asking} maxWidth="xs" onClose={() => setAsking(false)}>
                <DialogTitle>{t('event.liveDashboard.control.confirmFinish.title')}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {t('event.liveDashboard.control.confirmFinish.consequences')}
                    </DialogContentText>
                    <DialogContentText sx={{mt: 1.5}}>
                        {t('event.liveDashboard.control.confirmFinish.wayBack')}
                    </DialogContentText>
                    {openTeamCount > 0 && (
                        <>
                            <DialogContentText sx={{mt: 2, color: 'text.primary'}}>
                                {t('event.liveDashboard.control.openResults.question', {
                                    count: openTeamCount,
                                })}
                            </DialogContentText>
                            {/* Ein Knopf je Status, untereinander: am Steg wird mit dem Daumen getroffen. */}
                            <Stack spacing={1} sx={{mt: 1.5}}>
                                {matchResultStatuses.map(status => (
                                    <Button
                                        key={status}
                                        variant="outlined"
                                        sx={{minHeight: TOUCH_TARGET_PX}}
                                        onClick={() => void confirm(status)}>
                                        {t('event.liveDashboard.control.confirmFinish.withStatus', {
                                            status,
                                            label: t(statusLabelKeys[status]),
                                        })}
                                    </Button>
                                ))}
                            </Stack>
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAsking(false)} sx={{minHeight: TOUCH_TARGET_PX}}>
                        {t('common.cancel')}
                    </Button>
                    <Button
                        variant={openTeamCount > 0 ? 'text' : 'contained'}
                        onClick={() => void confirm(null)}
                        sx={{minHeight: TOUCH_TARGET_PX}}>
                        {openTeamCount > 0
                            ? t('event.liveDashboard.control.confirmFinish.keepOpen')
                            : t('event.liveDashboard.control.finish')}
                    </Button>
                </DialogActions>
            </BaseDialog>
        </>
    )
}

export default FinishMatchButton
