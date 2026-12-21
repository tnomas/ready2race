import {Button, Chip, Stack, TextField, Typography} from '@mui/material'
import {useState} from 'react'
import EventNoteIcon from '@mui/icons-material/EventNote'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import QrNimiqScanner from '@components/qrApp/QrNimiqScanner.tsx'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import {useAppSession} from '@contexts/app/AppSessionContext.tsx'
import {useFeedback} from '@utils/hooks.ts'
import Config from '../../Config.ts'
import {BAND_CODE_LENGTH, bandInputProblem, parseBandCode} from '@utils/bandCode.ts'

/** Die Startseite der Scan-Welt. Sie ruft nichts ab: das Ergebnis lädt sich selbst. */
const ScanPage = () => {
    const {t} = useTranslation()
    const {event, scanRights, scanMode, worlds} = useAppSession()
    const navigate = useNavigate()
    const feedback = useFeedback()
    const [manualOpen, setManualOpen] = useState(false)
    const [manualCode, setManualCode] = useState('')

    // Scan und Handeingabe nehmen denselben Weg: eine Auswertung, dann die Ergebnisseite.
    const handleScan = (content: string) => {
        const code = parseBandCode(content)
        if (!code) {
            feedback.error(t('app.scan.notABand'))
            return
        }
        void navigate({to: '/app/scan/$qrCodeId', params: {qrCodeId: code}})
    }

    // Die Handeingabe sagt beim Tippen, was fehlt: „ungültig“ nach dem Absenden half niemandem.
    const problem = bandInputProblem(manualCode)
    const manualHelp =
        problem === null
            ? t('app.scan.manual.hint')
            : problem.kind === 'chars'
              ? t('app.scan.manual.problemChars')
              : t('app.scan.manual.problemLength', {
                    length: problem.count,
                    expected: BAND_CODE_LENGTH,
                })

    return (
        <AppColumn>
            <AppPageHeader
                title={t('app.scan.title')}
                subtitle={event?.name}
                onBack={worlds.length > 1 ? () => void navigate({to: '/app/start'}) : undefined}
                settings>
                {/* Wofür gerade gescannt wird, steht immer da. Wer mehrere Aufgaben darf, kommt
                    mit einem Tipp zum Wechseln; bei einer einzigen Aufgabe ist es nur Auskunft. */}
                {scanRights.length > 1 ? (
                    <Chip
                        clickable
                        className="cursor-pointer"
                        onClick={() => void navigate({to: '/app/einstellungen'})}
                        sx={{alignSelf: 'flex-start'}}
                        color={scanMode ? 'primary' : 'warning'}
                        label={
                            scanMode
                                ? t('app.scan.modeChip', {mode: t(`app.mode.${scanMode}`)})
                                : t('app.scan.modeUnset')
                        }
                    />
                ) : (
                    scanRights.length === 1 && (
                        <Typography variant="body2" color="text.secondary">
                            {t('app.scan.modeChip', {mode: t(`app.mode.${scanRights[0]}`)})}
                        </Typography>
                    )
                )}
            </AppPageHeader>
            <QrNimiqScanner callback={handleScan} />
            {manualOpen ? (
                <Stack
                    component="form"
                    spacing={2}
                    onSubmit={e => {
                        e.preventDefault()
                        handleScan(manualCode)
                    }}>
                    <TextField
                        autoFocus
                        fullWidth
                        label={t('app.scan.manual.label')}
                        helperText={manualHelp}
                        error={problem !== null}
                        value={manualCode}
                        onChange={e => setManualCode(e.target.value)}
                        slotProps={{
                            htmlInput: {
                                autoCapitalize: 'off',
                                autoCorrect: 'off',
                                spellCheck: false,
                            },
                        }}
                    />
                    <Stack direction="row" spacing={1}>
                        <Button onClick={() => setManualOpen(false)} variant="outlined" fullWidth>
                            {t('common.cancel')}
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            fullWidth
                            disabled={manualCode.trim() === '' || problem !== null}>
                            {t('app.scan.manual.submit')}
                        </Button>
                    </Stack>
                </Stack>
            ) : (
                <Button
                    onClick={() => setManualOpen(true)}
                    fullWidth
                    size="large"
                    variant="outlined">
                    {t('app.scan.manual.open')}
                </Button>
            )}
            <Button
                onClick={() => void navigate({to: '/app/einsaetze'})}
                startIcon={<EventNoteIcon />}
                fullWidth>
                {t('app.assignments.title')}
            </Button>
            {(Config.mode === 'development' || Config.mode === 'test') && (
                <Button
                    onClick={() => handleScan('b294a2e0-039d-4ede-bd84-c61a47dd9c04')}
                    fullWidth
                    size="large"
                    variant="outlined">
                    Skip ({Config.mode}-mode)
                </Button>
            )}
        </AppColumn>
    )
}

export default ScanPage
