import {BaseEntityDialogProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import EntityDialog from '@components/EntityDialog.tsx'
import {Alert, Box, Stack, Typography} from '@mui/material'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import {useForm} from 'react-hook-form-mui'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {useCallback} from 'react'
import {CreateEventRequest, EventDto, MatchResultType} from '@api/types.gen.ts'
import {addEvent} from '@api/sdk.gen.ts'
import {FormInputCheckbox} from '@components/form/input/FormInputCheckbox.tsx'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'

type EventForm = {
    name: string
    description: string
    location: string
    challengeEvent: boolean
    challengeResultType: MatchResultType
}

const defaultValues: EventForm = {
    name: '',
    description: '',
    location: '',
    challengeEvent: false,
    challengeResultType: 'DISTANCE',
}

const addAction = (formData: EventForm) => addEvent({body: mapFormToCreateRequest(formData)})

/**
 * „Veranstaltung anlegen" (ADR-0116): nur das Nötigste — Name, Beschreibung, Ort und der
 * Challenge-Modus, der sich danach nicht mehr ändern lässt. Alles Weitere stellt man danach an
 * seinem Ort ein: „Veranstaltung einrichten" (Stammdaten, Veröffentlichung) oder das Zahnrad der
 * App. Bearbeitet wird eine bestehende Veranstaltung nie mehr in diesem Dialog.
 */
const EventDialog = (props: BaseEntityDialogProps<EventDto>) => {
    const {t} = useTranslation()
    const formContext = useForm<EventForm>()

    const onOpen = useCallback(() => {
        formContext.reset(defaultValues)
    }, [formContext])

    const challengeEventWatch = formContext.watch('challengeEvent')
    const challengeResultTypes = [{id: 'DISTANCE', label: t('settings.create.distance')}]

    return (
        <EntityDialog
            {...props}
            entity={undefined}
            formContext={formContext}
            onOpen={onOpen}
            addAction={addAction}>
            <Stack spacing={4}>
                <FormInputText name={'name'} label={t('event.name')} required />
                <FormInputText name={'description'} label={t('event.description')} />
                <FormInputText name={'location'} label={t('event.location')} />
                <Box sx={{display: 'flex', justifyContent: 'space-between', gap: 4}}>
                    <FormInputCheckbox
                        name={`challengeEvent`}
                        label={t('event.challengeEvent.challengeEvent')}
                    />
                    {challengeEventWatch && (
                        <Box sx={{flex: 1}}>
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
                    {t('settings.create.hint')}
                </Typography>
            </Stack>
        </EntityDialog>
    )
}

function mapFormToCreateRequest(formData: EventForm): CreateEventRequest {
    return {
        name: formData.name,
        description: takeIfNotEmpty(formData.description),
        location: takeIfNotEmpty(formData.location),
        // Unveröffentlicht anlegen; veröffentlicht wird in „Veranstaltung einrichten".
        published: false,
        challengeEvent: formData.challengeEvent,
        challengeResultType: formData.challengeEvent ? formData.challengeResultType : undefined,
        allowSelfSubmission: false,
        submissionNeedsVerification: false,
        allowParticipantSelfRegistration: false,
        // Übrige Felder: Vorgaben des Servers; geändert wird am Ort der Einstellung.
    }
}

export default EventDialog
