import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    Box,
    Button,
    Divider,
    Drawer,
    IconButton,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material'
import {Close, HelpOutline, ArrowBack, ChevronRight, OpenInNew} from '@mui/icons-material'
import {useLocation, useParams} from '@tanstack/react-router'
import {ButtonLink} from '@components/ui'
import {contextTopic, matches, Topic, topics} from './helpLogic'

export function HelpButton() {
    const {t} = useTranslation()
    const [open, setOpen] = useState(false)
    const location = useLocation()
    const topic = contextTopic(location.pathname, (location.search as {tab?: unknown}).tab)
    return (
        <>
            <Tooltip title={t('help.title')}>
                <IconButton
                    aria-label={t('help.title')}
                    color="inherit"
                    onClick={() => setOpen(true)}>
                    <HelpOutline />
                </IconButton>
            </Tooltip>
            <Drawer
                anchor="right"
                open={open}
                onClose={() => setOpen(false)}
                PaperProps={{sx: {width: 'min(440px,100vw)'}}}>
                <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{px: 2, py: 1, borderBottom: 1, borderColor: 'divider'}}>
                    <Typography variant="h6">{t('help.title')}</Typography>
                    <IconButton aria-label={t('help.close')} onClick={() => setOpen(false)}>
                        <Close />
                    </IconButton>
                </Stack>
                {open && <Reader initial={topic} drawer />}
            </Drawer>
        </>
    )
}

export function HelpPage() {
    const {topic} = useParams({from: '/main-layout/help/$topic'})
    return (
        <Box
            sx={{
                width: '100%',
                maxWidth: 820,
                mx: 'auto',
                bgcolor: 'background.paper',
                borderRadius: 2,
            }}>
            <Reader key={topic} initial={topics.find(id => id === topic)} />
        </Box>
    )
}

function Reader({initial, drawer}: {initial?: Topic; drawer?: boolean}) {
    const {t} = useTranslation()
    const [query, search] = useState('')
    const [current, select] = useState(initial)
    const articles = topics.map(topic => ({
        topic,
        title: t(`help.${topic}.title`),
        body: t(`help.${topic}.body`),
    }))
    const article = !query.trim() && articles.find(a => a.topic === current)
    const found = matches(articles, query)
    return (
        <Stack spacing={2} sx={{p: {xs: 2, sm: 3}}}>
            <TextField
                type="search"
                label={t('help.find')}
                value={query}
                onChange={e => search(e.target.value)}
            />
            <ButtonLink variant="outlined" to="/help/practice" target="_blank">
                {t('practice.title')}
            </ButtonLink>
            {article ? (
                <Stack spacing={2}>
                    <Button
                        sx={{alignSelf: 'start'}}
                        startIcon={<ArrowBack />}
                        onClick={() => select(undefined)}>
                        {t('help.all')}
                    </Button>
                    <Typography variant="h2" component="h1">
                        {article.title}
                    </Typography>
                    <Box
                        component="ol"
                        sx={{
                            pl: 3,
                            m: 0,
                            '& li': {mb: 1.5, pl: 0.75},
                            '& li::marker': {color: 'primaryText', fontWeight: 700},
                        }}>
                        {article.body.split('\n').map(line => (
                            <li key={line}>{line}</li>
                        ))}
                    </Box>
                    {drawer && (
                        <ButtonLink
                            to="/help/$topic"
                            params={{topic: article.topic}}
                            target="_blank"
                            endIcon={<OpenInNew />}>
                            {t('help.open')}
                        </ButtonLink>
                    )}
                </Stack>
            ) : (
                <Stack divider={<Divider />}>
                    {found.length === 0 && <Typography role="status">{t('help.empty')}</Typography>}
                    {(found.length ? found : articles.filter(a => a.topic === 'glossary')).map(
                        a => {
                            const props = {
                                endIcon: <ChevronRight />,
                                sx: {justifyContent: 'space-between', py: 1.5, textAlign: 'left'},
                            } as const
                            return drawer ? (
                                <Button
                                    key={a.topic}
                                    {...props}
                                    onClick={() => {
                                        search('')
                                        select(a.topic)
                                    }}>
                                    {a.title}
                                </Button>
                            ) : (
                                <ButtonLink
                                    key={a.topic}
                                    {...props}
                                    to="/help/$topic"
                                    params={{topic: a.topic}}
                                    onClick={() => {
                                        search('')
                                        select(a.topic)
                                    }}>
                                    {a.title}
                                </ButtonLink>
                            )
                        },
                    )}
                </Stack>
            )}
        </Stack>
    )
}
