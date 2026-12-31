import {canPlanRounds} from '../../pages/event/competitionPageLogic'
import {readRegistrationGlobal} from '@authorization/privileges'
import type {Slug} from '../../learn/help/catalog.ts'
import {searchHelp} from '../../learn/help/search.ts'
import {useHelp} from '../../learn/help/useHelp.ts'
import {HelpOutline} from '@mui/icons-material'
import {
    Autocomplete,
    Box,
    CircularProgress,
    IconButton,
    InputAdornment,
    ListSubheader,
    TextField,
    Tooltip,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import {
    Close,
    Refresh,
    EmojiEventsOutlined,
    Event as EventIcon,
    Search,
    SettingsOutlined,
} from '@mui/icons-material'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {useLocation, useNavigate, useRouter} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {getCompetitions, getEvents} from '@api/sdk.gen.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {isNetworkError, useFetch} from '@utils/hooks.ts'
import {
    buildQuickJumpOptions,
    isQuickJumpShortcut,
    QUICK_JUMP_DEBOUNCE_MS,
    QUICK_JUMP_GROUP_LIMIT,
    quickJumpContext,
    QuickJumpGroup,
    quickJumpGroup,
    QuickJumpOption,
    quickJumpSettingOptions,
    quickJumpTarget,
    quickJumpWorkplace,
    rankQuickJumpCompetitions,
    rankQuickJumpEvents,
    rankQuickJumpSections,
    shouldSearchQuickJumpEvents,
} from '@utils/navigation/quickJump.ts'
import {areaNameKey, EVENT_APPS, visibleEventApps} from '../../pages/event/eventApps.ts'
import WorkplaceWindowIcon from '@components/workplace/WorkplaceWindowIcon.tsx'
import {useOpenWorkplace} from '@components/workplace/useOpenWorkplace.ts'
import {rememberForHelperApp} from '@components/event/apps/areaLinks.ts'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'
import {useSettingsSearch} from '@components/event/settings/useSettingsSearch.ts'
import {EventSettingsSearch, settingsCarry} from '@utils/navigation/searchParams.ts'
import {fromOf} from '../../pages/event/eventSettingsPageLogic.ts'

type Option =
    | QuickJumpOption
    | {kind: 'retry'; id: string; label: string}
    | {kind: 'help'; id: string; topic: Slug; hash?: string; label: string}
const INPUT_ID = 'ready2race-quick-jump'

/** Auf der Einstellungsseite reist ihr Rückweg mit, statt auf sie selbst zu zeigen. */
const SETTINGS_PATH = /\/event\/[^/]+\/settings(\/|$)/

const GROUP_LABEL_KEYS = {
    help: 'help.title',
    sections: 'quickJump.groups.sections',
    settings: 'quickJump.groups.settings',
    competitions: 'quickJump.groups.competitions',
    events: 'quickJump.groups.events',
} as const satisfies Record<QuickJumpGroup | 'help', string>

/** Ist gerade ein Dialog, Menü oder die Seitenleiste (als Schublade) offen? */
const isModalOpen = (): boolean =>
    typeof document !== 'undefined' &&
    document.querySelector('.MuiModal-root:not(.MuiModal-hidden)') !== null

/**
 * Schnellsprung in der Kopfleiste: ein Suchfeld, das ohne Umweg zu einer Veranstaltung, zu einem
 * Bereich der aktuellen Veranstaltung oder zu einem ihrer Wettkämpfe springt. Öffnet auch mit „/"
 * (außerhalb von Eingabefeldern), Escape schließt. Auf schmalen Bildschirmen ein Lupen-Knopf, der
 * das Feld über die Kopfleiste legt.
 *
 * Regeln (Treffer, Rangfolge, Ziele, Tastenkürzel) in `utils/navigation/quickJump.ts`.
 * Nur für angemeldete Personen; der Rahmen blendet ihn auf Vollbild-Arbeitsplätzen aus.
 */
const QuickJump = () => {
    const {t, i18n} = useTranslation()
    const theme = useTheme()
    // Unter md als Lupe: Die Kopfleiste braucht den Platz für Veranstaltung und App (ADR-0112).
    const compact = useMediaQuery(theme.breakpoints.down('lg'))
    const user = useUser()
    const navigate = useNavigate()
    const router = useRouter()
    const openWorkplace = useOpenWorkplace()
    const location = useLocation()
    const inputRef = useRef<HTMLInputElement | null>(null)

    const [expanded, setExpanded] = useState(false) // nur schmal: Feld über die Kopfleiste gelegt
    const [open, setOpen] = useState(false)
    const [input, setInput] = useState('')
    // Die Hilfetexte lädt der Schnellsprung erst, wenn jemand tippt.
    const help = useHelp(input.trim().length >= 2)
    const [debouncedInput, setDebouncedInput] = useState('')

    const context = useMemo(
        () =>
            quickJumpContext(
                location.pathname,
                location.search as Record<string, unknown>,
                router.basepath,
            ),
        [location.pathname, location.search, router.basepath],
    )
    const eventId = context?.eventId

    const canSearchEvents = user.getPrivilegeScope('READ', 'EVENT') !== undefined

    // Entprellen: erst nach einer Tipp-Pause beim Server suchen.
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedInput(input), QUICK_JUMP_DEBOUNCE_MS)
        return () => clearTimeout(timer)
    }, [input])

    const eventQuery = debouncedInput.trim()
    const searchEvents = open && canSearchEvents && shouldSearchQuickJumpEvents(eventQuery)

    // Jede neue Suche bricht die vorige ab (useFetch: AbortController je Abruf) – eine späte
    // Antwort auf einen älteren Suchbegriff kann den neueren Stand nicht überschreiben.
    const events = useFetch(
        signal =>
            getEvents({
                signal,
                query: {
                    search: eventQuery,
                    limit: QUICK_JUMP_GROUP_LIMIT,
                    sort: JSON.stringify([{field: 'NAME', direction: 'ASC'}]),
                },
            }),
        {
            timeoutMs: 15_000,
            clearOnLoad: true,
            mapData: page => ({query: eventQuery, data: page.data}),
            preCondition: () => searchEvents,
            deps: [searchEvents, eventQuery],
        },
    )

    // Die Wettkampfliste erst beim ersten Öffnen innerhalb einer Veranstaltung laden, dann für
    // diese Veranstaltung behalten – keine zusätzliche Last auf jeder Seite.
    const [competitionsFor, setCompetitionsFor] = useState<string | null>(null)
    useEffect(() => {
        if (open && eventId !== undefined && competitionsFor !== eventId) {
            setCompetitionsFor(eventId)
        }
    }, [open, eventId, competitionsFor])
    const loadCompetitions = competitionsFor !== null && competitionsFor === eventId
    const competitions = useFetch(
        signal =>
            getCompetitions({
                signal,
                path: {eventId: competitionsFor!},
                query: {sort: JSON.stringify([{field: 'IDENTIFIER', direction: 'ASC'}])},
            }),
        {
            timeoutMs: 15_000,
            clearOnLoad: true,
            preCondition: () => loadCompetitions,
            deps: [loadCompetitions, competitionsFor],
        },
    )

    const sectionInputs = useMemo(
        () =>
            eventId === undefined
                ? []
                : visibleEventApps(user).flatMap(app =>
                      app.visibleAreas.flatMap(area => [
                          {
                              key: area.id,
                              task: t(`personalChecks.${area.id}`),
                              label: `${t(app.nameKey)} › ${t(areaNameKey(area))}`,
                              target: area.target,
                          },
                          ...(area.id === 'registrations' &&
                          area.views?.includes('participants') &&
                          user.checkPrivilege(readRegistrationGlobal)
                              ? [
                                    {
                                        key: 'registrations.participants',
                                        task: t('officeCheck.checkPeople'),
                                        label:
                                            t(app.nameKey) + ' › ' + t('apps.views.participants'),
                                        target: {
                                            kind: 'tab' as const,
                                            tab: 'participants' as const,
                                        },
                                    },
                                ]
                              : []),
                      ]),
                  ),
        [eventId, user, t],
    )

    const roundsLabel =
        canPlanRounds(user, user.challengeEvent) && sectionInputs.some(s => s.key === 'planning')
            ? t('quickJump.rounds')
            : undefined
    const teamsLabel = sectionInputs.some(s => s.key === 'registrations.participants')
        ? t('quickJump.teams')
        : undefined
    // Einstellungen der Veranstaltung: dieselbe Suche wie auf der Einstellungsseite, nur mit Eingabe.
    // Rückweg: auf der Einstellungsseite der dortige, sonst die aktuelle Stelle.
    const searchSettings = useSettingsSearch(user)
    const settingsCarryHere = useMemo(
        () =>
            SETTINGS_PATH.test(location.pathname)
                ? settingsCarry(location.search as EventSettingsSearch)
                : {from: fromOf(location.href, router.basepath)},
        [location.pathname, location.search, location.href, router.basepath],
    )

    const options = useMemo<Option[]>(() => {
        if (!user.loggedIn) return []
        const navigation = buildQuickJumpOptions({
            sections:
                eventId === undefined ? [] : rankQuickJumpSections(input, eventId, sectionInputs),
            settings:
                eventId === undefined
                    ? []
                    : quickJumpSettingOptions(eventId, searchSettings(input), settingsCarryHere),
            competitions:
                eventId === undefined || !loadCompetitions
                    ? []
                    : rankQuickJumpCompetitions(
                          input,
                          eventId,
                          competitions.data?.data ?? [],
                          teamsLabel,
                          roundsLabel,
                      ),
            // Nur Treffer, die zum angezeigten Suchbegriff gehören (sonst flackert beim Tippen
            // das Ergebnis des vorigen Begriffs auf).
            events:
                searchEvents && input.trim() === eventQuery && events.data?.query === eventQuery
                    ? rankQuickJumpEvents(input, events.data?.data ?? [])
                    : [],
        })
        if (input.trim().length < 2) return navigation
        if (help.status !== 'ready') return navigation
        return [
            ...navigation,
            ...searchHelp(help.index, input, help.content.synonyms)
                .slice(0, 4)
                .map(doc => ({
                    kind: 'help' as const,
                    id: 'help-' + doc.key,
                    topic: doc.slug,
                    hash: doc.hash,
                    label: doc.title,
                })),
        ]
    }, [
        help,
        user.loggedIn,
        eventId,
        input,
        sectionInputs,
        teamsLabel,
        roundsLabel,
        searchSettings,
        settingsCarryHere,
        loadCompetitions,
        competitions.data,
        searchEvents,
        eventQuery,
        events.data,
    ])

    // Erfolgreiche Wettkampflisten bleiben im Speicher. Nach einem Fehler beim
    // nächsten Öffnen neu laden, bei Netzrückkehr auch direkt im offenen Feld.
    useEffect(() => {
        if (!open && competitions.error && loadCompetitions) setCompetitionsFor(null)
    }, [open, competitions.error, loadCompetitions])
    useEffect(() => {
        if (!open) return
        const retry = () => {
            if (loadCompetitions && !competitions.pending && isNetworkError(competitions.error))
                competitions.reload()
            if (
                searchEvents &&
                input.trim() === eventQuery &&
                !events.pending &&
                isNetworkError(events.error)
            )
                events.reload()
        }
        window.addEventListener('online', retry, {once: true})
        return () => window.removeEventListener('online', retry)
    }, [open, loadCompetitions, competitions, searchEvents, input, eventQuery, events])

    const waitingForEvents =
        canSearchEvents &&
        shouldSearchQuickJumpEvents(input) &&
        (input.trim() !== eventQuery || events.pending)
    const loading = waitingForEvents || (loadCompetitions && competitions.pending)

    const focusInput = useCallback(() => {
        // Nach dem Aufklappen (schmal) steht das Feld erst im nächsten Bild.
        requestAnimationFrame(() => {
            inputRef.current?.focus()
            setOpen(true)
        })
    }, [])

    const close = useCallback(() => {
        setOpen(false)
        setInput('')
        setExpanded(false)
        inputRef.current?.blur()
    }, [])

    // Tastenkürzel „/"
    useEffect(() => {
        if (!user.loggedIn) return
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target instanceof HTMLElement ? e.target : null
            if (!isQuickJumpShortcut(e, target, isModalOpen())) return
            e.preventDefault()
            setExpanded(true)
            focusInput()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => document.removeEventListener('keydown', onKeyDown)
    }, [user.loggedIn, focusInput])

    const retryCompetitions = loadCompetitions && !competitions.pending && !!competitions.error
    const retryEvents =
        searchEvents && eventQuery === input.trim() && !events.pending && !!events.error
    const jump = (option: Option) => {
        if (option.kind === 'retry') {
            if (retryCompetitions) competitions.reload()
            if (retryEvents) events.reload()
            return
        }
        if (option.kind === 'help') {
            close()
            void navigate({
                to: '/help/$topic',
                params: {topic: option.topic},
                hash: option.hash,
            })
            return
        }
        const target = quickJumpTarget(option, context)
        if (option.kind === 'section') rememberForHelperApp(option.eventId, option.target)
        close()
        // Arbeitsplätze und „… einrichten ↗“: im eigenen, benannten Fenster wie überall (Spec 5.1).
        const workplace = quickJumpWorkplace(option)
        if (workplace !== null) {
            openWorkplace(option.eventId, workplace, target)
            return
        }
        void navigate(target)
    }

    if (!user.loggedIn) return null

    // Lokale Ziele behalten Vorrang. Auch bei vorhandenen Treffern bleibt ein Teilausfall sichtbar.
    const results: Option[] =
        retryCompetitions || retryEvents
            ? [
                  ...options,
                  {
                      kind: 'retry',
                      id: 'retry-search',
                      label: t('quickJump.retry', {
                          sources: [
                              retryCompetitions && t('quickJump.groups.competitions'),
                              retryEvents && t('quickJump.groups.events'),
                          ]
                              .filter(Boolean)
                              .join(' · '),
                      }),
                  },
              ]
            : options
    const noOptionsText =
        eventId === undefined && !shouldSearchQuickJumpEvents(input)
            ? t('quickJump.typeMore')
            : t('quickJump.noResults')

    const field = (
        <Autocomplete<Option, false, false, false>
            id={INPUT_ID}
            open={open}
            onOpen={() => setOpen(true)}
            onClose={(_e, reason) => {
                // Escape schließt ganz (auch das aufgeklappte Feld); Verlassen schließt die Liste.
                if (reason === 'selectOption') return
                if (reason === 'escape') close()
                else setOpen(false)
            }}
            options={results}
            value={null}
            inputValue={input}
            onInputChange={(_e, value, reason) => {
                if (reason === 'input' || reason === 'clear') setInput(value)
            }}
            onChange={(_e, option) => {
                if (option) jump(option)
            }}
            filterOptions={x => x}
            groupBy={o => (o.kind === 'help' || o.kind === 'retry' ? o.kind : quickJumpGroup(o))}
            getOptionLabel={o => o.label}
            getOptionKey={o => o.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            loading={loading}
            loadingText={t('quickJump.loading')}
            noOptionsText={noOptionsText}
            openOnFocus
            forcePopupIcon={false}
            autoHighlight
            clearOnBlur={false}
            handleHomeEndKeys
            size={'small'}
            sx={{
                width: compact ? '100%' : {sm: 220, md: 280, lg: 340},
                minWidth: 0,
                ...(compact && {
                    '& .MuiAutocomplete-inputRoot': {flexWrap: 'nowrap', py: 0},
                    '& .MuiAutocomplete-inputRoot .MuiAutocomplete-input': {
                        minWidth: 0,
                        fontSize: '1rem',
                    },
                }),
            }}
            slotProps={{
                popper: {
                    className: 'ready2race',
                    sx: {
                        minWidth: 'min(300px, calc(100vw - 16px))',
                        maxWidth: 'calc(100vw - 16px)',
                    },
                },
                listbox: {sx: {maxHeight: 'min(70dvh, 30rem)'}},
            }}
            onBlur={() => {
                if (compact) close()
            }}
            renderGroup={params => (
                <li key={params.key}>
                    {params.group !== 'retry' && (
                        <ListSubheader component={'div'} sx={{lineHeight: '32px'}}>
                            {t(GROUP_LABEL_KEYS[params.group as QuickJumpGroup])}
                        </ListSubheader>
                    )}
                    <Box component={'ul'} sx={{p: 0}}>
                        {params.children}
                    </Box>
                </li>
            )}
            renderOption={(props, option) => {
                const {key, ...rest} = props
                return (
                    <Box
                        component={'li'}
                        key={key}
                        {...rest}
                        sx={{
                            gap: {xs: 1, sm: 1.5},
                            '&&': {minHeight: 44},
                            overflowWrap: 'anywhere',
                            cursor: 'pointer',
                        }}>
                        <OptionIcon option={option} />
                        <Box sx={{minWidth: 0, display: 'grid', gap: 0.25}}>
                            <Typography variant={'body2'}>
                                {option.kind === 'competition' ? (
                                    <>
                                        <Box component={'span'} sx={{fontWeight: 600}}>
                                            {(option.teamsLabel || option.roundsLabel) &&
                                                (option.teamsLabel ?? option.roundsLabel) + ' · '}
                                            {option.identifier}
                                        </Box>
                                        {option.shortName && ` · ${option.shortName}`}
                                    </>
                                ) : (
                                    option.label
                                )}
                            </Typography>
                            {option.kind === 'competition' && (
                                <Typography variant={'caption'} color={'text.secondary'}>
                                    {option.name}
                                </Typography>
                            )}
                            {option.kind === 'setting' && (
                                <Typography variant={'caption'} color={'text.secondary'}>
                                    {option.place}
                                </Typography>
                            )}
                            {option.kind === 'event' && (
                                <Typography variant={'caption'} color={'text.secondary'}>
                                    {formatEventDateRange(
                                        option.firstEventDay,
                                        option.lastEventDay,
                                        i18n.language,
                                    )}
                                </Typography>
                            )}
                        </Box>
                    </Box>
                )
            }}
            renderInput={params => (
                <TextField
                    {...params}
                    inputRef={inputRef}
                    placeholder={
                        open && roundsLabel
                            ? t(teamsLabel ? 'quickJump.actionsHint' : 'quickJump.roundsHint')
                            : teamsLabel && open
                              ? t('quickJump.teamsHint')
                              : t('quickJump.placeholder')
                    }
                    slotProps={{
                        htmlInput: {
                            ...params.inputProps,
                            'aria-label': t('quickJump.label'),
                            'aria-keyshortcuts': '/',
                        },
                        input: {
                            ...params.InputProps,
                            startAdornment: (
                                <InputAdornment position={'start'}>
                                    <Search fontSize={'small'} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                <>
                                    {loading && <CircularProgress color={'inherit'} size={16} />}
                                    {compact ? (
                                        <IconButton
                                            size={'small'}
                                            aria-label={t('quickJump.close')}
                                            onMouseDown={e => e.preventDefault()}
                                            onClick={close}
                                            sx={{cursor: 'pointer', width: 44, height: 44}}>
                                            <Close fontSize={'small'} />
                                        </IconButton>
                                    ) : (
                                        params.InputProps.endAdornment
                                    )}
                                </>
                            ),
                        },
                    }}
                />
            )}
        />
    )

    if (!compact) return field

    return (
        <>
            <Tooltip title={t('quickJump.open')}>
                <IconButton
                    aria-label={t('quickJump.open')}
                    aria-expanded={expanded}
                    aria-controls={expanded ? INPUT_ID : undefined}
                    onClick={() => {
                        setExpanded(true)
                        focusInput()
                    }}
                    sx={{cursor: 'pointer', width: 44, height: 44}}>
                    <Search />
                </IconButton>
            </Tooltip>
            {expanded && (
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        zIndex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        px: 1,
                        bgcolor: 'background.paper',
                    }}>
                    {field}
                </Box>
            )}
        </>
    )
}

const OptionIcon = ({option}: {option: Option}) => {
    const sx = {color: 'text.secondary', fontSize: 20, flexShrink: 0}
    if (option.kind === 'retry') return <Refresh sx={sx} />
    if (option.kind === 'help') return <HelpOutline sx={sx} />
    if (quickJumpWorkplace(option) !== null) return <WorkplaceWindowIcon sx={sx} />
    if (option.kind === 'section') {
        const Icon = EVENT_APPS.flatMap(app => app.areas).find(
            area => area.id === option.section.split('.')[0],
        )?.icon
        return Icon ? <Icon sx={sx} /> : null
    }
    if (option.kind === 'competition') return <EmojiEventsOutlined sx={sx} />
    if (option.kind === 'setting') return <SettingsOutlined sx={sx} />
    return <EventIcon sx={sx} />
}

export default QuickJump
