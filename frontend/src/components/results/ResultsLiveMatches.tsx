import {Box, Button, IconButton} from '@mui/material'
import {Star, StarBorder} from '@mui/icons-material'
import {browserStore} from '@utils/navigation/lastEvent'
import {liveFavourites, favouriteMatches} from './liveFavourites'
import {useTranslation} from 'react-i18next'
import {Alert, Card, Stack, Typography} from '@mui/material'
import {CellTowerOutlined} from '@mui/icons-material'
import {EmptyState, LoadingState} from '@components/ui'
import ResultsMatchCard from '@components/results/ResultsMatchCard.tsx'
import {useState} from 'react'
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
const LiveList = ({eventId}: Props) => {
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

    const store = liveFavourites(eventId, browserStore())
    const [ids, setIds] = useState(store.read)
    const [only, setOnly] = useState(false)
    const [storageFailed, setStorageFailed] = useState(false)
    const toggle = (id: string) => {
        const next = new Set(ids)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        setIds(next)
        if (!next.size) setOnly(false)
        setStorageFailed(!store.write(next))
    }
    const matches = data?.matches ?? []
    const selected = favouriteMatches(matches, ids)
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
                        {storageFailed && (
                            <Alert severity="warning">{t('liveFavourites.storage')}</Alert>
                        )}
                        {ids.size > 0 && (
                            <Button
                                sx={{alignSelf: 'flex-start', minHeight: 44}}
                                variant={only ? 'contained' : 'outlined'}
                                aria-pressed={only}
                                onClick={() => setOnly(!only)}
                                startIcon={<Star />}>
                                {t('liveFavourites.title')} ({selected.length})
                            </Button>
                        )}
                        {only && !selected.length ? (
                            <Alert
                                severity="info"
                                action={
                                    <Button onClick={() => setOnly(false)}>
                                        {t('liveFavourites.reset')}
                                    </Button>
                                }>
                                {t('liveFavourites.empty')}
                            </Alert>
                        ) : data.matches.length === 0 ? (
                            <Card>
                                <EmptyState
                                    icon={<CellTowerOutlined />}
                                    title={t('results.liveMatches.noMatches')}
                                />
                            </Card>
                        ) : (
                            (only ? selected : matches).map(match => (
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
                                        // Ein Programmpunkt (FREE-Platzhalter, z.B. "Mittagspause") ist
                                        // kein Lauf und hat keinen Laufzustand - er bekommt deshalb
                                        // keinen Chip. Sonst zeigt matchStatusChip nach Ablauf seiner
                                        // Slot-Zeit fälschlich "Überfällig", obwohl eine Pause nie
                                        // überfällig sein kann.
                                        statusChip={
                                            match.name != null
                                                ? undefined
                                                : matchStatusChip(
                                                      match.status,
                                                      match.startTime,
                                                      now,
                                                  )
                                        }
                                        // Auch die öffentliche Liste weist Abmeldungen aus - und zwar
                                        // als eigenen, leisen Chip, damit sie nicht wie eine Wertung
                                        // aussieht.
                                        secondaryChip={
                                            match.name != null
                                                ? undefined
                                                : deregisteredChip(match.status)
                                        }
                                        // Abgesagt, wartende Runde oder Programmpunkt: hinter der
                                        // Karte steht keine Aufstellung, die ein Dialog zeigen könnte.
                                        disabled={
                                            match.cancelled === true ||
                                            match.pendingRound === true ||
                                            match.name != null
                                        }
                                        // Nur ein abgesagter Lauf wird durchgestrichen - eine wartende
                                        // Runde oder ein Programmpunkt sind zwar auch `disabled`, aber
                                        // nicht abgesagt.
                                        cancelled={match.cancelled === true}
                                        // Wartende Runde: statt einer (nicht vorhandenen)
                                        // Mannschaftsliste steht hier der Hinweis darauf.
                                        note={
                                            match.pendingRound === true
                                                ? t('results.liveMatches.pendingRound')
                                                : undefined
                                        }
                                        competition={{
                                            competitionName: match.name ?? match.competitionName,
                                            competitionCategory: match.categoryName ?? undefined,
                                        }}
                                    />
                                    {match.competitionId && match.name == null && (
                                        <IconButton
                                            sx={{width: 44, height: 44}}
                                            color={
                                                ids.has(match.competitionId) ? 'primary' : 'default'
                                            }
                                            aria-pressed={ids.has(match.competitionId)}
                                            aria-label={t('liveFavourites.star', {
                                                name: match.competitionName,
                                            })}
                                            onClick={() => toggle(match.competitionId!)}>
                                            {ids.has(match.competitionId) ? (
                                                <Star />
                                            ) : (
                                                <StarBorder />
                                            )}
                                        </IconButton>
                                    )}
                                </Box>
                            ))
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
export default function ResultsLiveMatches({eventId}: Props) {
    return <LiveList key={eventId} eventId={eventId} />
}
