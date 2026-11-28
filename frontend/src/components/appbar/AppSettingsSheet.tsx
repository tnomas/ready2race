import {lazy, ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {
    Box,
    Chip,
    Drawer,
    IconButton,
    Stack,
    Tab,
    Tabs,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import CloseRounded from '@mui/icons-material/CloseRounded'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {loadChunk} from '@utils/chunkReload.ts'
import {LoadingState} from '@components/ui'
import {
    deviceSettingsVisible,
    EVENT_APPS,
    settingsSectionEditable,
    SettingsSectionId,
    visibleSettingsSections,
} from '../../pages/event/eventApps.ts'
import {
    sectionAnchor,
    type SettingsPane,
    type SettingsRequest,
} from '../../pages/event/appSettingsLogic.ts'
import {AppSettingsContext, AppSettingsContextValue} from './appSettingsContext.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'

// Die Inhalte laden erst beim Öffnen.
const AppSettingsContent = lazy(() =>
    loadChunk(() => import('@components/event/settings/AppSettingsContent.tsx')),
)

/** Breite der Fläche: genug für Tabellen, schmal genug, dass das Arbeitsbild sichtbar bleibt. */
const SHEET_WIDTH = 640
/**
 * Die Sprungleiste klebt oben in der Fläche; Sprungziele landen darunter. Auf dem Telefon bricht
 * sie in zwei Zeilen um — gemessen wird deshalb die echte Höhe, der Wert hier ist nur der Rückfall.
 */
const SECTION_NAV_HEIGHT = 64
const navHeightOf = (box: HTMLElement | null): number =>
    box?.querySelector('nav')?.getBoundingClientRect().height ?? SECTION_NAV_HEIGHT

/**
 * Hält den Zustand der Seitenfläche und rendert sie (ADR-0116). Sitzt im Rahmen um die ganze
 * Verwaltung; geöffnet wird über `useAppSettings().open(...)`.
 */
export const AppSettingsProvider = ({
    eventId,
    place,
    children,
}: {
    eventId: string | null
    /**
     * Der Ort laut Adresse (Pfad und Reiter). Die Fläche gehört zu dem Ort, an dem sie geöffnet
     * wurde: Wechselt er (Browser-Zurück, Link), ist sie zu. Abgeleitet statt per Effekt, damit
     * eine Seite, die nach dem Wechsel per `?settings=` öffnet, nicht gleich wieder geschlossen
     * wird (Effekte der Seite laufen vor denen des Rahmens).
     */
    place: string
    children: ReactNode
}) => {
    const [opened, setOpened] = useState<{request: SettingsRequest; place: string} | null>(null)
    const placeRef = useRef(place)
    placeRef.current = place
    const request = opened !== null && opened.place === place ? opened.request : null
    const setRequest = useCallback(
        (next: SettingsRequest | null) =>
            setOpened(next ? {request: next, place: placeRef.current} : null),
        [],
    )
    const [changedAt, setChangedAt] = useState(0)
    const [deviceTarget, setDeviceTarget] = useState<HTMLElement | null>(null)
    const [deviceCount, setDeviceCount] = useState(0)

    // Wechselt die Veranstaltung, schließt die Fläche. Nur bei einem echten Wechsel: Beim ersten
    // Rendern liefe dieser Effekt nach dem der Seite und schlösse eine eben per Adresse geöffnete
    // Fläche gleich wieder.
    const shownEvent = useRef(eventId)
    useEffect(() => {
        if (shownEvent.current === eventId) return
        shownEvent.current = eventId
        setRequest(null)
    }, [eventId, setRequest])

    const registerDevice = useCallback(() => {
        setDeviceCount(n => n + 1)
        return () => setDeviceCount(n => n - 1)
    }, [])

    // Nicht übernommene Entwürfe: beim Schließen und beim Wechsel des Reiters nachfragen statt sie
    // still zu verwerfen (ADR-0118). Halten wäre die Alternative gewesen — dann aber unsichtbar
    // über das Schließen hinaus, und beim nächsten Öffnen stünde ein Wert im Feld, der nicht gilt.
    const drafts = useRef(new Set<string>())
    const reportDraft = useCallback((id: string, dirty: boolean) => {
        if (dirty) drafts.current.add(id)
        else drafts.current.delete(id)
    }, [])
    const {t} = useTranslation()
    const {confirmAction} = useConfirmation()
    const guarded = useCallback(
        (action: () => void) => {
            if (drafts.current.size === 0) {
                action()
                return
            }
            confirmAction(
                () => {
                    drafts.current.clear()
                    action()
                },
                {
                    title: t('settings.sheet.drafts.title'),
                    content: t('settings.sheet.drafts.content', {count: drafts.current.size}),
                    okText: t('settings.sheet.drafts.discard'),
                    cancelText: t('settings.sheet.drafts.keep'),
                    destructive: true,
                },
            )
        },
        [confirmAction, t],
    )
    const guardedRequest = useCallback(
        (next: SettingsRequest | null) => guarded(() => setRequest(next)),
        [guarded, setRequest],
    )

    const value = useMemo<AppSettingsContextValue>(
        () => ({
            available: eventId !== null,
            eventId,
            request,
            open: guardedRequest,
            close: () => guardedRequest(null),
            changedAt,
            notifyChanged: () => setChangedAt(Date.now()),
            deviceTarget,
            registerDevice,
            reportDraft,
        }),
        [eventId, request, changedAt, deviceTarget, registerDevice, reportDraft, guardedRequest],
    )

    return (
        <AppSettingsContext.Provider value={value}>
            {children}
            {eventId !== null && (
                <AppSettingsSheet
                    eventId={eventId}
                    request={request}
                    onRequest={next =>
                        // Nur der Wechsel zwischen den Reitern verwirft Inhalte; ein Sprung zu
                        // einem Abschnitt im selben Reiter nicht.
                        (next.pane ?? 'event') !== (request?.pane ?? 'event') &&
                        next.app === request?.app
                            ? guardedRequest(next)
                            : setRequest(next)
                    }
                    onClose={() => guardedRequest(null)}
                    onDeviceTarget={setDeviceTarget}
                    pageDevice={deviceCount > 0}
                />
            )}
        </AppSettingsContext.Provider>
    )
}

const AppSettingsSheet = ({
    eventId,
    request,
    onRequest,
    onClose,
    onDeviceTarget,
    pageDevice,
}: {
    eventId: string
    request: SettingsRequest | null
    onRequest: (request: SettingsRequest) => void
    onClose: () => void
    onDeviceTarget: (el: HTMLElement | null) => void
    pageDevice: boolean
}) => {
    const {t} = useTranslation()
    const user = useUser()
    const theme = useTheme()
    const phone = useMediaQuery(theme.breakpoints.down('sm'))
    const scrollRef = useRef<HTMLDivElement | null>(null)

    const app = request ? EVENT_APPS.find(a => a.id === request.app) : undefined
    const sections = app ? visibleSettingsSections(app, user) : []
    const hasDevice = app ? deviceSettingsVisible(app, user) : false
    const open = app !== undefined && (sections.length > 0 || hasDevice)
    const pane: SettingsPane =
        request?.pane === 'device' && hasDevice
            ? 'device'
            : sections.length === 0
              ? 'device'
              : 'event'

    // Zum angefragten Abschnitt springen, sobald er da ist (Inhalte laden nach).
    useEffect(() => {
        if (!open || pane !== 'event' || !request?.section) return
        const id = sectionAnchor(request.section)
        // Die Abschnitte laden nach und verschieben das Ziel; nachkorrigiert wird, bis die Person
        // selbst scrollt (Rad, Berührung, Taste), höchstens sechs Sekunden lang.
        // Der Behälter wird erst im Takt gegriffen: Öffnet die Fläche per Adresse, hängt die
        // Schublade ihren Inhalt erst nach diesem Effekt ein (Portal), `scrollRef` ist hier noch leer.
        let box: HTMLElement | null = null
        let userScrolled = false
        const stop = () => {
            userScrolled = true
        }
        const events = ['wheel', 'touchmove', 'keydown'] as const
        // Die sechs Sekunden zählen ab dem Erscheinen des Abschnitts (bei kaltem Laden kommt er
        // spät), insgesamt wird höchstens 20 Sekunden gewartet.
        const opened = Date.now()
        let found: number | null = null
        const timer = window.setInterval(() => {
            if (box === null && scrollRef.current !== null) {
                box = scrollRef.current
                events.forEach(e => box?.addEventListener(e, stop, {passive: true}))
            }
            const el = document.getElementById(id)
            if (el && found === null) found = Date.now()
            const now = Date.now()
            if (userScrolled || (found !== null && now - found > 6000) || now - opened > 20000) {
                window.clearInterval(timer)
                return
            }
            if (!el || !box) return
            const delta =
                el.getBoundingClientRect().top -
                box.getBoundingClientRect().top -
                (navHeightOf(box) + 8)
            if (Math.abs(delta) > 2) box.scrollTop += delta
        }, 150)
        return () => {
            window.clearInterval(timer)
            events.forEach(e => box?.removeEventListener(e, stop))
        }
    }, [open, pane, request?.section, request?.app])

    // Die Sprungmarke zeigt den Abschnitt, der gerade oben steht — nicht bloß den angefragten.
    const [inView, setInView] = useState<SettingsSectionId | null>(null)
    useEffect(() => setInView(null), [request?.app, pane])
    const trackInView = () => {
        const box = scrollRef.current
        if (!box || sections.length < 2) return
        const top = box.getBoundingClientRect().top + navHeightOf(box) + 24
        const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 2
        let current: SettingsSectionId | null = null
        for (const s of sections) {
            const el = document.getElementById(sectionAnchor(s.id))
            if (el && (el.getBoundingClientRect().top <= top || atEnd)) current = s.id
        }
        setInView(current ?? sections[0].id)
    }
    const highlighted = inView ?? request?.section

    const setPane = (next: SettingsPane) => request && onRequest({...request, pane: next})
    const jump = (section: SettingsSectionId) =>
        request && onRequest({app: request.app, section, pane: 'event'})

    return (
        <Drawer
            anchor={phone ? 'bottom' : 'right'}
            open={open}
            onClose={onClose}
            // „Dieses Gerät" einer Seite kommt per Portal hierher; der Behälter muss stehen.
            keepMounted
            PaperProps={{
                'aria-labelledby': 'app-settings-title',
                sx: {
                    width: phone ? '100%' : `min(${SHEET_WIDTH}px, 100vw)`,
                    height: phone ? '92dvh' : '100%',
                    borderTopLeftRadius: phone ? 12 : 0,
                    borderTopRightRadius: phone ? 12 : 0,
                    display: 'flex',
                    flexDirection: 'column',
                },
            }}>
            {app && (
                <Box
                    sx={{
                        px: {xs: 2, sm: 3},
                        pt: 2,
                        borderBottom: 1,
                        borderColor: 'divider',
                        flexShrink: 0,
                    }}>
                    <Stack direction={'row'} alignItems={'center'} spacing={1.5}>
                        <Box
                            aria-hidden
                            sx={{
                                width: 36,
                                height: 36,
                                borderRadius: 1,
                                display: 'grid',
                                placeItems: 'center',
                                bgcolor: 'action.hover',
                                color: 'primary.main',
                                flexShrink: 0,
                            }}>
                            <app.icon fontSize={'small'} />
                        </Box>
                        <Box sx={{flex: 1, minWidth: 0}}>
                            <Typography variant={'caption'} color={'text.secondary'}>
                                {t('apps.frame.settings')}
                            </Typography>
                            <Typography
                                id={'app-settings-title'}
                                variant={'h2'}
                                sx={{fontSize: '1.3rem', fontWeight: 700, lineHeight: 1.2}}>
                                {t(app.nameKey)}
                            </Typography>
                        </Box>
                        <IconButton
                            onClick={onClose}
                            aria-label={t('settings.sheet.close')}
                            sx={{cursor: 'pointer'}}>
                            <CloseRounded />
                        </IconButton>
                    </Stack>
                    <Tabs
                        value={pane}
                        onChange={(_, next: SettingsPane) => setPane(next)}
                        sx={{mt: 1, minHeight: 44}}>
                        <Tab
                            value={'event'}
                            label={t('settings.sheet.forEvent')}
                            disabled={sections.length === 0}
                            sx={{minHeight: 44, cursor: 'pointer'}}
                        />
                        <Tab
                            value={'device'}
                            label={t('settings.sheet.device')}
                            sx={{minHeight: 44, cursor: 'pointer'}}
                        />
                    </Tabs>
                </Box>
            )}
            <Box
                ref={scrollRef}
                onScroll={trackInView}
                sx={{flex: 1, overflowY: 'auto', position: 'relative'}}>
                {app && pane === 'event' && sections.length > 1 && (
                    <Stack
                        direction={'row'}
                        gap={1}
                        flexWrap={'wrap'}
                        component={'nav'}
                        aria-label={t('settings.sheet.jumpTo')}
                        sx={{
                            px: {xs: 2, sm: 3},
                            py: 1.5,
                            position: 'sticky',
                            top: 0,
                            zIndex: 1,
                            bgcolor: 'background.paper',
                            borderBottom: 1,
                            borderColor: 'divider',
                        }}>
                        {sections.map(s => (
                            <Chip
                                key={s.id}
                                label={t(s.labelKey)}
                                onClick={() => jump(s.id)}
                                color={highlighted === s.id ? 'primary' : 'default'}
                                variant={highlighted === s.id ? 'filled' : 'outlined'}
                                aria-current={highlighted === s.id ? 'true' : undefined}
                                sx={{cursor: 'pointer'}}
                            />
                        ))}
                    </Stack>
                )}
                {app && pane === 'event' && (
                    <Stack spacing={5} sx={{px: {xs: 2, sm: 3}, py: 3}}>
                        <Suspense fallback={<LoadingState />}>
                            <AppSettingsContent
                                eventId={eventId}
                                appId={app.id}
                                sections={sections.map(s => ({
                                    id: s.id,
                                    editable: settingsSectionEditable(s, user),
                                    anchor: sectionAnchor(s.id),
                                    readOnlyNote: t(s.readOnlyNoteKey),
                                }))}
                            />
                        </Suspense>
                    </Stack>
                )}
                <Box hidden={!app || pane !== 'device'} sx={{px: {xs: 2, sm: 3}, py: 3}}>
                    {app && pane === 'device' && (
                        <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 2}}>
                            {t('settings.sheet.deviceHint')}
                        </Typography>
                    )}
                    {app && pane === 'device' && app.id === 'raceOffice' && (
                        <Suspense fallback={<LoadingState />}>
                            <AppSettingsContent eventId={eventId} appId={app.id} device />
                        </Suspense>
                    )}
                    {/* Hier rendert eine offene Seite ihr „Dieses Gerät" (Portal). */}
                    <Box ref={onDeviceTarget} />
                    {app && pane === 'device' && app.id !== 'raceOffice' && !pageDevice && (
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {hasDevice
                                ? t('settings.sheet.deviceElsewhere')
                                : t('settings.sheet.noDevice')}
                        </Typography>
                    )}
                </Box>
            </Box>
        </Drawer>
    )
}
