import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {Alert, Box, Button, Paper, Stack, TextField, Typography} from '@mui/material'
import InstallMobileIcon from '@mui/icons-material/InstallMobile'
import {userLogin} from '@api/sdk.gen.ts'
import {LoginRequest} from '@api/types.gen.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'
import {useFeedback} from '@utils/hooks.ts'
import {useInstallHint} from '@pwa/useInstallHint.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import Config from '../../Config.ts'

const AppLoginPage = () => {
    const user = useUser()
    const {login} = user
    const {t} = useTranslation()
    const [submitting, setSubmitting] = useState(false)
    const formContext = useForm<LoginRequest>()
    const feedback = useFeedback()

    const handleSubmit = async (formData: LoginRequest) => {
        const captured: {response?: Response} = {}
        const {data, error} = await runRequest(setSubmitting, async () => {
            const result = await userLogin({body: formData})
            captured.response = result.response
            return result
        })

        const response = captured.response
        if (data !== undefined && response?.ok) {
            login(data, response.headers, true)
        } else if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 429) {
                feedback.error(t('user.login.error.tooManyRequests'))
            } else if (error.status.value === 500) {
                feedback.error(t('common.error.unexpected'))
            } else {
                feedback.error(t('user.login.error.credentials'))
            }
        }
    }

    const installHint = useInstallHint()
    // Das Logo des Ausrichters, sonst das der Anwendung – wie im Kopf der Verwaltung.
    const {logoUrl} = useThemeConfig()
    const logo = logoUrl ?? Config.r2rLogoUrl

    return (
        <Stack
            spacing={3}
            sx={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                width: 1,
                maxWidth: 400,
                mx: 'auto',
                py: 3,
            }}>
            {logo && (
                <Box
                    component="img"
                    src={logo}
                    alt=""
                    sx={{height: 48, width: 'auto', maxWidth: '70%', objectFit: 'contain'}}
                />
            )}
            <Paper variant="outlined" sx={{p: {xs: 2, sm: 3}, width: 1}}>
                <AppPageHeader title={t('user.login.login')} subtitle={t('app.login.lead')} help />
                <FormContainer formContext={formContext} onSuccess={handleSubmit}>
                    <Stack spacing={2}>
                        <TextField
                            label={t('user.email.email')}
                            type="email"
                            required
                            fullWidth
                            {...formContext.register('email', {required: true})}
                        />
                        <TextField
                            label={t('user.password.password')}
                            type="password"
                            required
                            fullWidth
                            {...formContext.register('password', {required: true})}
                        />
                        <Button
                            type="submit"
                            variant="contained"
                            fullWidth
                            size="large"
                            disabled={submitting}>
                            {t('user.login.submit')}
                        </Button>
                    </Stack>
                </FormContainer>
            </Paper>
            {/* Installationshinweis: nur solange die App nicht installiert und der Hinweis
                nicht weggeklickt ist - useInstallHint entscheidet, welche Variante passt */}
            {(installHint.showInstallButton || installHint.showIosHint) && (
                <Alert
                    severity="info"
                    icon={<InstallMobileIcon fontSize="small" />}
                    onClose={installHint.dismiss}
                    sx={{width: 1, alignItems: 'center'}}>
                    {installHint.showInstallButton ? (
                        <Stack spacing={1} alignItems="flex-start">
                            <Typography variant="body2">{t('app.install.message')}</Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                onClick={installHint.promptInstall}>
                                {t('app.install.button')}
                            </Button>
                        </Stack>
                    ) : (
                        <Typography variant="body2">{t('app.install.iosHint')}</Typography>
                    )}
                </Alert>
            )}
        </Stack>
    )
}

export default AppLoginPage
