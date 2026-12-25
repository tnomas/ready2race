import {useState, useRef} from 'react'
import {quickJumpMatchRank} from '@utils/navigation/quickJump'
import Clear from '@mui/icons-material/Clear'
import {useFavourites} from './useFavourites'
import {useTranslation} from 'react-i18next'
import {
    Alert,
    Box,
    TextField,
    Button,
    IconButton,
    InputAdornment,
    Card,
    Chip,
    Divider,
    Stack,
    Typography,
} from '@mui/material'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import {EmptyState, LoadingState} from '@components/ui'
import {BoardProgramEntry} from '@api/types.gen.ts'
import {getPublicProgram} from '@api/sdk.gen.ts'
import {usePolledFetch} from '@utils/usePolledFetch.ts'
import {format} from 'date-fns'
import {programStateChip} from './programStateChip.ts'

type Props = {
    eventId: string
}

/**
 * Etwas gemächlicher als der Live-Tab (15 s): Der Zeitplan ändert sich nur, wenn Läufe starten,
 * enden oder verschoben werden — eine halbe Minute Verzug fällt hier nicht auf.
 */
const REFRESH_MS = 30_000

/**
 * Der Tab „Zeitplan" der öffentlichen Ergebnisanzeige: das ganze Tagesprogramm aus dem
 * Zeitplan — auch das bereits Gefahrene, im Unterschied zum Live-Tab, der nur Laufendes und
 * Anstehendes zeigt. Die Einträge kommen aus demselben Server-Bausatz wie die SCHEDULE-Boards
 * (`buildProgram`) und tragen bewusst weder Aufstellungen noch Ergebnisse.
 *
 * Gestaltet als kompakte Liste statt Karten: Besucher überfliegen das Programm wie einen
 * Aushang — Uhrzeit, Name, Zustand, auf schmalen Geräten mit Status unter dem Namen, gruppiert nach Tag.
 */
const ResultsProgram = ({eventId}: Props) => {
    const {t} = useTranslation()

    const {data, initialLoad, failed, lastUpdated} = usePolledFetch<BoardProgramEntry[]>(
        async signal => {
            const {data} = await getPublicProgram({signal, path: {eventId}})
            return data ?? null
        },
        REFRESH_MS,
        [eventId],
        // Push statt Takt (siehe eventChangePush.ts) — wie beim Live-Tab.
        eventId,
    )

    const [hideFinished, setHideFinished] = useState(false)
    const [query, setQuery] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const entries = data ?? []
    const matchesQuery = query.trim()
        ? entries.filter(
              row =>
                  quickJumpMatchRank(query, [
                      row.name,
                      row.competitionName,
                      row.competitionShortName,
                      row.roundName,
                      row.matchName,
                  ]) !== null,
          )
        : entries
    const found = hideFinished ? matchesQuery.filter(row => row.state !== 'FINISHED') : matchesQuery
    const {controls, hint, star, only, selected} = useFavourites(eventId, found)
    if (initialLoad) {
        return <LoadingState variant={'section'} />
    }

    if (data === null) {
        return <Alert severity={'warning'}>{t('results.program.loadFailed')}</Alert>
    }

    if (data.length === 0) {
        return (
            <Card>
                <EmptyState icon={<CalendarMonthOutlined />} title={t('results.program.empty')} />
            </Card>
        )
    }

    // Gruppierung nach Kalendertag: bei einer Regatta über mehrere Tage trennt eine
    // Tagesüberschrift die Blöcke. Einträge ohne Zeit sammeln sich hinten.
    const days = (only ? selected : found).reduce<
        {day: string | null; entries: BoardProgramEntry[]}[]
    >((groups, entry) => {
        const day = entry.startTime ? format(new Date(entry.startTime), 'yyyy-MM-dd') : null
        const last = groups[groups.length - 1]
        if (last && last.day === day) {
            last.entries.push(entry)
        } else {
            groups.push({day, entries: [entry]})
        }
        return groups
    }, [])

    const stateChip = (entry: BoardProgramEntry) => {
        const chip = programStateChip(entry.state, entry.name != null)
        if (chip === null) return null
        return (
            <Chip
                size={'small'}
                color={chip.color}
                variant={chip.variant}
                label={t(chip.labelKey)}
            />
        )
    }

    return (
        <Stack spacing={{xs: 1.5, sm: 2}}>
            {failed && lastUpdated && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('results.liveMatches.stale', {
                        time: format(lastUpdated, t('format.time')),
                    })}
                </Typography>
            )}
            <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center">
                <TextField
                    sx={{flex: '1 1 16rem', minWidth: 0}}
                    size="small"
                    inputRef={input}
                    label={t('liveFavourites.searchProgram')}
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                    slotProps={{
                        input: {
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
                {(hideFinished || entries.some(row => row.state === 'FINISHED')) && (
                    <Button
                        sx={{minHeight: 44, maxWidth: '100%', overflowWrap: 'anywhere'}}
                        aria-pressed={hideFinished}
                        variant={hideFinished ? 'contained' : 'outlined'}
                        onClick={() => setHideFinished(value => !value)}>
                        {t('liveFavourites.hideFinished')}
                    </Button>
                )}
                <Box sx={{maxWidth: '100%', '&:empty': {display: 'none'}}}>{controls}</Box>
            </Stack>
            {hint}
            {!found.length ? (
                <Alert severity="info" role="status">
                    {t(
                        matchesQuery.length
                            ? 'liveFavourites.allHidden'
                            : 'liveFavourites.noMatches',
                    )}
                </Alert>
            ) : (
                only &&
                !selected.length && (
                    <Alert severity="info">
                        {t(
                            query.trim() || hideFinished
                                ? 'liveFavourites.noFavouriteMatches'
                                : 'liveFavourites.emptyProgram',
                        )}
                    </Alert>
                )
            )}
            {days.map((group, groupIndex) => (
                <Box component={'section'} key={group.day ?? `ohne-tag-${groupIndex}`}>
                    {group.day && (
                        <Typography variant={'h2'} sx={{mb: 1.5}}>
                            {format(new Date(group.entries[0].startTime!), t('format.date'))}
                        </Typography>
                    )}
                    <Card>
                        {group.entries.map((entry, index) => (
                            <Box key={index}>
                                {index > 0 && <Divider />}
                                <Box
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: {
                                            xs: '3rem minmax(0,1fr) auto',
                                            sm: '3rem minmax(0,1fr) auto auto',
                                        },
                                        alignItems: 'center',
                                        columnGap: {xs: 1, sm: 2},
                                        py: 1.25,
                                        px: {xs: 2, sm: 2.5},
                                    }}>
                                    <Typography
                                        sx={{
                                            fontVariantNumeric: 'tabular-nums',
                                            flexShrink: 0,
                                            width: '3rem',
                                            fontWeight: 600,
                                        }}>
                                        {entry.startTime
                                            ? format(new Date(entry.startTime), t('format.time'))
                                            : '–'}
                                    </Typography>
                                    <Box sx={{minWidth: 0, overflowWrap: 'anywhere'}}>
                                        {entry.name != null ? (
                                            // Programmpunkt (Pause o.ä.): nur der Name, kursiv.
                                            <Typography fontStyle={'italic'}>
                                                {entry.name}
                                            </Typography>
                                        ) : (
                                            <>
                                                <Typography sx={{overflowWrap: 'anywhere'}}>
                                                    {entry.competitionName}
                                                </Typography>
                                                <Typography
                                                    variant={'body2'}
                                                    color={'text.secondary'}>
                                                    {[entry.roundName, entry.matchName]
                                                        .filter(
                                                            (part, i, parts) =>
                                                                part && part !== parts[i - 1],
                                                        )
                                                        .join(' · ')}
                                                </Typography>
                                            </>
                                        )}
                                    </Box>
                                    <Box
                                        sx={{
                                            gridColumn: {xs: '2 / -1', sm: '3'},
                                            gridRow: {xs: 2, sm: 1},
                                            '&:empty': {display: 'none'},
                                        }}>
                                        {stateChip(entry)}
                                    </Box>
                                    {entry.competitionId && entry.name == null && (
                                        <Box sx={{gridRow: 1, gridColumn: {xs: 3, sm: 4}}}>
                                            {star(entry)}
                                        </Box>
                                    )}
                                </Box>
                            </Box>
                        ))}
                    </Card>
                </Box>
            ))}
        </Stack>
    )
}

export default ResultsProgram
