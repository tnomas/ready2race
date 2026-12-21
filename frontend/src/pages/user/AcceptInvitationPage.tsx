import SimpleFormLayout from '@components/SimpleFormLayout.tsx'
import {useTranslation} from 'react-i18next'
import {useState} from 'react'
import {NewPassword, PasswordFormPart} from '@components/form/NewPassword.tsx'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {Box, Stack, Typography} from '@mui/material'
import {ButtonLink} from '@components/ui'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {acceptUserInvitation, confirmUserInvitation} from '@api/sdk.gen.ts'
import {invitationTokenRoute} from '@routes'
import RequestStatusResponse from '@components/user/RequestStatusResponse.tsx'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useFeedback} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useLocation} from '@tanstack/react-router'
import {invitationOutcome, InvitationOutcome} from './acceptInvitationLogic.ts'

type Form = PasswordFormPart

const defaultValues: Form = {
    password: '',
    confirmPassword: '',
}

/**
 * Einladung annehmen. Hat die Adresse schon ein Konto (Einladung ins Team, ADR-0115/0124), legt die
 * Annahme kein Konto an (409): Wer angemeldet ist, bestätigt die Einladung mit diesem Konto; wer es
 * nicht ist, meldet sich an und kommt hierher zurück.
 */
const AcceptInvitationPage = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const location = useLocation()

    const {invitationToken} = invitationTokenRoute.useParams()

    const formContext = useForm<Form>({values: defaultValues})

    const [submitting, setSubmitting] = useState(false)
    const [requestResult, setRequestResult] = useState<InvitationOutcome | null>(null)

    const handleSubmit = async (formData: Form) => {
        const result = await runRequest(setSubmitting, () =>
            acceptUserInvitation({
                body: {
                    token: invitationToken,
                    password: formData.password,
                },
            }),
        )

        if (isRequestNetworkError(result.error)) {
            // Formular bleibt stehen, damit der Versuch wiederholt werden kann
            feedback.error(t('common.error.network'))
        } else {
            setRequestResult(invitationOutcome('accept', result.error?.status.value))
        }
    }

    const handleConfirm = async () => {
        const result = await runRequest(setSubmitting, () =>
            confirmUserInvitation({body: {token: invitationToken}}),
        )
        if (isRequestNetworkError(result.error)) {
            feedback.error(t('common.error.network'))
        } else {
            setRequestResult(invitationOutcome('confirm', result.error?.status.value))
        }
    }

    // Im Formular ist „Einladung annehmen“ die eine gefüllte Aktion; der Weg über ein
    // vorhandenes Konto steht umrandet daneben.
    const loginAndReturn = (variant: 'contained' | 'outlined') => (
        <ButtonLink to="/login" search={{redirect: location.href}} variant={variant}>
            {t('user.invitation.existingAccount.login')}
        </ButtonLink>
    )

    return (
        <SimpleFormLayout maxWidth={480}>
            {requestResult === null && user.loggedIn ? (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3}}>
                    <Typography variant="h1" textAlign="center">
                        {t('user.invitation.accept')}
                    </Typography>
                    <Typography textAlign="center">
                        {t('user.invitation.existingAccount.confirmHint')}
                    </Typography>
                    <SubmitButton submitting={submitting} onClick={() => void handleConfirm()}>
                        {t('user.invitation.existingAccount.confirm')}
                    </SubmitButton>
                </Box>
            ) : requestResult === null ? (
                <>
                    <Box sx={{mb: 3}}>
                        <Typography variant="h1" textAlign="center" sx={{mb: 2}}>
                            {t('user.invitation.accept')}
                        </Typography>
                        <Typography>{t('user.invitation.hint')}</Typography>
                    </Box>
                    <FormContainer formContext={formContext} onSuccess={handleSubmit}>
                        <Stack spacing={3}>
                            <NewPassword formContext={formContext} />
                            <SubmitButton submitting={submitting}>
                                {t('user.invitation.submitPassword')}
                            </SubmitButton>
                        </Stack>
                    </FormContainer>
                    <Typography variant="body2" color="text.secondary" sx={{mt: 3}}>
                        {t('user.invitation.existingAccount.alreadyHint')}
                    </Typography>
                    <Box sx={{mt: 1}}>{loginAndReturn('outlined')}</Box>
                </>
            ) : requestResult === 'Success' ? (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                    <Typography textAlign="center" sx={{mb: 3}}>
                        {t('user.invitation.userCreated.text')}
                    </Typography>
                    <ButtonLink to="/login" variant="contained">
                        {t('user.invitation.userCreated.toLogin')}
                    </ButtonLink>
                </Box>
            ) : requestResult === 'Confirmed' ? (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                    <Typography textAlign="center" sx={{mb: 3}}>
                        {t('user.invitation.existingAccount.confirmed')}
                    </Typography>
                    <ButtonLink to="/" variant="contained">
                        {t('user.invitation.existingAccount.toStart')}
                    </ButtonLink>
                </Box>
            ) : requestResult === 'ExistingAccount' ? (
                <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3}}>
                    <Typography textAlign="center">
                        {t('user.invitation.existingAccount.text')}
                    </Typography>
                    {loginAndReturn('contained')}
                </Box>
            ) : (
                <RequestStatusResponse
                    success={false}
                    header={t('user.invitation.error.header')}
                    showLoginNavigation>
                    <Typography textAlign="center">
                        {requestResult === 'NotFound'
                            ? t('user.invitation.error.message.notFound')
                            : t('user.invitation.error.message.unexpected')}
                    </Typography>
                </RequestStatusResponse>
            )}
        </SimpleFormLayout>
    )
}

export default AcceptInvitationPage
