import {Box, Button, IconButton, InputAdornment, TextField} from '@mui/material'
import {useFavourites} from './useFavourites'
import {useTranslation} from 'react-i18next'
import {Alert, Card, Stack, Typography} from '@mui/material'
import {CellTowerOutlined, Clear, Search, SearchOff} from '@mui/icons-material'
import {EmptyState, LoadingState, SectionHeader} from '@components/ui'
import {liveSections, matchesLiveQuery} from './publicMatchLogic.ts'
import ResultsMatchCard from '@components/results/ResultsMatchCard.tsx'
import {useRef, useState} from 'react'
import {LiveMatchesDto, LiveMatchInfo} from '@api/types.gen.ts'
import {getLiveMatches} from '@api/sdk.gen.ts'
import ResultsMatchDialog from '@components/results/ResultsMatchDialog.tsx'
import EventNoticeBanner from '@components/eventNotice/EventNoticeBanner.tsx'
import {deregisteredChip, matchStatusChip} from '@components/event/match/matchStatusChip.ts'
import {useNow} from '@components/event/match/useNow.ts'
import {usePolledFetch} from '@utils/usePolledFetch.ts'
import {format} from 'date-fns'

type Props = {
    eventId: string
    /** Wechsel auf den Ergebnis-Reiter – der nächste Schritt, wenn kein Lauf mehr ansteht. */
    onShowResults?: () => void
    /** Wechsel auf den Zeitplan; fehlt, wenn die Veranstaltung keinen hat. */
    onShowSchedule?: () => void
}

const MATCHES_LIMIT = 100
/**
 * Dieselbe Größenordnung wie die Athleten-Anzeige. Der Endpoint sitzt hinter dem
 * `publicInfo`-Rate-Limit, und ein Zustandswechsel darf am Ufer ruhig eine Viertelminute brauchen.
 */
const REFRESH_MS = 15_000

/**
 * Der Tab „Live" der öffentlichen Ergebnisanzeige: was gerade läuft UND was als nächstes dran ist.
 *
 * Bis zum 09.08.2026 zeigte er ausschließlich aktivierte Läufe, ohne Zustand und ohne
 * Nachladen — ein Lauf, der gleich dran war, stand nirgends, „In Vorbereitung" und „Läuft" sahen
 * gleich aus, und wer den Wechsel sehen wollte, musste die Seite neu laden.
 *
 * Der Zustand kommt fertig vom Server (`match.status`) und wird hier ausschließlich durch
 * `matchStatusChip` in einen Chip übersetzt — dieselbe Entscheidung, dieselben Wörter und dieselben
 * Farben wie auf der Durchführungsseite, im Zeitplan und im Schiedsrichter-Dashboard.
 */
const LiveList = ({eventId, onShowResults, onShowSchedule}: Props) => {
    const {t} = useTranslation()
    // Eigene Uhr für die verstrichenen Minuten auf dem Chip: so zählt „Läuft · 4 min" zwischen
    // zwei Abrufen weiter, statt eine Viertelminute lang stillzustehen.
    const now = useNow()

    // Seit dem Hinweisbanner ist die Antwort ein Umschlag (LiveMatchesDto) statt eines nackten
    // Arrays: die Läufe stehen in `matches`, daneben der veranstaltungsweite Hinweis.
    const {data, lastUpdated, initialLoad, failed} = usePolledFetch<LiveMatchesDto>(
        async signal => {
            const {data} = await getLiveMatches({
                signal,
                path: {eventId},
                query: {limit: MATCHES_LIMIT},
            })
            return data ?? null
        },
        REFRESH_MS,
        [eventId],
        // Push statt Takt (siehe eventChangePush.ts): Zustandswechsel erscheinen sofort, der
        // Takt wird zum Sicherheitsnetz gestreckt — das publicInfo-Rate-Limit sieht dadurch
        // weniger Abrufe, nie mehr.
        eventId,
    )

    const [query, setQuery] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const all = data?.matches ?? []
    const matches = all.filter(match => matchesLiveQuery(match, query))
    const {controls, hint, star, only, selected, reset} = useFavourites(eventId, matches)
    const [dialogOpen, setDialogOpen] = useState(false)
    const [matchSelected, setMatchSelected] = useState<LiveMatchInfo | null>(null)
    const onClickMatch = (match: LiveMatchInfo) => {
        setDialogOpen(true)
        setMatchSelected(match)
    }
    const closeDialog = () => {
        setDialogOpen(false)
        setMatchSelected(null)
    }

    const renderMatch = (match: LiveMatchInfo) => (
        <Box
            key={match.matchId}
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                '& > .MuiCard-root': {minWidth: 0},
            }}>
            <ResultsMatchCard
                match={match}
                selectMatch={onClickMatch}
                showClubs
                // Ein Programmpunkt (FREE-Platzhalter, z.B. "Mittagspause") ist
                // kein Lauf und hat keinen Laufzustand - er bekommt deshalb
                // keinen Chip. Sonst zeigt matchStatusChip nach Ablauf seiner
                // Slot-Zeit fälschlich "Überfällig", obwohl eine Pause nie
                // überfällig sein kann.
                statusChip={
                    match.name != null
                        ? undefined
                        : matchStatusChip(match.status, match.startTime, now)
                }
                // Auch die öffentliche Liste weist Abmeldungen aus - und zwar
                // als eigenen, leisen Chip, damit sie nicht wie eine Wertung
                // aussieht.
                secondaryChip={match.name != null ? undefined : deregisteredChip(match.status)}
                // Abgesagt, wartende Runde oder Programmpunkt: hinter der
                // Karte steht keine Aufstellung, die ein Dialog zeigen könnte.
                disabled={
                    match.cancelled === true || match.pendingRound === true || match.name != null
                }
                // Nur ein abgesagter Lauf wird durchgestrichen - eine wartende
                // Runde oder ein Programmpunkt sind zwar auch `disabled`, aber
                // nicht abgesagt.
                cancelled={match.cancelled === true}
                // Wartende Runde: statt einer (nicht vorhandenen)
                // Mannschaftsliste steht hier der Hinweis darauf.
                note={
                    match.pendingRound === true ? t('results.liveMatches.pendingRound') : undefined
                }
                competition={{
                    competitionName: match.name ?? match.competitionName,
                    competitionCategory: match.categoryName ?? undefined,
                }}
            />
            {star(match)}
        </Box>
    )

    return (
        <>
            <Stack spacing={1.5}>
                {initialLoad ? (
                    <LoadingState variant={'section'} />
                ) : data === null ? (
                    // Vor dem ersten Erfolg gescheitert: „konnte nicht geladen werden" ist etwas
                    // anderes als „kein Lauf angesetzt", und der Unterschied ist der ganze Grund
                    // für `initialLoad`.
                    <Alert severity={'warning'}>{t('results.liveMatches.loadFailed')}</Alert>
                ) : (
                    <>
                        {/* Der veranstaltungsweite Hinweis (z.B. Wetterwarnung), eingebettet in
                            der ohnehin gepollten Antwort — er erscheint und verschwindet also
                            ohne Neuladen. */}
                        <EventNoticeBanner notice={data.notice} />
                        {/* Der letzte gute Stand bleibt stehen, wenn ein Abruf scheitert - eine
                            leere Seite nach einem Funkloch wäre der schlechteste Ausgang. Die
                            Zeile sagt, wie alt das Gezeigte ist. */}
                        {failed && lastUpdated && (
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {t('results.liveMatches.stale', {
                                    time: format(lastUpdated, t('format.time')),
                                })}
                            </Typography>
                        )}
                        {all.length > 0 && (
                            <Stack
                                direction={{xs: 'column', sm: 'row'}}
                                gap={1}
                                alignItems={{xs: 'stretch', sm: 'center'}}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="search"
                                    inputRef={input}
                                    placeholder={t('results.liveMatches.search')}
                                    value={query}
                                    onChange={event => setQuery(event.target.value)}
                                    slotProps={{
                                        htmlInput: {'aria-label': t('results.liveMatches.search')},
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <Search aria-hidden />
                                                </InputAdornment>
                                            ),
                                            endAdornment: query && (
                                                <InputAdornment position="end">
                                                    <IconButton
                                                        aria-label={t('liveFavourites.clearSearch')}
                                                        onClick={() => {
                                                            setQuery('')
                                                            input.current?.focus()
                                                        }}>
                                                        <Clear />
                                                    </IconButton>
                                                </InputAdornment>
                                            ),
                                        },
                                    }}
                                />
                                <Box sx={{flexShrink: 0, '&:empty': {display: 'none'}}}>
                                    {controls}
                                </Box>
                            </Stack>
                        )}
                        {hint}
                        {all.length === 0 ? (
                            <Card>
                                <EmptyState
                                    icon={<CellTowerOutlined />}
                                    title={t('results.liveMatches.noMatches')}
                                    description={t('results.liveMatches.noMatchesHint')}
                                    action={
                                        <Stack
                                            direction={'row'}
                                            gap={1}
                                            flexWrap={'wrap'}
                                            justifyContent={'center'}>
                                            {onShowResults && (
                                                <Button
                                                    variant={'contained'}
                                                    onClick={onShowResults}>
                                                    {t('results.liveMatches.toResults')}
                                                </Button>
                                            )}
                                            {onShowSchedule && (
                                                <Button
                                                    variant={'outlined'}
                                                    onClick={onShowSchedule}>
                                                    {t('results.liveMatches.toSchedule')}
                                                </Button>
                                            )}
                                        </Stack>
                                    }
                                />
                            </Card>
                        ) : matches.length === 0 ? (
                            <Card>
                                <EmptyState
                                    icon={<SearchOff />}
                                    title={t('results.liveMatches.searchEmpty', {query})}
                                    description={t('results.liveMatches.searchEmptyHint')}
                                    action={
                                        <Button
                                            variant={'outlined'}
                                            onClick={() => {
                                                setQuery('')
                                                input.current?.focus()
                                            }}>
                                            {t('results.liveMatches.searchReset')}
                                        </Button>
                                    }
                                />
                            </Card>
                        ) : only && !selected.length ? (
                            <Alert
                                severity="info"
                                action={
                                    <Button onClick={reset}>{t('liveFavourites.reset')}</Button>
                                }>
                                {t('liveFavourites.empty')}
                            </Alert>
                        ) : (
                            (
                                [
                                    ['now', t('results.liveMatches.sectionNow')],
                                    ['next', t('results.liveMatches.sectionNext')],
                                ] as const
                            ).map(([key, title]) => {
                                const entries = liveSections(only ? selected : matches)[key]
                                if (entries.length === 0) return null
                                return (
                                    <Box component={'section'} key={key} sx={{pt: 0.5}}>
                                        <SectionHeader title={title} />
                                        <Stack spacing={1.5}>{entries.map(renderMatch)}</Stack>
                                    </Box>
                                )
                            })
                        )}
                    </>
                )}
            </Stack>
            <ResultsMatchDialog
                match={matchSelected}
                dialogOpen={dialogOpen}
                closeDialog={closeDialog}
            />
        </>
    )
}
export default function ResultsLiveMatches(props: Props) {
    return <LiveList key={props.eventId} {...props} />
}
