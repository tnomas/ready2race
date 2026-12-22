import {useUser} from '@contexts/user/UserContext.ts'
import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {useFeedback} from '@utils/hooks.ts'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {Alert, Box, Stack, Typography} from '@mui/material'
import SimpleFormLayout from '@components/SimpleFormLayout.tsx'
import AccountHint from '@components/user/AccountHint.tsx'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputPassword from '@components/form/input/FormInputPassword.tsx'
import {TextLink} from '@components/ui'
import {userLogin} from '@api/sdk.gen.ts'
import {LoginRequest} from '@api/types.gen.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {clearSessionExpired, wasSessionExpired} from '@contexts/user/sessionExpiry.ts'

type Form = LoginRequest

const LoginPage = () => {
    const {login} = useUser()
    const {t} = useTranslation()
    const feedback = useFeedback()

    const [submitting, setSubmitting] = useState(false)
    // Die Absage bleibt im Formular stehen, bis der nächste Versuch läuft: eine Einblendung, die
    // nach Sekunden verschwindet, liest niemand, der gerade sein Passwort sucht.
    const [failure, setFailure] = useState<string | null>(null)

    // Abgelaufene Sitzung (Befund N-20): einmal beim Öffnen gelesen, damit der Satz stehen bleibt,
    // während jemand tippt. Quittiert wird er mit der geglückten Anmeldung.
    const [sessionExpired] = useState(() => wasSessionExpired())

    const formContext = useForm<Form>()

    const handleSubmit = async (formData: Form) => {
        const captured: {response?: Response} = {}
        setFailure(null)
        const {data, error} = await runRequest(setSubmitting, async () => {
            const result = await userLogin({body: formData})
            captured.response = result.response
            return result
        })

        const response = captured.response
        if (data !== undefined && response?.ok) {
            clearSessionExpired()
            login(data, response.headers)
        } else if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 429) {
                setFailure(t('user.login.error.tooManyRequests'))
            } else if (error.status.value === 500) {
                feedback.error(t('common.error.unexpected'))
            } else {
                setFailure(t('user.login.error.credentials'))
            }
        }
    }

    return (
        <SimpleFormLayout
            maxWidth={440}
            below={
                <Stack spacing={1}>
                    <AccountHint message={t('user.login.signUp.message')}>
                        <TextLink to="/registration" variant={'body2'}>
                            {t('user.login.signUp.link')}
                        </TextLink>
                    </AccountHint>
                    <AccountHint message={t('user.login.spectator.message')}>
                        <TextLink to="/results" variant={'body2'}>
                            {t('landing.liveEventsLink')}
                        </TextLink>
                    </AccountHint>
                </Stack>
            }>
            <Box sx={{mb: 3}}>
                <Typography variant="h1" textAlign="center">
                    {t('user.login.login')}
                </Typography>
            </Box>
            <FormContainer formContext={formContext} onSuccess={handleSubmit}>
                <Stack spacing={3}>
                    {sessionExpired && !failure && (
                        <Alert severity="info" role="status">
                            {t('user.login.sessionExpired')}
                        </Alert>
                    )}
                    {failure && (
                        <Alert severity="error" role="alert">
                            {failure}
                        </Alert>
                    )}
                    <FormInputText name="email" label={t('user.email.email')} required />
                    <Box sx={{display: 'flex', flexDirection: 'column'}}>
                        <FormInputPassword
                            name="password"
                            label={t('user.password.password')}
                            required
                        />
                        <Box sx={{display: 'flex', justifyContent: 'end', mt: 1.5}}>
                            <TextLink to="/resetPassword" variant={'body2'}>
                                {t('user.login.forgotPassword')}
                            </TextLink>
                        </Box>
                    </Box>
                    <SubmitButton submitting={submitting}>{t('user.login.submit')}</SubmitButton>
                </Stack>
            </FormContainer>
        </SimpleFormLayout>
    )
}

export default LoginPage
