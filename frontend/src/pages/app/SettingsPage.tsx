import {Button, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material'
import LogoutIcon from '@mui/icons-material/Logout'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import EventNoteIcon from '@mui/icons-material/EventNote'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import AppEntryCard from '@components/qrApp/AppEntryCard.tsx'
import AppSectionHeading from '@components/qrApp/AppSectionHeading.tsx'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import LanguageWidget from '@components/appbar/LanguageWidget.tsx'
import {useAppSession} from '@contexts/app/AppSessionContext.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {resetAppInstallation} from '@pwa/registerAppSW.ts'
import HelpOutlineIcon from '@mui/icons-material/HelpOutline'
import {parseEventDay} from '@components/qrApp/eventOperations.ts'
import {ScanMode} from '@components/qrApp/appAccess.ts'
import {languageNames} from '@i18n/config.ts'

/** Das Abseits: alles, was selten ist und im Ablauf nur stören würde. */
const SettingsPage = () => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const user = useUser()
    const {confirmAction} = useConfirmation()
    const {event, scanRights, scanMode, setScanMode} = useAppSession()

    const dateRange = () => {
        const from = event?.firstEventDay ? parseEventDay(event.firstEventDay) : null
        if (!from) return t('app.event.noDays')
        const to = event?.lastEventDay ? parseEventDay(event.lastEventDay) : null
        const full = (d: Date) =>
            d.toLocaleDateString(undefined, {day: '2-digit', month: '2-digit', year: 'numeric'})
        return to && to.getTime() !== from.getTime() ? `${full(from)} – ${full(to)}` : full(from)
    }

    return (
        <AppColumn>
            <AppPageHeader
                title={t('app.settings.title')}
                onBack={() => void navigate({to: '/app'})}
                help
            />
            <Stack spacing={1}>
                <AppSectionHeading>{t('app.settings.event.title')}</AppSectionHeading>
                <Paper variant="outlined" sx={{px: 2, py: 1.5}}>
                    <Typography variant="h6" component="p" sx={{overflowWrap: 'anywhere'}}>
                        {event?.name ?? '–'}
                    </Typography>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{fontVariantNumeric: 'tabular-nums'}}>
                        {dateRange()}
                    </Typography>
                </Paper>
                <AppEntryCard
                    icon={<SwapHorizIcon />}
                    title={t('app.settings.event.switch')}
                    onClick={() => void navigate({to: '/app/veranstaltung'})}
                />
                <AppEntryCard
                    icon={<EventNoteIcon />}
                    title={t('app.assignments.title')}
                    description={t('app.assignments.entry')}
                    onClick={() => void navigate({to: '/app/einsaetze'})}
                />
            </Stack>
            {scanRights.length > 1 && (
                <Stack spacing={1}>
                    <AppSectionHeading>{t('app.settings.mode.title')}</AppSectionHeading>
                    <Paper variant="outlined" sx={{p: 2}}>
                        <Stack spacing={1.5}>
                            <ToggleButtonGroup
                                orientation="vertical"
                                exclusive
                                fullWidth
                                color="primary"
                                value={scanMode}
                                onChange={(_e, value: ScanMode | null) => {
                                    if (value !== null) setScanMode(value)
                                }}>
                                {scanRights.map(mode => (
                                    <ToggleButton
                                        key={mode}
                                        value={mode}
                                        className="cursor-pointer">
                                        {t(`app.mode.${mode}`)}
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                            <Typography variant="body2" color="text.secondary">
                                {t('app.settings.mode.hint')}
                            </Typography>
                        </Stack>
                    </Paper>
                </Stack>
            )}
            <Stack spacing={1}>
                <AppSectionHeading>{t('app.settings.language.title')}</AppSectionHeading>
                <Paper variant="outlined" sx={{pl: 2, pr: 1, py: 0.5}}>
                    <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        justifyContent="space-between">
                        <Typography sx={{textTransform: 'capitalize'}}>
                            {languageNames[user.language]}
                        </Typography>
                        <LanguageWidget />
                    </Stack>
                </Paper>
            </Stack>
            <Stack spacing={1}>
                <AppSectionHeading>{t('app.settings.account.title')}</AppSectionHeading>
                <Button
                    variant="outlined"
                    size="large"
                    fullWidth
                    startIcon={<LogoutIcon />}
                    onClick={() =>
                        // Ein versehentlicher Tipp sperrt sonst aus: Das Passwort hat am Steg
                        // oft nur die Helfer-Koordination.
                        confirmAction(() => void ('logout' in user && user.logout(true)), {
                            content: t('app.settings.logoutConfirm'),
                            okText: t('user.settings.logout'),
                        })
                    }>
                    {t('user.settings.logout')}
                </Button>
            </Stack>
            <Stack spacing={1}>
                <AppSectionHeading>{t('app.settings.trouble.title')}</AppSectionHeading>
                <AppEntryCard
                    icon={<HelpOutlineIcon />}
                    title={t('app.help.title')}
                    description={t('app.settings.trouble.help')}
                    onClick={() => void navigate({to: '/app/hilfe'})}
                />
                <Typography variant="body2" color="text.secondary">
                    {t('app.settings.trouble.hint')}
                </Typography>
                <Button
                    variant="text"
                    fullWidth
                    onClick={() =>
                        confirmAction(() => void resetAppInstallation(), {
                            content: t('app.reset.confirm'),
                            okText: t('app.reset.button'),
                        })
                    }>
                    {t('app.reset.button')}
                </Button>
            </Stack>
        </AppColumn>
    )
}

export default SettingsPage
