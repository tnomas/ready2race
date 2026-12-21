import {BaseEntityDialogProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import EntityDialog from '@components/EntityDialog.tsx'
import {
    Alert,
    Box,
    Checkbox,
    FormControlLabel,
    FormHelperText,
    Stack,
    Typography,
} from '@mui/material'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import {useForm} from 'react-hook-form-mui'
import {useUser} from '@contexts/user/UserContext'
import {readTemplateGlobal} from '@authorization/privileges'
import {TextLink} from '@components/ui'
import {useCallback} from 'react'
import {EventAppKey, EventDto} from '@api/types.gen.ts'
import {
    createEventRequest,
    eventDayDates,
    EventCreateForm,
    exceedsCreateDays,
    MAX_CREATE_DAYS,
} from './eventCreateRequest.ts'
import {addEvent, addEventDay} from '@api/sdk.gen.ts'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'
import {useNavigate} from '@tanstack/react-router'
import {useFeedback} from '@utils/hooks.ts'
import {ACTIVATABLE_APPS} from '../../pages/event/eventApps.ts'

const defaultValues: EventCreateForm = {
    name: '',
    description: '',
    location: '',
    challengeEvent: false,
    challengeResultType: 'DISTANCE',
    // ADR-0125: Apps werden je Veranstaltung gewählt; vorgewählt ist nichts außer dem Regattabüro.
    apps: [],
    test: false,
    firstDay: '',
    lastDay: '',
}

type SelectableApp = Exclude<EventAppKey, 'raceOffice'>

/** Eine Wahl mit ihrem Satz darunter; die ganze Zeile ist die Klickfläche. */
const Option = ({
    checked,
    onChange,
    label,
    note,
}: {
    checked: boolean
    onChange: (checked: boolean) => void
    label: string
    note: string
}) => (
    <FormControlLabel
        sx={{m: 0, alignItems: 'flex-start', minHeight: 44, minWidth: 0, cursor: 'pointer'}}
        control={
            <Checkbox checked={checked} onChange={(_, value) => onChange(value)} sx={{mt: -0.25}} />
        }
        label={
            <Box sx={{py: 0.75, minWidth: 0}}>
                <Typography variant={'body2'} sx={{fontWeight: 600}}>
                    {label}
                </Typography>
                <Typography
                    variant={'caption'}
                    color={'text.secondary'}
                    sx={{display: 'block', lineHeight: 1.35}}>
                    {note}
                </Typography>
            </Box>
        }
    />
)

/**
 * „Veranstaltung anlegen" (ADR-0116): Name, Ort, die Tage, die Apps (ADR-0125; ohne Auswahl nur das
 * Regattabüro) und was danach feststeht (Challenge-Modus, Testveranstaltung). Die Tage legt der
 * Dialog gleich mit an, damit die neue Veranstaltung ein Datum hat; alles Weitere führt die
 * Startseite der Veranstaltung Schritt für Schritt. Eine frühere Veranstaltung wiederholt man über
 * „Duplizieren“ in der Liste (ADR-0135), bearbeitet wird auf der Einstellungsseite (ADR-0131).
 */
export default function EventDialog(props: BaseEntityDialogProps<EventDto>) {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const canSeeTemplates = useUser().checkPrivilege(readTemplateGlobal)
    const formContext = useForm<EventCreateForm>({defaultValues})
    const navigate = useNavigate()

    // Erst die Veranstaltung, dann ihre Tage. Scheitert ein Tag, bleibt die Veranstaltung bestehen
    // und die Meldung nennt den Ort, an dem man die Tage nachträgt.
    const addAndOpen = async (formData: EventCreateForm) => {
        const result = await addEvent({body: createEventRequest(formData)})
        const eventId = result.data
        if (eventId === undefined) return result
        let daysFailed = false
        for (const date of eventDayDates(formData.firstDay ?? '', formData.lastDay ?? '')) {
            const day = await addEventDay({path: {eventId}, body: {date}}).catch(() => null)
            if (!day || day.error) daysFailed = true
        }
        if (daysFailed) feedback.warning(t('settings.create.daysFailed'))
        void navigate({to: '/event/$eventId', params: {eventId}})
        return result
    }

    const onOpen = useCallback(() => {
        formContext.reset(defaultValues)
    }, [formContext])

    const challengeEventWatch = formContext.watch('challengeEvent')
    const apps = formContext.watch('apps')
    const testWatch = formContext.watch('test')
    const firstDay = formContext.watch('firstDay') ?? ''
    const lastDay = formContext.watch('lastDay') ?? ''
    const challengeResultTypes = [{id: 'DISTANCE', label: t('settings.create.distance')}]
    const selectable = ACTIVATABLE_APPS.filter((id): id is SelectableApp => id !== 'raceOffice')
    const toggleApp = (id: SelectableApp, checked: boolean) =>
        formContext.setValue(
            'apps',
            checked ? [...apps.filter(a => a !== id), id] : apps.filter(a => a !== id),
            {shouldDirty: true},
        )

    return (
        <EntityDialog
            {...props}
            entity={undefined}
            formContext={formContext}
            onOpen={onOpen}
            addAction={addAndOpen}
            saveLabel={t('settings.create.submit')}>
            <Stack spacing={3}>
                <Alert severity="info" icon={false} sx={{py: 0.5}}>
                    {t('settings.create.duplicateHint')}
                </Alert>
                <FormInputText name={'name'} label={t('event.name')} required autoFocus />
                <FormInputText name={'location'} label={t('event.location')} />
                <Box>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'},
                            gap: 2,
                        }}>
                        <FormInputText
                            name={'firstDay'}
                            type={'date'}
                            label={t('settings.create.firstDay')}
                        />
                        <FormInputText
                            name={'lastDay'}
                            type={'date'}
                            label={t('settings.create.lastDay')}
                            disabled={firstDay === ''}
                            slotProps={{htmlInput: {min: firstDay || undefined}}}
                            rules={{
                                validate: value =>
                                    !value || !firstDay || value >= firstDay
                                        ? true
                                        : t('settings.create.lastBeforeFirst'),
                            }}
                        />
                    </Box>
                    <FormHelperText sx={{mx: 0}}>
                        {exceedsCreateDays(firstDay, lastDay)
                            ? t('settings.create.daysTooMany', {count: MAX_CREATE_DAYS})
                            : t('settings.create.daysHint')}
                    </FormHelperText>
                </Box>
                <FormInputText
                    name={'description'}
                    label={t('event.description')}
                    multiline
                    minRows={2}
                />
                <Box component={'fieldset'} sx={{border: 0, p: 0, m: 0, minWidth: 0}}>
                    <Typography component={'legend'} variant={'subtitle2'} sx={{p: 0, mb: 0.5}}>
                        {t('settings.create.apps')}
                    </Typography>
                    <FormHelperText sx={{mx: 0, mb: 1}}>
                        {t('settings.create.appsHint')}
                    </FormHelperText>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'},
                            columnGap: 2,
                        }}>
                        {selectable.map(id => (
                            <Option
                                key={id}
                                checked={apps.includes(id)}
                                onChange={checked => toggleApp(id, checked)}
                                label={t(`apps.ids.${id}.name`)}
                                note={t(`settings.create.appNote.${id}`)}
                            />
                        ))}
                    </Box>
                </Box>
                <Box component={'fieldset'} sx={{border: 0, p: 0, m: 0, minWidth: 0}}>
                    <Typography component={'legend'} variant={'subtitle2'} sx={{p: 0, mb: 0.5}}>
                        {t('settings.create.fixed')}
                    </Typography>
                    <Option
                        checked={!!testWatch}
                        onChange={checked =>
                            formContext.setValue('test', checked, {shouldDirty: true})
                        }
                        label={t('testEvent.createLabel')}
                        note={t('testEvent.createHint')}
                    />
                    <Option
                        checked={challengeEventWatch}
                        onChange={checked =>
                            formContext.setValue('challengeEvent', checked, {shouldDirty: true})
                        }
                        label={t('event.challengeEvent.challengeEvent')}
                        note={t('settings.create.challengeHint')}
                    />
                    {challengeEventWatch && (
                        <Box sx={{pl: 5.25, pt: 1}}>
                            <FormInputSelect
                                label={t('event.challengeResultType')}
                                required={true}
                                name="challengeResultType"
                                options={challengeResultTypes}
                                fullWidth
                            />
                        </Box>
                    )}
                </Box>
                {challengeEventWatch && (
                    <Alert severity={'info'}>
                        <Typography variant={'body2'}>
                            {t('event.challengeEvent.explanation')}
                        </Typography>
                        <Typography variant={'body2'} sx={{mt: 1}}>
                            {t('event.challengeEvent.unchangeable')}
                        </Typography>
                    </Alert>
                )}
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('settings.create.hint')}{' '}
                    {canSeeTemplates && (
                        <>
                            {t('settings.create.organizerHint')}{' '}
                            <TextLink
                                to="/organizer/templates"
                                search={{tab: 'defaults'}}
                                target="_blank"
                                rel="noopener noreferrer">
                                {t('configuration.tabs.globalSettings')}
                            </TextLink>
                        </>
                    )}
                </Typography>
            </Stack>
        </EntityDialog>
    )
}
