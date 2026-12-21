import {useMemo, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Box, Button, Divider, Drawer, IconButton, Stack, Tooltip, Typography} from '@mui/material'
import {ArrowBack, ChevronRight, Close, HelpOutline, OpenInNew} from '@mui/icons-material'
import {useLocation} from '@tanstack/react-router'
import {ButtonLink, ErrorState, LoadingState} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {Entry, entryOf, GuideId, ROLES, Slug, slugOf} from './help/catalog.ts'
import {contextSlug} from './help/context.ts'
import type {HelpContent} from './help/content/types.ts'
import {searchHelp, SearchDoc} from './help/search.ts'
import {useHelp} from './help/useHelp.ts'
import {GuideCore, SearchField} from './help/HelpCenter.tsx'
import {entryHead, usePageHead} from './help/entryHead.ts'

/**
 * Das Fragezeichen der Kopfleiste: die kurze Hilfe zur Seite, auf der man steht (ADR-0136). Sie bleibt neben
 * der Arbeit offen, zeigt die passende Anleitung mit „Dorthin“ und führt für alles Weitere ins Hilfe-Zentrum.
 * Die Texte lädt sie erst beim Öffnen.
 */
export function HelpButton() {
    const {t} = useTranslation()
    const [open, setOpen] = useState(false)
    return (
        <>
            <Tooltip title={t('help.title')}>
                <IconButton
                    aria-label={t('help.title')}
                    color="inherit"
                    onClick={() => setOpen(true)}
                    sx={{cursor: 'pointer'}}>
                    <HelpOutline />
                </IconButton>
            </Tooltip>
            <Drawer
                anchor="right"
                open={open}
                onClose={() => setOpen(false)}
                PaperProps={{sx: {width: 'min(460px,100vw)'}}}>
                <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{px: 2, py: 1, borderBottom: 1, borderColor: 'divider'}}>
                    <Typography variant="h6" component="h2">
                        {t('help.title')}
                    </Typography>
                    <IconButton aria-label={t('help.close')} onClick={() => setOpen(false)}>
                        <Close />
                    </IconButton>
                </Stack>
                {open && <DrawerHelp onNavigate={() => setOpen(false)} />}
            </Drawer>
        </>
    )
}

function DrawerHelp({onNavigate}: {onNavigate: () => void}) {
    const {t} = useTranslation()
    const user = useUser()
    const location = useLocation()
    const help = useHelp()
    const context = useMemo(() => {
        const search = location.search as {tab?: unknown; setup?: unknown}
        return contextSlug(location.pathname, search, {
            loggedIn: user.loggedIn,
            clubView:
                user.loggedIn &&
                user.clubId !== undefined &&
                user.getPrivilegeScope('UPDATE', 'REGISTRATION') !== 'GLOBAL',
        })
    }, [location.pathname, location.search, user])
    const [picked, pick] = useState<Slug | null>(null)
    const [query, setQuery] = useState('')

    if (help.status === 'loading') return <LoadingState />
    if (help.status === 'error')
        return <ErrorState dense message={t('help.loadError')} onRetry={help.retry} />
    const {content, index} = help
    const searching = query.trim().length >= 2
    const found = searching ? searchHelp(index, query, content.synonyms).slice(0, 12) : []
    const entry = entryOf(picked ?? context)

    return (
        <Stack spacing={2} sx={{p: 2, overflowY: 'auto'}}>
            <SearchField value={query} onChange={setQuery} />
            {searching ? (
                <Results
                    docs={found}
                    onPick={doc => {
                        pick(doc.slug)
                        setQuery('')
                    }}
                />
            ) : (
                entry && (
                    <DrawerEntry
                        entry={entry}
                        content={content}
                        contextual={picked === null}
                        onBack={picked === null ? undefined : () => pick(null)}
                        onPick={pick}
                        onNavigate={onNavigate}
                    />
                )
            )}
            <Divider />
            <Stack spacing={1} alignItems="flex-start">
                <ButtonLink
                    to="/help/$topic"
                    params={{topic: 'trouble'}}
                    target="_blank"
                    endIcon={<OpenInNew />}>
                    {t('help.pages.trouble.title')}
                </ButtonLink>
                <ButtonLink to="/help" target="_blank" endIcon={<OpenInNew />}>
                    {t('help.center')}
                </ButtonLink>
            </Stack>
        </Stack>
    )
}

function Results({docs, onPick}: {docs: SearchDoc[]; onPick: (doc: SearchDoc) => void}) {
    const {t} = useTranslation()
    if (docs.length === 0) return <Typography role="status">{t('help.empty')}</Typography>
    return (
        <Stack divider={<Divider />}>
            {docs.map(doc => (
                <Button
                    key={doc.key}
                    onClick={() => onPick(doc)}
                    endIcon={<ChevronRight />}
                    sx={{justifyContent: 'space-between', textAlign: 'left', py: 1.25}}>
                    <Box>
                        <Box component="span" sx={{display: 'block'}}>
                            {doc.title}
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                            {t(`help.kind.${doc.kind}`)}
                        </Typography>
                    </Box>
                </Button>
            ))}
        </Stack>
    )
}

function GuideButtons({
    guides,
    content,
    onPick,
}: {
    guides: readonly GuideId[]
    content: HelpContent
    onPick: (slug: Slug) => void
}) {
    return (
        <Stack divider={<Divider />}>
            {guides.map(guide => (
                <Button
                    key={guide}
                    onClick={() => onPick(guide)}
                    endIcon={<ChevronRight />}
                    sx={{justifyContent: 'space-between', textAlign: 'left', py: 1.25}}>
                    {content.guides[guide].title}
                </Button>
            ))}
        </Stack>
    )
}

function DrawerEntry({
    entry,
    content,
    contextual,
    onBack,
    onPick,
    onNavigate,
}: {
    entry: Entry
    content: HelpContent
    contextual: boolean
    onBack?: () => void
    onPick: (slug: Slug) => void
    onNavigate: () => void
}) {
    const {t} = useTranslation()
    const pageHead = usePageHead()
    const head = entryHead(entry, content, pageHead)
    return (
        <Stack spacing={2}>
            {onBack && (
                <Button sx={{alignSelf: 'start'}} startIcon={<ArrowBack />} onClick={onBack}>
                    {t('help.context')}
                </Button>
            )}
            <Box>
                {contextual && (
                    <Typography variant="body2" color="text.secondary">
                        {t('help.context')}
                    </Typography>
                )}
                <Typography variant="h2" component="h3">
                    {head.title}
                </Typography>
                <Typography color="text.secondary" sx={{mt: 0.5}}>
                    {head.summary}
                </Typography>
            </Box>
            {/* Links im Eintrag führen aus der Seite heraus; die Schublade schließt dann. */}
            <Box onClick={e => (e.target as HTMLElement).closest('a') && onNavigate()}>
                {entry.kind === 'guide' ? (
                    <GuideCore id={entry.id} content={content} />
                ) : entry.kind === 'role' ? (
                    <GuideButtons
                        guides={ROLES[entry.id].guides}
                        content={content}
                        onPick={onPick}
                    />
                ) : null}
            </Box>
            <ButtonLink
                to="/help/$topic"
                params={{topic: slugOf(entry)}}
                target="_blank"
                variant="outlined"
                endIcon={<OpenInNew />}
                sx={{alignSelf: 'start'}}>
                {t('help.open')}
            </ButtonLink>
        </Stack>
    )
}
