import {useEffect, useState} from 'react'
import {Button, DialogActions, DialogContent, DialogTitle, Stack, Typography} from '@mui/material'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {useTranslation} from 'react-i18next'
import {sendMaterialProviderClaim} from '@api/sdk.gen.ts'
import {EventMaterialProviderDto} from '@api/types.gen.ts'
import BaseDialog from '@components/BaseDialog.tsx'
import FormInputEmail from '@components/form/input/FormInputEmail.tsx'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {materialErrorKey} from '@components/material/materialErrors.ts'
import {providerClaimCallbackUrl} from '@components/material/providerClaimLogic.ts'
import {i18nLanguage, languageMapping} from '@utils/helpers.ts'
import {useFeedback} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'

const basepath = document.getElementById('ready2race-root')?.dataset.basepath

type Props = {
    eventId: string
    /** Der Anbieter, dessen Link (erneut) hinausgeht; `null`: geschlossen. */
    provider: EventMaterialProviderDto | null
    onClose: () => void
    onSent: () => void
}

/** Übernahme-Link (erneut) senden, wahlweise an eine berichtigte Adresse; ein früherer Link erlischt. */
const MaterialProviderClaimDialog = ({eventId, provider, onClose, onSent}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [submitting, setSubmitting] = useState(false)
    const formContext = useForm<{contactEmail: string}>({defaultValues: {contactEmail: ''}})

    useEffect(() => {
        if (provider) formContext.reset({contactEmail: provider.claimEmail ?? ''})
    }, [provider])

    const send = async (contactEmail: string) => {
        if (!provider) return
        const {error} = await runRequest(setSubmitting, () =>
            sendMaterialProviderClaim({
                path: {eventId, providerId: provider.materialProvider},
                body: {
                    contactEmail: contactEmail.trim(),
                    callbackUrl: providerClaimCallbackUrl(window.location.origin, basepath),
                    language: languageMapping[i18nLanguage()],
                },
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            const key = materialErrorKey(error)
            feedback.error(
                error.status.value === 429
                    ? t('material.parties.claim.tooMany')
                    : t(key ?? 'common.error.unexpected'),
            )
        } else {
            feedback.success(t('material.parties.claim.sentDone', {email: contactEmail.trim()}))
            onSent()
            onClose()
        }
    }

    return (
        <BaseDialog
            open={provider !== null}
            onClose={onClose}
            maxWidth={'sm'}
            mobileFullScreen={false}>
            <DialogTitle>
                {t('material.parties.claim.sendTitle', {name: provider?.name ?? ''})}
            </DialogTitle>
            <FormContainer
                formContext={formContext}
                onSuccess={data => void send(data.contactEmail)}>
                <DialogContent dividers>
                    <Stack spacing={3}>
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('material.parties.claim.sendHint')}
                        </Typography>
                        <FormInputEmail
                            name={'contactEmail'}
                            label={t('material.provider.contactEmail')}
                            required
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} sx={{cursor: 'pointer'}}>
                        {t('common.cancel')}
                    </Button>
                    <SubmitButton submitting={submitting}>
                        {t('material.parties.claim.send')}
                    </SubmitButton>
                </DialogActions>
            </FormContainer>
        </BaseDialog>
    )
}

export default MaterialProviderClaimDialog
