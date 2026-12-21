import {Box, Card, CardContent, Chip, Divider, Grid2, Stack, Typography} from '@mui/material'
import {ArrowForward, GroupsOutlined, HelpOutline} from '@mui/icons-material'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {getClub, getPublicEvents, getRegistrationsForEvent} from '@api/sdk.gen.ts'
import type {EventPublicDto} from '@api/types.gen.ts'
import {canRegisterClub, scopeUserAtEvent} from '@contexts/user/scopeUser.ts'
import {ButtonLink, EmptyState, ErrorState, LoadingState, TextLink} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    clubEventLine,
    clubRegistrationStatus,
    remainingKind,
} from '@components/eventRegistration/clubRegistrationStatusLogic.ts'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'
import {useFetch} from '@utils/hooks.ts'

/**
 * Eine Veranstaltung in der Übersicht des Vereins: Name, Termin und der eine Satz, wo der Verein
 * steht – mit der Handlung, die jetzt dran ist.
 */
const ClubEventRow = ({event}: {event: EventPublicDto}) => {
    const {t, i18n} = useTranslation()
    const user = useUser()

    const {data, error} = useFetch(
        signal => getRegistrationsForEvent({signal, path: {eventId: event.id}, query: {limit: 1}}),
        {deps: [event.id]},
    )
    const registered = data ? data.pagination.total > 0 : undefined

    const status =
        registered === undefined
            ? undefined
            : clubRegistrationStatus({
                  period: event,
                  registered,
                  canRegister: canRegisterClub(scopeUserAtEvent(user, event.id, event)),
                  now: new Date(),
              })
    const line = status ? clubEventLine(status) : undefined

    const date = (value: string) => format(new Date(value), t('format.datetime'))
    const remaining = (daysLeft: number | null) => {
        if (daysLeft === null) return ''
        switch (remainingKind(daysLeft)) {
            case 'today':
                return t('event.registration.club.remaining.today')
            case 'tomorrow':
                return t('event.registration.club.remaining.tomorrow')
            case 'days':
                return t('event.registration.club.remaining.days', {count: daysLeft})
        }
    }

    const text = (() => {
        if (error) return t('dashboard.club.line.unknown')
        if (!line) return '…'
        switch (line.kind) {
            case 'registeredChangeable':
                return line.until
                    ? t('dashboard.club.line.registeredChangeable', {date: date(line.until)})
                    : t('dashboard.club.line.registeredChangeableNoDeadline')
            case 'registeredLate':
                return t('dashboard.club.line.registeredLate', {date: date(line.until)})
            case 'registered':
                return t('dashboard.club.line.registered')
            case 'open':
                return line.until
                    ? t('dashboard.club.line.open', {
                          date: date(line.until),
                          remaining: remaining(line.daysLeft),
                      })
                    : t('dashboard.club.line.openNoDeadline')
            case 'late':
                return t('dashboard.club.line.late', {
                    date: date(line.until),
                    remaining: remaining(line.daysLeft),
                })
            case 'upcoming':
                return t('dashboard.club.line.upcoming', {date: date(line.from)})
            case 'closed':
                return t('dashboard.club.line.closed')
            case 'unscheduled':
                return t('dashboard.club.line.unscheduled')
        }
    })()

    const isRegistered =
        line?.kind === 'registered' ||
        line?.kind === 'registeredChangeable' ||
        line?.kind === 'registeredLate'

    return (
        <Stack
            direction={{xs: 'column', sm: 'row'}}
            spacing={{xs: 1.5, sm: 2}}
            alignItems={{sm: 'center'}}
            justifyContent={'space-between'}
            sx={{py: 2}}>
            <Box sx={{minWidth: 0}}>
                <Stack direction={'row'} gap={1} alignItems={'center'} flexWrap={'wrap'}>
                    <TextLink
                        to={'/event/$eventId'}
                        params={{eventId: event.id}}
                        search={{tab: 'registrations'}}
                        sx={{fontWeight: 600, fontSize: '1.0625rem'}}>
                        {event.name}
                    </TextLink>
                    {isRegistered && (
                        <Chip
                            size={'small'}
                            color={'success'}
                            variant={'outlined'}
                            label={t('dashboard.club.registeredChip')}
                        />
                    )}
                </Stack>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {[
                        event.eventFrom
                            ? formatEventDateRange(event.eventFrom, event.eventTo, i18n.language)
                            : undefined,
                        event.location,
                    ]
                        .filter(Boolean)
                        .join(', ')}
                </Typography>
                <Typography variant={'body2'} sx={{mt: 0.5}}>
                    {text}
                </Typography>
            </Box>
            {status?.action === 'start' && (
                <ButtonLink
                    to={'/event/$eventId/register'}
                    params={{eventId: event.id}}
                    variant={'contained'}
                    endIcon={<ArrowForward />}
                    sx={{flexShrink: 0}}>
                    {t('event.registration.club.action.start')}
                </ButtonLink>
            )}
            {status && status.action !== 'start' && isRegistered && (
                <ButtonLink
                    to={'/event/$eventId'}
                    params={{eventId: event.id}}
                    search={{tab: 'registrations'}}
                    variant={'outlined'}
                    size={'small'}
                    sx={{flexShrink: 0, alignSelf: {xs: 'flex-start', sm: 'center'}}}>
                    {t('dashboard.club.toEntry')}
                </ButtonLink>
            )}
        </Stack>
    )
}

/**
 * Die ersten Sekunden nach der Anmeldung für einen Verein: welcher Verein das ist, was dieses
 * Konto hier tut und wo er bei den anstehenden Veranstaltungen steht. Vorher landete ein Verein
 * in der alphabetischen Veranstaltungsliste der Verwaltung, ohne ein Wort zum eigenen Verein.
 */
export const ClubStartCard = ({clubId}: {clubId: string}) => {
    const {t} = useTranslation()

    const {data: club} = useFetch(signal => getClub({signal, path: {clubId}}), {deps: [clubId]})
    const {
        data: events,
        error,
        reload,
    } = useFetch(
        signal =>
            getPublicEvents({
                signal,
                query: {
                    limit: 6,
                    sort: JSON.stringify([
                        {field: 'EVENT_FROM', direction: 'ASC'},
                        {field: 'NAME', direction: 'ASC'},
                    ]),
                },
            }),
        {deps: []},
    )

    return (
        <Grid2 size={12}>
            <Card>
                <CardContent sx={{p: {xs: 2, md: 3}, '&:last-child': {pb: {xs: 2, md: 3}}}}>
                    <Stack spacing={0.5} sx={{maxWidth: '68ch'}}>
                        <Typography variant={'h2'}>
                            {club?.name ?? t('dashboard.club.titleFallback')}
                        </Typography>
                        <Typography color={'text.secondary'}>{t('dashboard.club.body')}</Typography>
                    </Stack>
                    <Typography
                        variant={'subtitle2'}
                        component={'h3'}
                        color={'text.secondary'}
                        sx={{mt: 2.5}}>
                        {t('dashboard.club.events')}
                    </Typography>
                    {error ? (
                        <ErrorState dense onRetry={reload} />
                    ) : !events ? (
                        <LoadingState />
                    ) : events.data.length === 0 ? (
                        <EmptyState dense title={t('dashboard.upcomingEvents.empty')} />
                    ) : (
                        <Stack divider={<Divider flexItem />}>
                            {events.data.map(event => (
                                <ClubEventRow key={event.id} event={event} />
                            ))}
                        </Stack>
                    )}
                    <Stack
                        direction={'row'}
                        gap={1}
                        flexWrap={'wrap'}
                        sx={{pt: 2, borderTop: 1, borderColor: 'divider'}}>
                        <ButtonLink
                            to={'/club/$clubId'}
                            params={{clubId}}
                            variant={'outlined'}
                            startIcon={<GroupsOutlined />}>
                            {t('dashboard.club.people')}
                        </ButtonLink>
                        <ButtonLink
                            to={'/help/$topic'}
                            params={{topic: 'club-entry'}}
                            variant={'text'}
                            startIcon={<HelpOutline />}>
                            {t('dashboard.club.help')}
                        </ButtonLink>
                    </Stack>
                </CardContent>
            </Card>
        </Grid2>
    )
}
