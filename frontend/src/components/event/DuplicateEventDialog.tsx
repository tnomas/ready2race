import {useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    FormHelperText,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {duplicateEvent} from '@api/sdk.gen.ts'
import {EventDto} from '@api/types.gen.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useFeedback} from '@utils/hooks.ts'
import {isPastDay} from './eventListLogic.ts'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'
import {
    canDuplicate,
    duplicateEventRequest,
    DuplicateEventForm,
    nameAfterToggle,
} from './duplicateEventLogic.ts'

/**
 * „Veranstaltung duplizieren“ (ADR-0135): Name, neuer erster Tag, wahlweise als Testveranstaltung –
 * und nur dann mit Meldungen. Der Server kopiert den Aufbau; danach öffnen sich die Stammdaten der Kopie.
 */
export const DuplicateEventDialog = ({
    source,
    onClose,
}: {
    source: EventDto
    onClose: () => void
}) => {
    const {t, i18n} = useTranslation()
    const navigate = useNavigate()
    const feedback = useFeedback()
    const suggestions = {
        copy: t('duplicateEvent.copyName', {name: source.name}),
        test: t('duplicateEvent.testName', {name: source.name}),
    }
    const [form, setForm] = useState<DuplicateEventForm>({
        name: suggestions.copy,
        firstDay: source.firstEventDay ?? '',
        test: false,
        withRegistrations: false,
    })
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const submit = async () => {
        setError(null)
        const {data, error} = await runRequest(setBusy, () =>
            duplicateEvent({path: {eventId: source.id}, body: duplicateEventRequest(form)}),
        )
        if (isRequestNetworkError(error)) setError(t('common.error.network'))
        else if (error || data === undefined) setError(t('duplicateEvent.error'))
        else {
            onClose()
            feedback.success(t('duplicateEvent.success', {name: form.name.trim()}))
            // Auf die Startseite der Kopie: Dort steht, was sie mitgebracht hat und was noch fehlt.
            void navigate({to: '/event/$eventId', params: {eventId: data}})
        }
    }

    const sourceDays = formatEventDateRange(
        source.firstEventDay,
        source.lastEventDay,
        i18n.language,
    )

    return (
        <Dialog
            open
            fullWidth
            maxWidth="sm"
            onClose={busy ? undefined : onClose}
            aria-labelledby="duplicate-event-title">
            <DialogTitle id="duplicate-event-title">{t('duplicateEvent.title')}</DialogTitle>
            <DialogContent>
                <Stack spacing={2.5} sx={{pt: 0.5}}>
                    <Typography sx={{overflowWrap: 'anywhere'}}>
                        {t('duplicateEvent.intro', {name: source.name})}
                    </Typography>
                    <TextField
                        label={t('duplicateEvent.name')}
                        value={form.name}
                        required
                        fullWidth
                        onChange={e => setForm(old => ({...old, name: e.target.value}))}
                    />
                    <TextField
                        label={t('duplicateEvent.firstDay')}
                        type="date"
                        value={form.firstDay}
                        disabled={!source.firstEventDay}
                        fullWidth
                        slotProps={{inputLabel: {shrink: true}}}
                        helperText={
                            sourceDays
                                ? t('duplicateEvent.firstDayHint', {date: sourceDays})
                                : t('duplicateEvent.firstDayNone')
                        }
                        onChange={e => setForm(old => ({...old, firstDay: e.target.value}))}
                    />
                    {/* Wer das Datum der Quelle stehen lässt, bekommt eine Kopie in der Vergangenheit:
                        Meldezeitraum und Zeitplan liegen dann schon hinter ihm. */}
                    {isPastDay(form.firstDay) && (
                        <Alert severity={'warning'}>{t('duplicateEvent.pastDay')}</Alert>
                    )}
                    <div>
                        <FormControlLabel
                            sx={{m: 0, minHeight: 44}}
                            control={
                                <Switch
                                    checked={form.test}
                                    onChange={(_, test) =>
                                        setForm(old => ({
                                            ...old,
                                            test,
                                            name: nameAfterToggle(old.name, suggestions, test),
                                        }))
                                    }
                                />
                            }
                            label={t('duplicateEvent.asTest')}
                        />
                        <FormHelperText sx={{ml: 0}}>{t('testEvent.createHint')}</FormHelperText>
                    </div>
                    {form.test && (
                        <div>
                            <FormControlLabel
                                sx={{m: 0, minHeight: 44}}
                                control={
                                    <Checkbox
                                        checked={form.withRegistrations}
                                        onChange={(_, withRegistrations) =>
                                            setForm(old => ({...old, withRegistrations}))
                                        }
                                    />
                                }
                                label={t('duplicateEvent.withRegistrations')}
                            />
                            <FormHelperText sx={{ml: 0}}>
                                {t('duplicateEvent.withRegistrationsHint')}
                            </FormHelperText>
                        </div>
                    )}
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'},
                            gap: 2,
                            pt: 0.5,
                        }}>
                        <div>
                            <Typography variant="subtitle2">
                                {t('duplicateEvent.includedTitle')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {t(
                                    form.test && form.withRegistrations
                                        ? 'duplicateEvent.includedWithRegistrations'
                                        : 'duplicateEvent.included',
                                )}
                            </Typography>
                        </div>
                        <div>
                            <Typography variant="subtitle2">
                                {t('duplicateEvent.excludedTitle')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {t(
                                    form.test && form.withRegistrations
                                        ? 'duplicateEvent.excludedWithRegistrations'
                                        : 'duplicateEvent.excluded',
                                )}
                            </Typography>
                        </div>
                    </Box>
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={busy}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant="contained"
                    disabled={busy || !canDuplicate(form)}
                    onClick={() => void submit()}>
                    {t('duplicateEvent.submit')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
