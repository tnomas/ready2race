import {shortScreen} from '../../theme/compactViewport'
import {accountKind} from '@components/dashboard/accountStartLogic.ts'
import {AppBar, Box, Chip, Toolbar, Typography, useTheme} from '@mui/material'
import type {SxProps, Theme} from '@mui/material/styles'
import {Login} from '@mui/icons-material'
import {Link, useMatchRoute} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'
import {ButtonLink} from '@components/ui/links.tsx'
import LanguageWidget from './LanguageWidget.tsx'
import Config from '../../Config.ts'
import {primaryTextColor} from '../../theme/themeColors.ts'

type Props = {
    /** Breite der Inhaltsspalte darunter: Logo und „Anmelden" stehen bündig über ihr. */
    maxWidth: number
    /**
     * Seitenrand der Inhaltsspalte darunter (Theme-Abstand). Standard ist der Rand des Rahmens
     * (`RootLayout`); die Ergebnisseiten haben durchgehend 2.
     */
    gutter?: number | {xs: number; sm: number; lg: number}
    /**
     * `always`: Die Sprachwahl steht auch dann im Kopf, wenn eine Einbettung die Sprache vorgibt
     * (so war es unter `/results`). Sonst blendet die Vorgabe sie aus (wie im Rahmen).
     */
    languageChoice?: 'always' | 'unlessEmbedded'
}

const navLinkSx = {
    color: 'text.secondary',
    fontWeight: 500,
    whiteSpace: 'nowrap',
    '&[data-status="active"]': {
        color: (theme: Theme) => primaryTextColor(theme),
        fontWeight: 600,
    },
} as const

/** Unter `md`: zwei gleich breite Reiter in einer eigenen Zeile, der aktive mit Strich. */
const navRowLinkSx = {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: 0,
    textAlign: 'center',
    '&[data-status="active"]': {boxShadow: 'inset 0 -2px 0 currentColor'},
} as const

/** Die zwei Wege der öffentlichen Seiten. Der aktive trägt `aria-current="page"` (Router). */
const PublicNavLinks = ({row = false}: {row?: boolean}) => {
    const {t} = useTranslation()
    const linkSx: SxProps<Theme> = row ? [navLinkSx, navRowLinkSx] : navLinkSx
    return (
        <>
            <ButtonLink
                to={'/'}
                variant={'text'}
                color={'inherit'}
                activeOptions={{exact: true, includeSearch: false}}
                sx={linkSx}>
                {t('navigation.titles.events')}
            </ButtonLink>
            <ButtonLink
                to={'/results'}
                variant={'text'}
                color={'inherit'}
                activeOptions={{includeSearch: false}}
                sx={linkSx}>
                {t('landing.liveEventsLink')}
            </ButtonLink>
            <ButtonLink
                to={'/help'}
                variant={'text'}
                color={'inherit'}
                activeOptions={{includeSearch: false}}
                sx={linkSx}>
                {t('help.title')}
            </ButtonLink>
        </>
    )
}

/**
 * Der eine Kopf der öffentlichen Seiten: Startseite, Anmeldung, Registrierung und Konto-Seiten
 * (im `RootLayout`, solange niemand angemeldet ist) und alles unter `/results` (`ResultsLayout`).
 * Links das Logo als Weg zur Startseite, daneben die zwei Wege „Veranstaltungen" und
 * „Ergebnisse & Live", rechts Sprachwahl und „Anmelden". Unter `md` stehen die zwei Wege als
 * zweite Zeile, damit Logo, Sprache und Anmelden auf 375 px nebeneinander passen.
 *
 * Wer angemeldet ist (nur unter `/results` möglich), bekommt statt „Anmelden" den Weg zurück in
 * die Verwaltung; die zwei Wege entfallen, weil `/` ihn ohnehin in seine Veranstaltung führt.
 */
const PublicAppBar = ({
    maxWidth,
    gutter = {xs: 2, sm: 3, lg: 4},
    languageChoice = 'unlessEmbedded',
}: Props) => {
    const {t} = useTranslation()
    const theme = useTheme()
    const user = useUser()
    const matchRoute = useMatchRoute()
    const {logoUrl: customLogo} = useThemeConfig()

    const onLogin = Boolean(matchRoute({to: '/login'}))
    const languageSet = Boolean(document.getElementById('ready2race-root')?.dataset.lng)
    const showLanguage = languageChoice === 'always' || !languageSet
    const showNav = !user.loggedIn
    // Ein Konto ohne Verwaltungsaufgabe hat keine „Verwaltung“: sein Weg zurück ist die Übersicht.
    const personal =
        user.loggedIn &&
        accountKind({
            readsEvents: user.getPrivilegeScope('READ', 'EVENT') !== undefined,
            hasClub: user.clubId !== undefined,
            hasMaterialProvider: user.materialProviderId !== undefined,
        }) === 'personal'
    const showModeChip = Config.mode === 'development' || Config.mode === 'test'

    return (
        <AppBar
            position="static"
            sx={{
                pt: 'env(safe-area-inset-top)',
                pl: 'env(safe-area-inset-left)',
                pr: 'env(safe-area-inset-right)',
            }}>
            <Box sx={{px: gutter}}>
                <Toolbar
                    disableGutters
                    sx={{
                        width: '100%',
                        maxWidth,
                        mx: 'auto',
                        gap: {xs: 0.5, sm: 1},
                        minHeight: {xs: 52, sm: 60},
                        [shortScreen]: {minHeight: 52},
                        '& .MuiIconButton-root': {minWidth: 44, minHeight: 44},
                    }}>
                    <Link
                        to={'/'}
                        aria-label={t('results.select.home')}
                        style={{display: 'flex', minWidth: 0, borderRadius: 4}}>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: {sm: 1, lg: 1.5},
                                minWidth: 0,
                                mr: {md: 1},
                                py: 0.5,
                            }}>
                            <Box
                                component={'img'}
                                src={Config.r2rLogoUrl}
                                alt={''}
                                sx={{
                                    filter:
                                        theme.palette.mode === 'dark'
                                            ? 'brightness(0) invert(1)'
                                            : undefined,
                                    height: {xs: 24, sm: 32},
                                    width: 'auto',
                                    maxWidth: {xs: '34vw', md: 150},
                                    objectFit: 'contain',
                                    // Auf dem Telefon steht nur das Logo des Ausrichters, wenn es eines gibt.
                                    display: {xs: customLogo ? 'none' : 'block', sm: 'block'},
                                }}
                            />
                            {customLogo && (
                                <>
                                    <Typography
                                        variant={'subtitle2'}
                                        color={'text.secondary'}
                                        sx={{display: {xs: 'none', lg: 'block'}}}>
                                        {t('common.for')}
                                    </Typography>
                                    <Box
                                        component={'img'}
                                        src={customLogo}
                                        alt={''}
                                        sx={{
                                            height: {xs: 24, sm: 32},
                                            width: 'auto',
                                            maxWidth: {xs: '34vw', sm: 112},
                                            objectFit: 'contain',
                                        }}
                                    />
                                </>
                            )}
                        </Box>
                    </Link>
                    {showNav && (
                        <Box
                            component={'nav'}
                            sx={{
                                display: {xs: 'none', md: 'flex'},
                                alignItems: 'center',
                                gap: 0.5,
                            }}>
                            <PublicNavLinks />
                        </Box>
                    )}
                    {showModeChip && (
                        <Chip
                            size={'small'}
                            label={Config.mode === 'development' ? 'Dev-Mode' : 'Test-Mode'}
                            color={Config.mode === 'development' ? 'warning' : 'secondary'}
                            sx={{fontWeight: 600, display: {xs: 'none', md: 'inline-flex'}}}
                        />
                    )}
                    <Box sx={{flex: 1}} />
                    {showLanguage && <LanguageWidget />}
                    {user.loggedIn ? (
                        <ButtonLink
                            to={'/'}
                            variant={'outlined'}
                            sx={{flexShrink: 0, whiteSpace: 'nowrap'}}>
                            {personal ? t('landing.toOverview') : t('landing.toManagement')}
                        </ButtonLink>
                    ) : (
                        !onLogin && (
                            <ButtonLink
                                to={'/login'}
                                variant={'outlined'}
                                startIcon={<Login />}
                                sx={{
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                    '& .MuiButton-startIcon': {
                                        display: {xs: 'none', sm: 'inherit'},
                                    },
                                }}>
                                {t('user.login.login')}
                            </ButtonLink>
                        )
                    )}
                </Toolbar>
            </Box>
            {showNav && (
                <Box
                    sx={{
                        display: {xs: 'block', md: 'none'},
                        borderTop: 1,
                        borderColor: 'divider',
                        px: gutter,
                    }}>
                    <Box
                        component={'nav'}
                        sx={{display: 'flex', width: '100%', maxWidth, mx: 'auto'}}>
                        <PublicNavLinks row />
                    </Box>
                </Box>
            )}
        </AppBar>
    )
}

export default PublicAppBar
