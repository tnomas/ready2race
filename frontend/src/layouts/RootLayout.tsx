import {OuterThemeContext} from '../theme/outerThemeContext'
import {HelpButton} from '../learn/Help'
import {Outlet, useLocation, useMatchRoute} from '@tanstack/react-router'
import {
    AppBar,
    Box,
    Chip,
    Divider,
    Drawer,
    IconButton,
    Stack,
    Toolbar,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import {useContext, useEffect, useState, useId, useRef} from 'react'
import {Login, Menu, MenuOpen, MoreHoriz, Close} from '@mui/icons-material'
import UserWidget from '@components/appbar/UserWidget.tsx'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import LanguageWidget from '@components/appbar/LanguageWidget.tsx'
import SidebarContent from '@components/sidebar/SidebarContent.tsx'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'
import Config from '../Config.ts'
import {FullWidthLayoutContext} from './fullWidthLayout.ts'
import {
    AdminThemeScope,
    LegacyThemeScope,
    WorkplaceThemeScope,
} from '../theme/AdminThemeScope.tsx'
import {lightCanvas} from '../theme/adminTheme.ts'
import {ButtonLink, TextLink} from '@components/ui/links.tsx'
import QuickJump from '@components/appbar/QuickJump.tsx'
import EventSwitcher from '@components/appbar/EventSwitcher.tsx'
import AppSwitcher from '@components/appbar/AppSwitcher.tsx'
import AppSettingsButton from '@components/appbar/AppSettingsButton.tsx'
import {useEventPlace} from '../pages/event/useEventPlace.ts'
import {inactiveAppAt} from '../pages/event/eventApps.ts'
import AppNotActivatedState from '@components/event/AppNotActivatedState.tsx'
import EventUserScope from '@contexts/user/EventUserScope.tsx'
import {workplaceCoversFrame} from './frameLogic.ts'

/** Innere Inhaltsbreite des Verwaltungsrahmens (der Rahmen selbst ist vollflächig). */
const CONTENT_MAX_WIDTH = 1600

/**
 * Welches Theme der Inhalt unter diesem Layout trägt. Die Regie ist auf ihre Nutzer zugeschnitten
 * und behält das unveränderte Mandanten-Theme (`legacy`). Leitstand, Zeitnahme-Posten und
 * Startanzeige (als `position: fixed` über dem Rahmen) und das Schiedsrichter-Dashboard (im
 * Rahmen, Tablet am Steg) sprechen die Designsprache in der Dichte `touch` (`workplace`): gleiche
 * Flächen, Radien und Bausteine wie die Verwaltung, aber größere Schrift und Klickziele –
 * Laufname und „geplant 18:06" bleiben bei 20 px (ADR-0134). Alles andere ist Verwaltung (`desk`).
 */
const useContentTheme = (): 'legacy' | 'workplace' | 'desk' => {
    const matchRoute = useMatchRoute()
    if (matchRoute({to: '/event/$eventId/streamPanel'})) return 'legacy'
    if (
        matchRoute({to: '/event/$eventId/timing', fuzzy: true}) ||
        matchRoute({to: '/event/$eventId/liveDashboard'})
    )
        return 'workplace'
    return 'desk'
}

/**
 * Rahmen der Verwaltungsoberfläche: Kopfleiste, Seitenleiste, Arbeitsfläche. Legt das
 * Verwaltungs-Theme über alles darunter (siehe theme/adminTheme.ts).
 *
 * Innerhalb einer Veranstaltung (ADR-0112) zeigt die Kopfleiste links „Veranstaltung ▾" und
 * „App ▾", rechts das Zahnrad der Einstellungsseite (Spec 4.1); die Seitenleiste zeigt nur die Bereiche der
 * App, auf der Startseite gar keine. Außerhalb ist die Leiste die Verwaltung mit den globalen
 * Einträgen. Die zuletzt geöffnete Veranstaltung merkt sich das Gerät (`EventSwitcher`).
 */
const RootLayout = () => (
    <AdminThemeScope adjustable>
        <EventUserScope>
            <RootLayoutFrame />
        </EventUserScope>
    </AdminThemeScope>
)

const RootLayoutFrame = () => {
    const {t} = useTranslation()
    const theme = useTheme()
    const isMobile = useMediaQuery(theme.breakpoints.down('md'))
    const isPhone = useMediaQuery(theme.breakpoints.down('sm'))
    const [toolsOpen, setToolsOpen] = useState(false)
    const toolsId = useId()
    const toolsButton = useRef<HTMLButtonElement>(null)
    const [drawerExpanded, setDrawerExpanded] = useState(!isMobile)
    const user = useUser()
    const {location: eventLoc, place} = useEventPlace()
    const eventId = eventLoc?.eventId ?? null
    // In der Veranstaltung gibt es eine Seitenleiste nur in einer App (nicht auf der Startseite).
    const showSidebar = eventId === null || place !== null
    // Tiefer Link in eine abgeschaltete App (ADR-0125): der Rahmen zeigt den Zustand statt der Seite.
    const inactiveApp = eventLoc ? inactiveAppAt(eventLoc, user) : null
    // Unter einem Vollbild-Arbeitsplatz gibt es keinen Rahmen: unsichtbar, aber sonst im
    // Zugänglichkeitsbaum und in der Tab-Reihenfolge (`workplaceCoversFrame`).
    const frameCovered = workplaceCoversFrame(eventLoc, inactiveApp !== null)

    const location = useLocation()
    const matchRoute = useMatchRoute()
    const {logoUrl: customLogo} = useThemeConfig()
    const logo = Config.r2rLogoUrl

    const languageSet = Boolean(document.getElementById('ready2race-root')!.dataset.lng)

    const isOnLoginRoute = matchRoute({to: '/login'})
    const isOnRegistrationRoute = matchRoute({to: '/registration'})

    // Einzelne Ansichten (Veranstaltungs-Modus im Zeitplan-Tab) heben die Beschränkung der
    // Inhaltsbreite vorübergehend auf — siehe fullWidthLayout.ts.
    const [fullWidth, setFullWidth] = useState(false)
    const contentTheme = useContentTheme()
    const legacyTheme = contentTheme === 'legacy'
    const original = useContext(OuterThemeContext)
    // Regie und Arbeitsplätze zeichnen immer hell; auch die Fläche dahinter, sonst stünde dunkle
    // Schrift auf der dunklen Arbeitsfläche der Verwaltung.
    const legacySurface =
        contentTheme !== 'desk' && !inactiveApp && original
            ? {
                  colorScheme: original.palette.mode,
                  bgcolor: legacyTheme ? original.palette.background.default : lightCanvas(original),
                  color: original.palette.text.primary,
              }
            : {}
    // Regie und Zeitnahme liegen als Vollbild über dem Rahmen und haben eigene Tastenbelegungen:
    // dort kein Schnellsprung (auch nicht dessen Tastenkürzel „/").
    const isFullscreenWorkplace = Boolean(
        matchRoute({to: '/event/$eventId/streamPanel'}) ||
            matchRoute({to: '/event/$eventId/timing', fuzzy: true}),
    )

    // Auto-close drawer on navigation when on mobile
    useEffect(() => {
        if (isMobile) {
            setDrawerExpanded(false)
        }
    }, [location.href, isMobile])

    useEffect(() => setToolsOpen(false), [location.href, isPhone])
    const compactTools = isPhone && user.loggedIn && !isFullscreenWorkplace
    const tools = (
        <>
            {eventLoc && user.loggedIn && (
                <AppSettingsButton eventId={eventLoc.eventId} location={eventLoc} place={place} />
            )}
            {user.loggedIn && !isFullscreenWorkplace && <HelpButton />}
            {!languageSet && <LanguageWidget />}
        </>
    )
    const showModeChip = Config.mode === 'development' || Config.mode === 'test'

    return (
        <FullWidthLayoutContext.Provider value={setFullWidth}>
            <Box
                sx={{
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    bgcolor: 'canvas',
                    color: frameCovered ? undefined : 'text.primary',
                    colorScheme: theme => (frameCovered ? 'light' : theme.palette.mode),
                }}>
                {!frameCovered && (
                    <AppBar
                        position="static"
                        sx={{
                            pt: 'env(safe-area-inset-top)',
                            pl: 'env(safe-area-inset-left)',
                            pr: 'env(safe-area-inset-right)',
                        }}
                        onKeyDown={e => {
                            if (
                                e.key === 'Escape' &&
                                toolsOpen &&
                                !e.defaultPrevented &&
                                e.currentTarget.contains(e.target as Node)
                            ) {
                                setToolsOpen(false)
                                toolsButton.current?.focus()
                            }
                        }}>
                        <Toolbar
                            sx={{
                                justifyContent: 'space-between',
                                gap: {xs: 0, sm: 1},
                                px: {xs: 1, sm: 2, md: 3},
                                minHeight: {xs: 52, sm: 60},
                                '& .MuiIconButton-root': {minWidth: 44, minHeight: 44},
                            }}>
                            <Stack
                                direction={'row'}
                                useFlexGap
                                gap={{xs: 0, sm: 1, lg: 2}}
                                alignItems={'center'}
                                sx={{
                                    minWidth: 0,
                                    flex: 1,
                                }}>
                                {isMobile && showSidebar && (
                                    <IconButton
                                        sx={{flexShrink: 0}}
                                        aria-label={
                                            drawerExpanded
                                                ? t('navigation.sidebar.collapse')
                                                : t('navigation.sidebar.expand')
                                        }
                                        aria-expanded={drawerExpanded}
                                        onClick={() => setDrawerExpanded(prev => !prev)}>
                                        {drawerExpanded ? <MenuOpen /> : <Menu />}
                                    </IconButton>
                                )}
                                <Box
                                    component={'img'}
                                    src={logo}
                                    alt={'Ready2Race Logo'}
                                    sx={{
                                        filter:
                                            theme.palette.mode === 'dark'
                                                ? 'brightness(0) invert(1)'
                                                : undefined,
                                        height: {xs: 24, sm: 32},
                                        maxWidth: {xs: '35vw', md: 150},
                                        objectFit: 'contain',
                                        width: 'auto',
                                        // Unter md braucht die Veranstaltung den Platz.
                                        display: {
                                            xs: user.loggedIn ? 'none' : 'block',
                                            md: customLogo && user.loggedIn ? 'none' : 'block',
                                            lg: 'block',
                                        },
                                    }}
                                />
                                {customLogo && !(user.loggedIn && isMobile) && (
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
                                            alt={'Custom Logo'}
                                            sx={{
                                                height: {xs: 24, sm: 32},
                                                width: 'auto',
                                                maxWidth: {xs: '24vw', md: 112},
                                                objectFit: 'contain',
                                            }}
                                        />
                                    </>
                                )}
                                {user.loggedIn && !isFullscreenWorkplace && (
                                    <Stack
                                        direction={'row'}
                                        alignItems={'center'}
                                        spacing={0.5}
                                        sx={{minWidth: 0, flex: 1}}>
                                        <Divider
                                            orientation={'vertical'}
                                            flexItem
                                            sx={{display: {xs: 'none', md: 'block'}, mr: 1}}
                                        />
                                        <EventSwitcher
                                            eventId={eventId}
                                            place={place}
                                            compact={isPhone}
                                        />
                                        {eventId !== null && (
                                            <AppSwitcher
                                                eventId={eventId}
                                                place={place}
                                                compact={isPhone}
                                            />
                                        )}
                                    </Stack>
                                )}
                                {showModeChip && !isMobile && !eventLoc && (
                                    <Chip
                                        size={'small'}
                                        label={
                                            Config.mode === 'development' ? 'Dev-Mode' : 'Test-Mode'
                                        }
                                        color={
                                            Config.mode === 'development' ? 'warning' : 'secondary'
                                        }
                                        sx={{fontWeight: 600}}
                                    />
                                )}
                            </Stack>
                            <Stack
                                direction={'row'}
                                useFlexGap
                                gap={{xs: 0, lg: 0.5}}
                                alignItems={'center'}
                                sx={{flexShrink: 0, ml: 'auto'}}>
                                {user.loggedIn && !isFullscreenWorkplace && <QuickJump />}
                                {compactTools ? (
                                    <IconButton
                                        ref={toolsButton}
                                        aria-label={t('layoutTools.tools')}
                                        aria-expanded={toolsOpen}
                                        aria-controls={toolsId}
                                        onClick={() => setToolsOpen(v => !v)}>
                                        {toolsOpen ? <Close /> : <MoreHoriz />}
                                    </IconButton>
                                ) : (
                                    tools
                                )}
                                <UserWidget />
                            </Stack>
                        </Toolbar>
                        {compactTools && (
                            <Stack
                                id={toolsId}
                                direction="row"
                                alignItems="center"
                                sx={{
                                    display: toolsOpen ? 'flex' : 'none',
                                    borderTop: 1,
                                    borderColor: 'divider',
                                    px: 1,
                                    '& .MuiIconButton-root': {minWidth: 44, minHeight: 44},
                                }}>
                                <Typography variant="body2" sx={{flex: 1, pl: 1}}>
                                    {t('layoutTools.tools')}
                                </Typography>
                                {tools}
                            </Stack>
                        )}
                    </AppBar>
                )}
                <Box sx={{display: 'flex', position: 'relative', flex: 1}}>
                    {!showSidebar || frameCovered ? null : isMobile ? (
                        <Drawer
                            variant="temporary"
                            open={drawerExpanded}
                            onClose={() => setDrawerExpanded(false)}
                            ModalProps={{
                                keepMounted: true,
                            }}
                            className={'ready2race'}
                            sx={{
                                '& .MuiDrawer-paper': {
                                    boxSizing: 'border-box',
                                    width: 280,
                                },
                            }}>
                            <SidebarContent
                                drawerExpanded={drawerExpanded}
                                setDrawerExpanded={setDrawerExpanded}
                                isSmallScreen={isMobile}
                                inEvent={
                                    eventId !== null && place !== null
                                        ? {eventId, place}
                                        : undefined
                                }
                            />
                        </Drawer>
                    ) : (
                        <Box sx={{display: 'flex', bgcolor: 'background.paper'}}>
                            <SidebarContent
                                drawerExpanded={drawerExpanded}
                                setDrawerExpanded={setDrawerExpanded}
                                isSmallScreen={isMobile}
                                inEvent={
                                    eventId !== null && place !== null
                                        ? {eventId, place}
                                        : undefined
                                }
                            />
                        </Box>
                    )}
                    <Stack
                        component={'main'}
                        key={eventId ?? 'management'}
                        sx={{
                            ...legacySurface,
                            px: {xs: 2, sm: 3, lg: 4},
                            py: {xs: 2, sm: 2.5, lg: 3},
                            '@supports (padding: max(0px))': {
                                pl: 'max(var(--page-edge), env(safe-area-inset-left))',
                                pr: 'max(var(--page-edge), env(safe-area-inset-right))',
                                pb: 'max(24px, env(safe-area-inset-bottom))',
                            },
                            '--page-edge': {xs: '16px', sm: '24px', lg: '32px'},
                            boxSizing: 'border-box',
                            flex: 1,
                            minWidth: 0,
                        }}>
                        <Stack
                            sx={{
                                width: '100%',
                                maxWidth: fullWidth ? 'none' : CONTENT_MAX_WIDTH,
                                mx: 'auto',
                                flex: 1,
                                justifyContent: 'space-between',
                            }}>
                            {eventId !== null && inactiveApp !== null ? (
                                <AppNotActivatedState eventId={eventId} app={inactiveApp} />
                            ) : legacyTheme ? (
                                <LegacyThemeScope>
                                    <Outlet />
                                </LegacyThemeScope>
                            ) : contentTheme === 'workplace' ? (
                                <WorkplaceThemeScope>
                                    <Outlet />
                                </WorkplaceThemeScope>
                            ) : (
                                // Außerhalb einer Veranstaltung trägt der Inhalt den gewählten Ausrichter
                                // als Schlüssel: Nach einem Wechsel lädt jede Seite neu, keine Daten des
                                // vorigen Ausrichters bleiben stehen (ADR-0127).
                                <Outlet
                                    key={
                                        eventId === null && user.loggedIn
                                            ? (user.organizerId ?? 'none')
                                            : 'event'
                                    }
                                />
                            )}
                            {/* Kein „Anmelden / registrieren“ unter einem Arbeitsplatz im Vollbild: der
                                    geteilte Posten läuft per Geräte-Link ohne Konto (Befund R-27). */}
                            {!user.loggedIn && !isFullscreenWorkplace && (
                                <Stack
                                    mt={3}
                                    spacing={{xs: 1, sm: 2}}
                                    direction={{xs: 'column', sm: 'row'}}
                                    alignItems={'center'}
                                    divider={
                                        !isMobile && <Divider orientation={'vertical'} flexItem />
                                    }
                                    justifyContent={'center'}>
                                    {!isOnLoginRoute && (
                                        <ButtonLink
                                            to={'/login'}
                                            endIcon={<Login />}
                                            fullWidth={isMobile}>
                                            {t('user.login.login')}
                                        </ButtonLink>
                                    )}
                                    {!isOnRegistrationRoute && (
                                        <Stack
                                            direction={isMobile ? 'column' : 'row'}
                                            spacing={0.5}
                                            justifyContent="center"
                                            sx={{textAlign: 'center'}}>
                                            <Typography variant={'body2'} color={'text.secondary'}>
                                                {t('user.login.signUp.message')}
                                            </Typography>
                                            <TextLink to="/registration" variant={'body2'}>
                                                {t('user.login.signUp.link')}
                                            </TextLink>
                                        </Stack>
                                    )}
                                </Stack>
                            )}
                        </Stack>
                    </Stack>
                </Box>
            </Box>
        </FullWidthLayoutContext.Provider>
    )
}

export default RootLayout
