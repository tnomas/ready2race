import {Box, Button, Paper, Stack, Typography} from '@mui/material'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {useNavigate, useRouter} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import AppSectionHeading from '@components/qrApp/AppSectionHeading.tsx'
import {ErrorState, LoadingState} from '@components/ui'
import {useAppSession} from '@contexts/app/AppSessionContext.tsx'
import {useHelp} from '../../learn/help/useHelp.ts'
import {Bullets, Rich, Steps} from '../../learn/help/HelpParts.tsx'

/** Was am Steg tatsächlich schiefgeht, in der Reihenfolge, in der es passiert. */
const TROUBLE = ['camera', 'unknown', 'otherEvent', 'offline', 'wrongTask', 'unsure'] as const

/**
 * Die Hilfe in der Helfer-App: dieselben Texte wie im Hilfe-Center der Verwaltung (Rolle „Helferin oder
 * Helfer“, Anleitungen „Helfer-App“ und „Zeitnahme-Posten“), auf eine Handybreite gebracht, dazu die
 * Störfälle der App in je zwei Sätzen. Ohne Anmeldung erreichbar: Wer nicht hineinkommt, braucht sie
 * am dringendsten.
 */
const AppHelpPage = () => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const router = useRouter()
    const {worlds} = useAppSession()
    const help = useHelp()

    // Zurück an die Stelle, von der man kam; direkt geöffnet (Lesezeichen, QR-Code) zum Einstieg.
    const back = () =>
        window.history.length > 1 ? router.history.back() : void navigate({to: '/app'})

    return (
        <AppColumn>
            <AppPageHeader
                title={t('app.help.title')}
                subtitle={t('app.help.subtitle')}
                onBack={back}
            />
            {help.status === 'loading' && <LoadingState />}
            {help.status === 'error' && (
                <ErrorState message={t('app.help.error')} onRetry={help.retry} />
            )}
            {help.status === 'ready' && (
                <>
                    <Stack spacing={1}>
                        <AppSectionHeading>{t('app.help.sections.task')}</AppSectionHeading>
                        <Paper variant="outlined" sx={{p: 2}}>
                            <Typography sx={{lineHeight: 1.55}}>
                                <Rich text={help.content.roles.helper.lead} />
                            </Typography>
                        </Paper>
                    </Stack>

                    <Stack spacing={1}>
                        <AppSectionHeading>{t('app.help.sections.scan')}</AppSectionHeading>
                        <Paper variant="outlined" sx={{px: 2, py: 1}}>
                            <Steps steps={help.content.guides['helper-app'].steps} />
                        </Paper>
                        <Box sx={{px: 0.5}}>
                            <Bullets items={help.content.roles.helper.pitfalls} />
                        </Box>
                    </Stack>

                    {worlds.includes('TIMING') && (
                        <Stack spacing={1}>
                            <AppSectionHeading>{t('app.help.sections.timing')}</AppSectionHeading>
                            <Paper variant="outlined" sx={{px: 2, py: 1}}>
                                <Steps steps={help.content.guides['timing-post'].steps} />
                            </Paper>
                        </Stack>
                    )}

                    <Stack spacing={1}>
                        <AppSectionHeading>{t('app.help.sections.trouble')}</AppSectionHeading>
                        {TROUBLE.map(id => (
                            <Paper key={id} variant="outlined" sx={{px: 2, py: 1.5}}>
                                <Typography
                                    variant="subtitle1"
                                    component="h3"
                                    sx={{fontWeight: 600}}>
                                    {t(`app.help.trouble.${id}.title`)}
                                </Typography>
                                <Typography color="text.secondary" sx={{lineHeight: 1.55}}>
                                    {t(`app.help.trouble.${id}.text`)}
                                </Typography>
                            </Paper>
                        ))}
                    </Stack>

                    <Button
                        component="a"
                        href="/help/role-helper"
                        target="_blank"
                        rel="noopener"
                        variant="outlined"
                        size="large"
                        fullWidth
                        endIcon={<OpenInNewIcon />}>
                        {t('app.help.allTopics')}
                    </Button>
                </>
            )}
        </AppColumn>
    )
}

export default AppHelpPage
