import {useCallback} from 'react'
import {Alert, Stack, Typography} from '@mui/material'
import {useForm} from 'react-hook-form-mui'
import {useTranslation} from 'react-i18next'
import {addMaterialProviderByOrganizer} from '@api/sdk.gen.ts'
import EntityDialog from '@components/EntityDialog.tsx'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputEmail from '@components/form/input/FormInputEmail.tsx'
import {providerClaimCallbackUrl} from '@components/material/providerClaimLogic.ts'
import {materialErrorKey} from '@components/material/materialErrors.ts'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {i18nLanguage, languageMapping} from '@utils/helpers.ts'
import {useFeedback} from '@utils/hooks.ts'
import {BaseEntityDialogProps} from '@utils/types.ts'

const basepath = document.getElementById('ready2race-root')?.dataset.basepath

type NewProviderForm = {
    name: string
    contactName: string
    contactEmail: string
    contactPhone: string
}

type Props = BaseEntityDialogProps<undefined> & {
    eventId: string
    /** Aus einer Testveranstaltung geht keine Mail hinaus. */
    testEvent: boolean
}

/**
 * „Neuen Anbieter anlegen“ (ADR-0142): Der Ausrichter legt einen Anbieter an, den die Plattform noch
 * nicht kennt, und vertritt ihn, bis der Kontakt ihn über den Link übernommen hat. Ein Name, den es
 * schon gibt, steht in der Auswahl zum Einladen – das sagt die Antwort (409).
 */
const NewMaterialProviderDialog = ({eventId, testEvent, ...props}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const formContext = useForm<NewProviderForm>()

    const onOpen = useCallback(() => {
        formContext.reset({name: '', contactName: '', contactEmail: '', contactPhone: ''})
    }, [])

    return (
        <EntityDialog
            {...props}
            formContext={formContext}
            onOpen={onOpen}
            title={t('material.parties.create.title')}
            saveLabel={t('material.parties.create.submit')}
            addAction={form =>
                addMaterialProviderByOrganizer({
                    path: {eventId},
                    body: {
                        name: form.name.trim(),
                        contactName: takeIfNotEmpty(form.contactName),
                        contactEmail: form.contactEmail.trim(),
                        contactPhone: takeIfNotEmpty(form.contactPhone),
                        callbackUrl: providerClaimCallbackUrl(window.location.origin, basepath),
                        language: languageMapping[i18nLanguage()],
                    },
                })
            }
            onAddError={error => {
                const key = materialErrorKey(error)
                if (key) feedback.error(t(key))
                return key !== null
            }}>
            <Stack spacing={4}>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('material.parties.create.effect')}
                </Typography>
                <FormInputText name="name" label={t('material.provider.name')} required />
                <FormInputText name="contactName" label={t('material.provider.contactName')} />
                <FormInputEmail
                    name="contactEmail"
                    label={t('material.provider.contactEmail')}
                    required
                />
                <FormInputText name="contactPhone" label={t('material.provider.contactPhone')} />
                {testEvent && (
                    <Alert severity={'info'}>{t('material.parties.claim.testEvent')}</Alert>
                )}
            </Stack>
        </EntityDialog>
    )
}

export default NewMaterialProviderDialog
