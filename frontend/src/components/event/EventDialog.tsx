import {BaseEntityDialogProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import EntityDialog from '@components/EntityDialog.tsx'
import {Alert, Box, Stack, Typography} from '@mui/material'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import {CheckboxButtonGroup, useForm} from 'react-hook-form-mui'
import {useUser} from '@contexts/user/UserContext'
import {readTemplateGlobal} from '@authorization/privileges'
import {TextLink} from '@components/ui'
import {ToggleButtonGroup, ToggleButton} from '@mui/material'
import {useCallback, useState} from 'react'
import {EventDto} from '@api/types.gen.ts'
import {eventDraft, createEventRequest, EventCreateForm} from './eventCreateRequest.ts'
import {addEvent} from '@api/sdk.gen.ts'
import {FormInputCheckbox} from '@components/form/input/FormInputCheckbox.tsx'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'
import {useNavigate} from '@tanstack/react-router'
import {ACTIVATABLE_APPS} from '../../pages/event/eventApps.ts'
import {settingsSectionLink} from '../../pages/event/eventSettingsPageLogic.ts'

const defaultValues: EventCreateForm = {
    name: '',
    description: '',
    location: '',
    challengeEvent: false,
    challengeResultType: 'DISTANCE',
    // ADR-0125: Apps werden je Veranstaltung gewählt; vorgewählt ist nichts außer dem Regattabüro.
    apps: [],
}

const addAction = (formData: EventCreateForm) => addEvent({body: createEventRequest(formData)})

/**
 * „Veranstaltung anlegen" (ADR-0116): nur das Nötigste — Name, Beschreibung, Ort, die Apps
 * (ADR-0125; ohne Auswahl nur das Regattabüro) und der Challenge-Modus, der sich danach nicht mehr
 * ändern lässt. Alles Weitere stellt man danach auf der Einstellungsseite der Veranstaltung ein.
 * Bearbeitet wird eine bestehende Veranstaltung nie mehr in diesem Dialog.
 */
const EventDialog = (props: BaseEntityDialogProps<EventDto>) => {
    const {t} = useTranslation()
    const [annual, setAnnual] = useState(false)
    const canSeeTemplates = useUser().checkPrivilege(readTemplateGlobal)
    const formContext = useForm<EventCreateForm>()
    const navigate = useNavigate()

    // Nach dem Anlegen direkt dorthin, wo der Hinweis unten hinschickt: Einstellungen ›
    // Stammdaten der neuen Veranstaltung (R-1). Vorher blieb man in der Liste.
    const addAndOpen = async (formData: EventCreateForm) => {
        const result = await addAction(formData)
        if (result.data !== undefined) {
            void navigate(settingsSectionLink(result.data, 'basics'))
        }
        return result
    }

    const onOpen = useCallback(() => {
        setAnnual(!!props.entity)
        formContext.reset(props.entity ? eventDraft(props.entity) : defaultValues)
    }, [formContext, props.entity])

    const challengeEventWatch = formContext.watch('challengeEvent')
    const challengeResultTypes = [{id: 'DISTANCE', label: t('settings.create.distance')}]
    const appOptions = ACTIVATABLE_APPS.filter(id => id !== 'raceOffice').map(id => ({
        id,
        label: t(`apps.ids.${id}.name`),
    }))

    return (
        <EntityDialog
            {...props}
            entity={undefined}
            formContext={formContext}
            onOpen={onOpen}
            addAction={addAndOpen}>
            <Stack spacing={4}>
                {props.entity && (
                    <Alert severity="info">{t('reuseEvent.hint', {name: props.entity.name})}</Alert>
                )}
                <Stack spacing={1}>
                    <ToggleButtonGroup
                        size="small"
                        fullWidth
                        exclusive
                        color="primary"
                        value={annual ? 'annual' : 'initial'}
                        onChange={(_, value) => {
                            if (value) setAnnual(value === 'annual')
                        }}>
                        <ToggleButton value="initial">{t('settings.create.initial')}</ToggleButton>
                        <ToggleButton value="annual">{t('settings.create.annual')}</ToggleButton>
                    </ToggleButtonGroup>
                    <Typography variant="body2" color="text.secondary">
                        {t(annual ? 'settings.create.annualHint' : 'settings.create.initialHint')}{' '}
                        {canSeeTemplates && (
                            <TextLink
                                to="/organizer/templates"
                                search={{tab: annual ? 'competition-templates' : 'defaults'}}
                                target="_blank"
                                rel="noopener noreferrer">
                                {t(
                                    annual
                                        ? 'configuration.tabs.competitionTemplates'
                                        : 'configuration.tabs.globalSettings',
                                )}
                            </TextLink>
                        )}
                    </Typography>
                </Stack>
                <FormInputText name={'name'} label={t('event.name')} required />
                <FormInputText name={'description'} label={t('event.description')} />
                <FormInputText name={'location'} label={t('event.location')} />
                <CheckboxButtonGroup
                    name={'apps'}
                    label={t('settings.create.apps')}
                    helperText={t('settings.create.appsHint')}
                    options={appOptions}
                    row
                />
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

export default EventDialog
