import {Box, Card, CardContent, Grid2, Stack, Typography} from '@mui/material'
import {EventAvailable, LocationOn, MailOutline} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {useMemo, useState} from 'react'
import {format} from 'date-fns'
import {getPublicOrganizer} from '@api/sdk.gen.ts'
import type {OrganizerPublicEventDto} from '@api/types.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeader,
    SectionHeader,
    TextLink,
} from '@components/ui'
import {organizerLandingRoute} from '@routes'
import Config from '../../Config.ts'
import {formatEventDateRange, groupEventsByPhase, todayIso} from '../results/publicEventsLogic.ts'

/**
 * Einstiegsseite eines Ausrichters unter seiner Kurzadresse (`/o/$slug`, ADR-0126): Name, Logo, seine
 * veröffentlichten Veranstaltungen (laufende und kommende zuerst, vergangene darunter) und sein Kontakt.
 * Die Seite trägt sein Erscheinungsbild (der ThemeProvider erkennt die Adresse).
 */
const OrganizerLandingPage = () => {
    const {t} = useTranslation()
    const {slug} = organizerLandingRoute.useParams()

    // 404: Diese Kurzadresse gibt es nicht - ein leerer Zustand statt „nicht geladen“.
    const [notFound, setNotFound] = useState(false)
    const {data, pending, error, reload} = useFetch(
        signal => getPublicOrganizer({signal, path: {shortName: slug}}),
        {
            deps: [slug],
            onResponse: result => setNotFound(result.response?.status === 404),
        },
    )

    const groups = useMemo(
        () =>
            groupEventsByPhase(
                data?.events ?? [],
                e => ({from: e.eventFrom, to: e.eventTo}),
                e => e.name,
                todayIso(new Date()),
            ),
        [data],
    )
    const current = [...groups.running, ...groups.upcoming, ...groups.undated]

    if (pending && !data) return <LoadingState variant={'section'} />
    if (!data) {
        return (
            <Card>
                {error && !notFound ? (
                    <ErrorState onRetry={reload} />
                ) : (
                    <EmptyState title={t('organizer.landing.notFound')} />
                )}
            </Card>
        )
    }

    const logo = data.hasLogo ? `${Config.api.baseUrl}/organizer/${data.id}/logo` : null

    return (
        <Stack spacing={{xs: 3, md: 4}} sx={{pb: 4, minWidth: 0}}>
            <Stack direction={'row'} spacing={2} sx={{alignItems: 'center', minWidth: 0}}>
                {logo && (
                    <Box
                        component={'img'}
                        src={logo}
                        alt={''}
                        sx={{
                            height: {xs: 48, sm: 64},
                            width: 'auto',
                            maxWidth: '40%',
                            flexShrink: 0,
                        }}
                    />
                )}
                <Box sx={{minWidth: 0, flex: 1}}>
                    <PageHeader title={data.name} subtitle={t('organizer.landing.subtitle')} />
                </Box>
            </Stack>

            {data.events.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={<EventAvailable />}
                        title={t('organizer.landing.empty.title')}
                        description={t('organizer.landing.empty.description')}
                    />
                </Card>
            ) : (
                <>
                    {current.length > 0 && (
                        <Box component={'section'}>
                            <SectionHeader title={t('organizer.landing.current')} />
                            <EventGrid events={current} />
                        </Box>
                    )}
                    {groups.past.length > 0 && (
                        <Box component={'section'}>
                            <SectionHeader title={t('organizer.landing.past')} />
                            <EventGrid events={groups.past} />
                        </Box>
                    )}
                </>
            )}

            {data.contact && (
                <Box component={'section'}>
                    <SectionHeader title={t('organizer.landing.contact')} />
                    <Card>
                        <CardContent>
                            <Typography sx={{fontWeight: 600}}>{data.contact.name}</Typography>
                            <Typography color={'text.secondary'}>
                                {data.contact.addressStreet}
                            </Typography>
                            <Typography color={'text.secondary'}>
                                {data.contact.addressZip} {data.contact.addressCity}
                            </Typography>
                            <Stack
                                direction={'row'}
                                spacing={1}
                                sx={{mt: 1, alignItems: 'center', minWidth: 0}}>
                                <MailOutline fontSize={'small'} color={'action'} />
                                <Typography
                                    component={'a'}
                                    href={`mailto:${data.contact.email}`}
                                    sx={{overflowWrap: 'anywhere'}}>
                                    {data.contact.email}
                                </Typography>
                            </Stack>
                        </CardContent>
                    </Card>
                </Box>
            )}
        </Stack>
    )
}

const EventGrid = ({events}: {events: OrganizerPublicEventDto[]}) => {
    const {t} = useTranslation()
    return (
        <Grid2 container spacing={2}>
            {events.map(event => {
                const dates = formatEventDateRange(
                    {from: event.eventFrom, to: event.eventTo},
                    date => format(date, t('format.date')),
                )
                return (
                    <Grid2 key={event.id} size={{xs: 12, md: 6}}>
                        <Card component={'article'} sx={{height: 1}}>
                            <CardContent>
                                <Typography
                                    variant={'h3'}
                                    sx={{fontSize: '1.125rem', overflowWrap: 'anywhere'}}>
                                    <TextLink
                                        to={'/results/event/$eventId'}
                                        params={{eventId: event.id}}>
                                        {event.name}
                                    </TextLink>
                                </Typography>
                                {dates && <Typography color={'text.secondary'}>{dates}</Typography>}
                                {event.location && (
                                    <Stack
                                        direction={'row'}
                                        spacing={0.5}
                                        sx={{alignItems: 'center'}}>
                                        <LocationOn fontSize={'small'} color={'action'} />
                                        <Typography
                                            color={'text.secondary'}
                                            sx={{overflowWrap: 'anywhere'}}>
                                            {event.location}
                                        </Typography>
                                    </Stack>
                                )}
                            </CardContent>
                        </Card>
                    </Grid2>
                )
            })}
        </Grid2>
    )
}

export default OrganizerLandingPage
