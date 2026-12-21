import {settingsSectionScope} from '@components/ui/scopeLogic.ts'
import {Suspense, useEffect, useMemo, useRef} from 'react'
import {Box, Stack, Typography, useMediaQuery, useTheme} from '@mui/material'
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded'
import {useTranslation} from 'react-i18next'
import {useNavigate, useParams, useRouter} from '@tanstack/react-router'
import {eventRoute, eventSettingsRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import {LoadingState, PageHeader, SettingFocusContext, TextLink} from '@components/ui'
import {settingsCarry} from '@utils/navigation/searchParams.ts'
import SettingsNav from '@components/event/settings/SettingsNav.tsx'
import SettingsSectionContent from '@components/event/settings/SettingsSectionContent.tsx'
import SettingsListPage from '@components/event/settings/SettingsListPage.tsx'
import SettingsSearch from '@components/event/settings/SettingsSearch.tsx'
import {useSettingText} from '@components/event/settings/useSettingText.ts'
import {resolveSettingsSection, settingsNav, SettingsNavEntry, startPageLink} from './eventApps.ts'
import {
    resolveSettingsList,
    settingsOverviewLink,
    SETTINGS_LIST_SETTING,
    settingsSectionLink,
    splitFrom,
} from './eventSettingsPageLogic.ts'

/** Breite der Navigation (Spec 4.2) und der Spalte der Zeilen. */
const NAV_WIDTH = 240
const SECTION_MAX_WIDTH = 880

/**
 * Die Einstellungen der Veranstaltung auf einer Seite (Spec 4.1/4.2): links die Navigation aus dem
 * App-Verzeichnis, rechts genau ein Abschnitt; Listen als Unterseite in voller Breite (4.4). Am
 * Telefon ist die Navigation die erste Ebene (`/settings`), der Abschnitt die zweite.
 *
 * Wer einen Abschnitt aufruft, den er nicht sieht, landet im ersten sichtbaren; wer gar keinen
 * Eintrag sieht, auf der Startseite. Wer nur „… einrichten ↗“ sieht, bekommt die Navigation als
 * Übersicht.
 */
const EventSettingsPage = () => {
    const {t} = useTranslation()
    const settingText = useSettingText()
    const user = useUser()
    const navigate = useNavigate()
    const router = useRouter()
    const theme = useTheme()
    const phone = useMediaQuery(theme.breakpoints.down('sm'))
    const {eventId} = eventRoute.useParams()
    const params = useParams({strict: false}) as {section?: string; list?: string}
    const search = eventSettingsRoute.useSearch()
    // Was in andere Abschnitte mitreist; das Sprungziel der Suche gehört nur zu diesem.
    const carry = settingsCarry(search)
    useDocumentTitle(t('settings.page.title'))

    const groups = useMemo(() => settingsNav(user), [user])
    const requested = params.section
    const section = requested === undefined ? null : resolveSettingsSection(requested, user)
    const list = section === null ? null : resolveSettingsList(section, params.list)
    const entry = groups
        .flatMap(g => g.entries)
        .find(
            (e): e is Extract<SettingsNavEntry, {kind: 'section'}> =>
                e.kind === 'section' && e.id === section,
        )

    // Tiefe Links ohne Recht, unbekannte Kennungen, abgeschaltete Apps: nie eine leere Seite.
    const firstSection = resolveSettingsSection(undefined, user)
    const target: CrumbLink | null =
        groups.length === 0
            ? startPageLink(eventId)
            : requested === undefined
              ? !phone && firstSection !== null
                  ? settingsSectionLink(eventId, firstSection)
                  : null
              : section === null
                ? settingsOverviewLink(eventId)
                : section !== requested || (params.list !== undefined && list === null)
                  ? settingsSectionLink(eventId, section)
                  : null
    const targetKey = target ? JSON.stringify(target) : null
    useEffect(() => {
        if (target === null) return
        const toStart = target.to === '/event/$eventId'
        void navigate({...target, ...(toStart ? {} : {search}), replace: true})
        // nur wenn sich das Ziel ändert
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetKey])

    // Rückweg: an die Stelle, von der man kam (`?from=`), sonst die Startseite.
    const from = splitFrom(search.from)
    const back: CrumbLink = from
        ? {
              to: from.pathname as CrumbLink['to'],
              search: router.options.parseSearch(from.search),
              hash: from.hash || undefined,
          }
        : startPageLink(eventId)

    // Ein neuer Abschnitt beginnt oben: Wer weiter unten in der Navigation wechselt, sähe sonst
    // die Mitte des neuen Abschnitts oder – bei einem kurzen – gar nichts.
    const contentRef = useRef<HTMLDivElement>(null)
    const shownSection = useRef(section)
    useEffect(() => {
        if (shownSection.current === section) return
        const changedFrom = shownSection.current
        shownSection.current = section
        const node = contentRef.current
        if (changedFrom === null || !node || search.focus) return
        if (node.getBoundingClientRect().top < 0) node.scrollIntoView({block: 'start'})
    }, [section, search.focus])

    if (target !== null) return <LoadingState variant={'page'} />

    const sectionLabel = section ? t(`settings.sections.${section}`) : ''

    if (list !== null && section !== null) {
        const label = settingText(SETTINGS_LIST_SETTING[list]).label
        return (
            <Box>
                <PageHeader
                    title={label}
                    subtitle={`${t('settings.page.title')} › ${sectionLabel}`}
                    scope={'event'}
                    back={{
                        ...settingsSectionLink(eventId, section),
                        search: carry,
                        label: t('settings.list.backTo', {section: sectionLabel}),
                    }}
                />
                <SettingsListPage eventId={eventId} list={list} />
            </Box>
        )
    }

    const nav = (
        <SettingsNav
            eventId={eventId}
            groups={groups}
            current={section}
            search={carry}
            asPage={phone}
        />
    )

    const content =
        entry !== undefined ? (
            <Suspense fallback={<LoadingState />}>
                <SettingFocusContext.Provider value={search.focus}>
                    <SettingsSectionContent
                        key={entry.id}
                        eventId={eventId}
                        section={{
                            id: entry.id,
                            editable: entry.editable,
                            readOnlyNote: entry.readOnlyNoteKey
                                ? t(entry.readOnlyNoteKey as 'settings.section.readOnly')
                                : '',
                        }}
                    />
                </SettingFocusContext.Provider>
            </Suspense>
        ) : (
            <Stack spacing={1} sx={{pt: 1}}>
                {firstSection !== null && (
                    <Typography variant={'body1'}>{t('settings.page.overview')}</Typography>
                )}
                {groups.some(g => g.id === 'workplaces') && (
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('settings.page.overviewWorkplaces')}
                    </Typography>
                )}
            </Stack>
        )

    return (
        <Box>
            <PageHeader
                title={t('settings.page.title')}
                scope={settingsSectionScope(section)}
                scopeDetail={section === 'device' ? undefined : t('scope.detail.eventSettings')}
                back={{...back, label: t('settings.page.back')}}
                actions={<SettingsSearch eventId={eventId} carry={carry} />}
            />
            {phone ? (
                section === null ? (
                    nav
                ) : (
                    <Stack spacing={2}>
                        <TextLink
                            {...settingsOverviewLink(eventId)}
                            search={carry}
                            sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                            <ArrowBackRounded fontSize={'small'} />
                            {t('settings.page.toSections')}
                        </TextLink>
                        {content}
                    </Stack>
                )
            ) : (
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: `${NAV_WIDTH}px minmax(0, 1fr)`,
                        columnGap: 4,
                        alignItems: 'start',
                    }}>
                    {/* Die Navigation rollt für sich: Sie ist oft höher als das Fenster, und ohne
                        eigenes Rollen blieben ihre unteren Einträge neben einem langen Abschnitt
                        unerreichbar bzw. der Abschnitt neben ihr außer Sicht. */}
                    <Box
                        sx={{
                            position: 'sticky',
                            top: 16,
                            maxHeight: 'calc(100dvh - 32px)',
                            overflowY: 'auto',
                            overscrollBehavior: 'contain',
                        }}>
                        {nav}
                    </Box>
                    <Box
                        ref={contentRef}
                        sx={{minWidth: 0, maxWidth: SECTION_MAX_WIDTH, scrollMarginTop: 16}}>
                        {content}
                    </Box>
                </Box>
            )}
        </Box>
    )
}

export default EventSettingsPage
