import {useMemo} from 'react'
import {Box, Stack, Typography} from '@mui/material'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {getLatestMatchResults, getParticipantsForEvent, getUpcomingMatches} from '@api/sdk.gen.ts'
import {ButtonLink} from '@components/ui'
import {useFetch} from '@utils/hooks.ts'
import {formatPlaceOrdinal} from '@utils/placeOrdinal.ts'
import {clubResults, clubStarts, RaceDayStage} from './clubRaceDayLogic.ts'

const MAX_ROWS = 6

type Props = {
    eventId: string
    stage: Exclude<RaceDayStage, 'far'>
}

/**
 * „Am Renntag“ auf der Karte „Meine Meldung“: die nächsten Starts der eigenen Boote mit Zeit und
 * Startnummer und ihre jüngsten Ergebnisse. Vorher musste ein Verein seine Boote im öffentlichen
 * Zeitplan unter allen Läufen selbst heraussuchen.
 */
const ClubRaceDay = ({eventId, stage}: Props) => {
    const {t} = useTranslation()

    const {data: people} = useFetch(
        signal => getParticipantsForEvent({signal, path: {eventId}, query: {limit: 1000}}),
        {deps: [eventId]},
    )
    const {data: upcoming} = useFetch(
        signal => getUpcomingMatches({signal, path: {eventId}, query: {limit: 200}}),
        {deps: [eventId]},
    )
    const {data: results} = useFetch(
        signal => getLatestMatchResults({signal, path: {eventId}, query: {limit: 200}}),
        {preCondition: () => stage !== 'soon', deps: [eventId, stage]},
    )

    const own = useMemo(() => new Set((people?.data ?? []).map(p => p.id)), [people])
    const starts = useMemo(() => clubStarts(upcoming ?? [], own), [upcoming, own])
    const finished = useMemo(() => clubResults(results ?? [], own), [results, own])

    const loaded = people !== undefined && people !== null && upcoming !== undefined
    const time = (value: string | null) =>
        value ? format(new Date(value), t('event.registration.raceDay.timeFormat')) : '–'

    return (
        <Box component={'section'} aria-label={t('event.registration.raceDay.title')}>
            <Typography variant={'subtitle2'} component={'h3'} color={'text.secondary'}>
                {t('event.registration.raceDay.title')}
            </Typography>
            <Typography variant={'body2'} sx={{mt: 0.5}}>
                {t(`event.registration.raceDay.intro.${stage}`)}
            </Typography>

            {loaded && stage !== 'over' && (
                <Box sx={{mt: 1.5}}>
                    <Typography sx={{fontWeight: 600}}>
                        {t('event.registration.raceDay.starts')}
                    </Typography>
                    {starts.length === 0 ? (
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('event.registration.raceDay.noStarts')}
                        </Typography>
                    ) : (
                        <Stack component={'ul'} spacing={1} sx={{m: 0, mt: 0.5, p: 0}}>
                            {starts.slice(0, MAX_ROWS).map(start => (
                                <Stack
                                    component={'li'}
                                    key={start.key}
                                    direction={'row'}
                                    spacing={1.5}
                                    sx={{listStyle: 'none'}}>
                                    <Typography
                                        variant={'body2'}
                                        sx={{
                                            fontWeight: 600,
                                            fontVariantNumeric: 'tabular-nums',
                                            flexShrink: 0,
                                            minWidth: '11ch',
                                        }}>
                                        {time(start.time)}
                                    </Typography>
                                    <Box sx={{minWidth: 0}}>
                                        <Typography variant={'body2'}>
                                            {start.competition} · {start.match}
                                        </Typography>
                                        <Typography variant={'body2'} color={'text.secondary'}>
                                            {t('event.registration.raceDay.startLine', {
                                                crew: start.crew,
                                                number: start.startNumber,
                                            })}
                                        </Typography>
                                    </Box>
                                </Stack>
                            ))}
                        </Stack>
                    )}
                    {starts.length > MAX_ROWS && (
                        <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5}}>
                            {t('event.registration.raceDay.more', {
                                count: starts.length - MAX_ROWS,
                            })}
                        </Typography>
                    )}
                </Box>
            )}

            {loaded && finished.length > 0 && (
                <Box sx={{mt: 1.5}}>
                    <Typography sx={{fontWeight: 600}}>
                        {t('event.registration.raceDay.results')}
                    </Typography>
                    <Stack component={'ul'} spacing={1} sx={{m: 0, mt: 0.5, p: 0}}>
                        {finished.slice(0, MAX_ROWS).map(result => (
                            <Stack
                                component={'li'}
                                key={result.key}
                                direction={'row'}
                                spacing={1.5}
                                sx={{listStyle: 'none'}}>
                                <Typography
                                    variant={'body2'}
                                    sx={{fontWeight: 600, flexShrink: 0, minWidth: '11ch'}}>
                                    {result.outcome === 'placed' && result.place !== null
                                        ? formatPlaceOrdinal(result.place)
                                        : '–'}
                                </Typography>
                                <Box sx={{minWidth: 0}}>
                                    <Typography variant={'body2'}>
                                        {result.competition} · {result.match}
                                    </Typography>
                                    <Typography variant={'body2'} color={'text.secondary'}>
                                        {result.crew}
                                        {' – '}
                                        {result.outcome === 'placed'
                                            ? (result.time ??
                                              t('event.registration.raceDay.outcome.noTime'))
                                            : t(
                                                  `event.registration.raceDay.outcome.${result.outcome}`,
                                              )}
                                    </Typography>
                                </Box>
                            </Stack>
                        ))}
                    </Stack>
                </Box>
            )}

            <Stack direction={'row'} gap={1} flexWrap={'wrap'} sx={{mt: 1.5}}>
                <ButtonLink
                    to={'/results/event/$eventId'}
                    params={{eventId}}
                    search={{tab: 'schedule'}}
                    variant={'outlined'}
                    size={'small'}>
                    {t('event.registration.raceDay.toSchedule')}
                </ButtonLink>
                {stage !== 'soon' && (
                    <ButtonLink
                        to={'/results/event/$eventId'}
                        params={{eventId}}
                        search={{tab: 'results'}}
                        variant={'outlined'}
                        size={'small'}>
                        {t('event.registration.raceDay.toResults')}
                    </ButtonLink>
                )}
            </Stack>
        </Box>
    )
}

export default ClubRaceDay
