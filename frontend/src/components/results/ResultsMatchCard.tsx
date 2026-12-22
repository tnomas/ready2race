import {LatestMatchResultInfo, LiveMatchInfo, RunningMatchInfo} from '@api/types.gen.ts'
import {Box, Card, CardActionArea, CardContent, Chip, Stack, Typography} from '@mui/material'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {MatchChip} from '@components/event/match/matchStatusChip.ts'
import {ChevronRight, EmojiEventsOutlined} from '@mui/icons-material'
import {cardWinners, clubsOnCard, startTimeLabel} from './publicMatchLogic.ts'
import {primaryTextColor} from '../../theme/themeColors.ts'
import StatusChip from '@components/event/match/StatusChip.tsx'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

export type ResultsMatchInfo = LatestMatchResultInfo | RunningMatchInfo | LiveMatchInfo

type Props<M extends ResultsMatchInfo> = {
    match: M
    selectMatch: (match: M) => void
    competition?: {
        competitionName: string
        competitionCategory?: string
    }
    /** Der Zustand des Laufs, wo die Ansicht ihn kennt. Null oder fehlend heißt: kein Chip. */
    statusChip?: MatchChip | null
    /**
     * Der zweite, leise Chip unter dem Zustand: „1 abgemeldet". Bewusst getrennt vom
     * [statusChip] - eine Abmeldung ist eine Aussage über die Besetzung, keine über den Zustand
     * des Laufs (siehe `matchStatusChip.deregisteredChip`).
     */
    secondaryChip?: MatchChip | null
    /**
     * Ein Lauf, hinter dem kein Dialog steht: abgesagt, wartende Runde, Programmpunkt. Die Karte
     * bleibt sichtbar, verliert aber ihre Klickfläche — ein Dialog hätte dort nichts zu zeigen.
     */
    disabled?: boolean
    /**
     * Eine zurückgenommene Zusatzzeile unter dem Karteninhalt, z.B. der Hinweis auf eine noch
     * nicht erzeugte Runde. Fehlt sie, ändert sich an der Karte nichts.
     */
    note?: string
    /**
     * Der Lauf ist abgesagt: Runde und Laufname bekommen zusätzlich zur Abblendung der ganzen
     * Karte (siehe [disabled]) eine Durchstreichung, so wie `AthleteBoardMatchCard` es für
     * denselben Fall tut. Eigene, schmalere Eigenschaft statt Wiederverwendung von [disabled]:
     * eine wartende Runde oder ein Programmpunkt sind ebenfalls `disabled`, aber nicht abgesagt
     * und sollen deshalb nicht durchgestrichen werden.
     */
    cancelled?: boolean
    /**
     * Die Vereine des Laufs als zurückgenommene Zeile – für die Live-Liste, in der Zuschauer
     * nach „ihrem“ Boot suchen. Auf Ergebnis-Karten steht stattdessen der Sieger.
     */
    showClubs?: boolean
}

/** Höchstens so viele Sieger-Zeilen trägt eine Karte; der Rest wird gezählt. */
const MAX_WINNER_LINES = 2

/**
 * Die Karte eines Laufs auf der öffentlichen Ergebnisseite (Reiter „Ergebnisse" und „Live").
 *
 * Mobil-Umbau 13.08.2026: Der Wettkampfname stand vorher komplett in einem Chip — ein Chip
 * bricht nie um, auf 375 px Breite liefen „Coastal Frauen Doppelvierer mit Steuerfrau/mann
 * (Beach Sprint International)" deshalb rechts aus der Karte und der Rest verschwand. Jetzt ist
 * der Name normaler, umbrechender Text; nur die kurze Wertungskategorie bleibt ein Chip. Die
 * rechte Spalte (Zustand + Startzeit) darf unter den Namen rutschen statt ihn zusammenzudrücken,
 * und ein Laufname, der ohnehin nur die Runde wiederholt („Zeitfahren"/„Zeitfahren"), wird nicht
 * doppelt gezeigt.
 */
const ResultsMatchCard = <M extends ResultsMatchInfo>({
    match,
    selectMatch,
    competition,
    statusChip,
    secondaryChip,
    disabled = false,
    note,
    cancelled = false,
    showClubs = false,
}: Props<M>) => {
    const {t, i18n} = useTranslation()

    const strikethrough = cancelled ? {textDecoration: 'line-through'} : undefined
    // "Zeitfahren" als Runde und "Zeitfahren" als Laufname: einmal reicht.
    const matchName = match.matchName !== match.roundName ? match.matchName : undefined

    /*
        Der Vorbehalt am veröffentlichten Ergebnis: Steht die Veranstaltung auf RESULTS_COMPLETE,
        gehen Plätze und Zeiten eines strittigen Laufs bewusst schon raus (Abschnitt 8 der Spec) —
        aber nur, weil sie sichtbar als vorläufig ausgewiesen sind. Genau diese Seite ist der Ort,
        an dem das passieren muss.

        Das Feld gibt es nur an LatestMatchResultInfo, nicht an den beiden Live-DTOs, die diese
        Karte ebenfalls trägt; der `in`-Test ist die Verengung auf den Ergebnis-Fall. Gemalt wird er
        als dritter StatusChip in derselben Spalte wie Zustand und Abmeldung — die Karte hat für
        kleine Zustandsmarker genau diesen einen Platz.
    */
    const provisional = 'clarification' in match && match.clarification === true
    // Beendet, aber noch nicht freigegeben (ADR-0122): ohne Werte, deshalb nicht zum Öffnen.
    const pending = 'resultPending' in match && match.resultPending === true
    const inactive = disabled || pending

    const roundLine = roundMatchLabel(match.roundName, matchName)

    // Wer gewonnen hat, steht schon auf der Karte – nur bei einem Ergebnis, das Werte trägt.
    const winners = 'updatedAt' in match && !pending ? cardWinners(match.teams) : []
    const clubs = showClubs ? clubsOnCard(match.teams) : {names: [], more: 0}
    const startTime = match.startTime ? new Date(match.startTime) : null

    const content = (
        <CardContent sx={{px: {xs: 2, sm: 2.5}, py: 1.75, '&:last-child': {pb: 1.75}}}>
            {/* Telefon: Zustand in einer eigenen Zeile über dem Namen, damit der Name die ganze
                Breite behält; ab sm rechts neben dem Namen. */}
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                        xs: 'minmax(0, 1fr) auto',
                        sm: 'minmax(0, 1fr) auto auto',
                    },
                    alignItems: 'start',
                    columnGap: 1.5,
                }}>
                <Box sx={{minWidth: 0, gridRow: {xs: 2, sm: 1}, gridColumn: 1}}>
                    {competition && (
                        <Stack
                            direction={'row'}
                            spacing={1}
                            sx={{alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5, mb: 0.25}}>
                            <Typography
                                sx={{
                                    fontWeight: 600,
                                    minWidth: 0,
                                    overflowWrap: 'anywhere',
                                    color: theme => primaryTextColor(theme),
                                }}>
                                {competition.competitionName}
                            </Typography>
                            {competition.competitionCategory && (
                                <Chip
                                    variant={'outlined'}
                                    color={'primary'}
                                    size={'small'}
                                    label={competition.competitionCategory}
                                />
                            )}
                        </Stack>
                    )}
                    {roundLine && (
                        <Typography
                            sx={{
                                ...strikethrough,
                                fontWeight: competition ? 400 : 600,
                                overflowWrap: 'anywhere',
                            }}>
                            {roundLine}
                        </Typography>
                    )}
                    {startTime && (
                        <Typography
                            variant={'body2'}
                            color={'text.secondary'}
                            sx={{fontVariantNumeric: 'tabular-nums', mt: 0.25}}>
                            {startTimeLabel(
                                startTime,
                                new Date(),
                                i18n.language,
                                format(startTime, t('format.time')),
                            )}
                        </Typography>
                    )}
                    {clubs.names.length > 0 && (
                        <Typography
                            variant={'body2'}
                            color={'text.secondary'}
                            sx={{overflowWrap: 'anywhere', mt: 0.25}}>
                            {clubs.names.join(', ')}
                            {clubs.more > 0 &&
                                ` ${t('results.card.moreClubs', {count: clubs.more})}`}
                        </Typography>
                    )}
                    {winners.length > 0 && (
                        <Stack spacing={0.25} sx={{mt: 0.75}}>
                            {winners.slice(0, MAX_WINNER_LINES).map((winner, index) => (
                                <Stack
                                    key={index}
                                    direction={'row'}
                                    spacing={0.75}
                                    sx={{alignItems: 'flex-start'}}>
                                    <EmojiEventsOutlined
                                        titleAccess={t('results.card.winner')}
                                        sx={{
                                            fontSize: 18,
                                            mt: '2px',
                                            flexShrink: 0,
                                            color: theme => primaryTextColor(theme),
                                        }}
                                    />
                                    <Typography variant={'body2'} sx={{overflowWrap: 'anywhere'}}>
                                        {winner.category && (
                                            <Box component={'span'} sx={{color: 'text.secondary'}}>
                                                {winner.category}:{' '}
                                            </Box>
                                        )}
                                        <Box component={'span'} sx={{fontWeight: 600}}>
                                            {winner.club}
                                        </Box>
                                        {winner.time && (
                                            <Box
                                                component={'span'}
                                                sx={{
                                                    color: 'text.secondary',
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}>
                                                {' · '}
                                                {winner.time}
                                            </Box>
                                        )}
                                    </Typography>
                                </Stack>
                            ))}
                            {winners.length > MAX_WINNER_LINES && (
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {t('results.card.moreWinners', {
                                        count: winners.length - MAX_WINNER_LINES,
                                    })}
                                </Typography>
                            )}
                        </Stack>
                    )}
                    {note && (
                        <Typography
                            variant={'body2'}
                            color={'text.secondary'}
                            fontStyle={'italic'}
                            sx={{mt: 0.25}}>
                            {note}
                        </Typography>
                    )}
                </Box>
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: {xs: 'row', sm: 'column'},
                        flexWrap: 'wrap',
                        alignItems: {xs: 'center', sm: 'flex-end'},
                        gap: 0.5,
                        gridRow: 1,
                        gridColumn: {xs: 1, sm: 2},
                        mb: {xs: 0.75, sm: 0},
                        '&:empty': {display: 'none'},
                    }}>
                    <StatusChip chip={statusChip ?? null} />
                    <StatusChip chip={secondaryChip ?? null} />
                    <StatusChip
                        chip={
                            pending ? {labelKey: 'results.resultPending', color: 'default'} : null
                        }
                    />
                    <StatusChip
                        chip={
                            provisional
                                ? {
                                      labelKey: 'event.match.status.provisional',
                                      color: 'warning',
                                  }
                                : null
                        }
                    />
                </Box>
                {!inactive && (
                    <ChevronRight
                        aria-hidden
                        sx={{
                            color: 'text.secondary',
                            alignSelf: 'center',
                            gridColumn: {xs: 2, sm: 3},
                            gridRow: {xs: '1 / span 2', sm: 1},
                        }}
                    />
                )}
            </Box>
        </CardContent>
    )

    return (
        <Card sx={{flex: 1, width: 1, ...(disabled && {opacity: 0.6})}} key={match.matchId}>
            {inactive ? (
                content
            ) : (
                <CardActionArea onClick={() => selectMatch(match)} sx={{cursor: 'pointer'}}>
                    {content}
                </CardActionArea>
            )}
        </Card>
    )
}

export default ResultsMatchCard
