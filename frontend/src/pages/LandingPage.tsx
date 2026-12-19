import {Box, Card, Grid2, Skeleton, Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useMemo} from 'react'
import {ArrowForward, EventAvailable} from '@mui/icons-material'
import {getEvents, getPublicEvents, getPublicOrganizers} from '@api/sdk.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {
    ButtonLink,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeader,
    SectionHeader,
    TextLink,
} from '@components/ui'
import EventChoiceCard from '@components/results/EventChoiceCard.tsx'
import AccountHint from '@components/user/AccountHint.tsx'
import LandingEventCard from './LandingEventCard.tsx'
import {groupEventsByPhase, todayIso} from './results/publicEventsLogic.ts'
import {landingTitle, landingView, primaryEventId, recentPastEvents} from './landingLogic.ts'
import {groupByOrganizer} from '@utils/organizerGrouping.ts'
import {getRegistrationState} from '@utils/helpers.ts'

/** Genug, damit bei mehreren Veranstaltungen die laufenden nicht hinter dem Limit verschwinden. */
const EVENTS_LIMIT = 20

/**
 * Die Startseite für Besucher ohne Anmeldung (angemeldet leitet die Route in die Veranstaltung um).
 * Name und ein Satz, darunter gleich der Inhalt: was gerade läuft, die kommenden Veranstaltungen –
 * jeweils mit direktem Weg zu Ergebnissen, Meldung und Details – und unter „Zuletzt" die jüngsten
 * vergangenen mit ihren Ergebnissen. Die Wege „Ergebnisse & Live" und „Anmelden" stehen im Kopf
 * der öffentlichen Seiten (`PublicAppBar`).
 *
 * Datenquellen: die öffentliche Veranstaltungsliste (veröffentlicht und laufend/kommend) und für
 * „Zuletzt" dieselbe Liste, aus der die Auswahl „Ergebnisse & Live" (`/results`) schöpft. Was die
 * Seite zeigt, entscheidet `landingLogic.ts`.
 */
const LandingPage = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const {data, pending, error, reload} = useFetch(
        signal =>
            getPublicEvents({
                signal,
                query: {
                    limit: EVENTS_LIMIT,
                    sort: JSON.stringify([
                        {field: 'EVENT_FROM', direction: 'ASC'},
                        {field: 'EVENT_TO', direction: 'ASC'},
                        {field: 'NAME', direction: 'ASC'},
                    ]),
                },
            }),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(t('common.load.error.single', {entity: t('event.events')}))
                }
            },
        },
    )

    const groups = useMemo(
        () =>
            groupEventsByPhase(
                data?.data ?? [],
                e => ({from: e.eventFrom, to: e.eventTo}),
                e => e.name,
                todayIso(new Date()),
            ),
        [data],
    )
    // Die öffentliche Liste enthält keine vergangenen; was ohne Termin kommt, steht bei den kommenden.
    const upcoming = useMemo(
        () => [...groups.upcoming, ...groups.undated, ...groups.past],
        [groups],
    )

    // Mehrere Ausrichter mit Veröffentlichungen: dieselbe Seite, nach Ausrichter gruppiert, je Gruppe der Weg
    // zu seiner Einstiegsseite (Design 6.6, ADR-0127). Mit einem bleibt sie, wie sie war.
    const {data: organizers, pending: organizersPending} = useFetch(signal =>
        getPublicOrganizers({signal}),
    )
    const byOrganizer = useMemo(
        () =>
            groupByOrganizer(
                [...groups.running, ...upcoming],
                e => e.organizerId,
                organizers ?? [],
            ),
        [groups, upcoming, organizers],
    )
    const running = new Set(groups.running.map(e => e.id))

    // „Zuletzt": die jüngsten vergangenen Veranstaltungen. Scheitert der Abruf, entfällt der
    // Abschnitt still – die Seite bleibt mit den kommenden vollständig.
    const {data: allEvents, pending: allEventsPending} = useFetch(signal => getEvents({signal}))
    const recent = useMemo(
        () =>
            recentPastEvents(
                allEvents?.data ?? [],
                e => ({from: e.firstEventDay, to: e.lastEventDay}),
                e => e.name,
                todayIso(new Date()),
                new Set((data?.data ?? []).map(e => e.id)),
            ),
        [allEvents, data],
    )

    const currentCount = data?.data.length ?? 0
    const view = landingView(
        {pending: pending && !data, failed: Boolean(error) && !data, count: currentCount},
        {pending: allEventsPending && !allEvents, count: recent.length},
    )
    // Eine gefüllte Hauptaktion je Ansicht: die erste laufende, sonst die erste mit offener Meldung.
    const primaryId = primaryEventId(
        byOrganizer !== null
            ? byOrganizer.flatMap(group => group.items)
            : [...groups.running, ...upcoming],
        e => running.has(e.id),
        e => getRegistrationState(e) !== 'CLOSED',
    )
    const organizerName = landingTitle(organizers)

    return (
        <Box sx={{pb: 2}}>
            <PageHeader
                title={
                    // Solange offen ist, ob die Seite den Namen des Ausrichters trägt, steht kein
                    // Titel da, der gleich darauf wechselte.
                    organizersPending && !organizers ? (
                        <Skeleton variant={'text'} sx={{width: '14ch', maxWidth: '60vw'}} />
                    ) : (
                        (organizerName ?? t('landing.hero.title'))
                    )
                }
                subtitle={t('landing.hero.subtitle')}
            />
            <Stack spacing={{xs: 3, md: 4}}>
                {view === 'loading' ? (
                    <LoadingState variant={'section'} />
                ) : view === 'error' ? (
                    <Card>
                        <ErrorState onRetry={reload} />
                    </Card>
                ) : view === 'empty' ? (
                    <Card>
                        <EmptyState
                            icon={<EventAvailable />}
                            title={t('landing.empty.title')}
                            description={t('landing.empty.description')}
                        />
                    </Card>
                ) : (
                    <>
                        {currentCount === 0 ? (
                            <Box component={'section'}>
                                <SectionHeader
                                    title={t('landing.sections.upcoming')}
                                    description={t('landing.noUpcoming')}
                                />
                            </Box>
                        ) : byOrganizer !== null ? (
                            byOrganizer.map(group => (
                                <Box component={'section'} key={group.organizer?.id ?? 'other'}>
                                    <SectionHeader
                                        title={
                                            group.organizer?.name ?? t('organizer.otherOrganizers')
                                        }
                                        actions={
                                            group.organizer?.shortName ? (
                                                <ButtonLink
                                                    to={'/o/$slug'}
                                                    params={{slug: group.organizer.shortName}}
                                                    endIcon={<ArrowForward />}>
                                                    {t('landing.organizerPage')}
                                                </ButtonLink>
                                            ) : undefined
                                        }
                                    />
                                    <Grid2 container spacing={2}>
                                        {group.items.map(event => (
                                            <Grid2 key={event.id} size={{xs: 12, md: 6}}>
                                                <LandingEventCard
                                                    event={event}
                                                    live={running.has(event.id)}
                                                    primary={event.id === primaryId}
                                                />
                                            </Grid2>
                                        ))}
                                    </Grid2>
                                </Box>
                            ))
                        ) : (
                            <>
                                {groups.running.length > 0 && (
                                    <Box component={'section'}>
                                        <SectionHeader title={t('landing.sections.running')} />
                                        <Grid2 container spacing={2}>
                                            {groups.running.map(event => (
                                                <Grid2
                                                    key={event.id}
                                                    size={{
                                                        xs: 12,
                                                        md: groups.running.length > 1 ? 6 : 12,
                                                    }}>
                                                    <LandingEventCard
                                                        event={event}
                                                        live
                                                        primary={event.id === primaryId}
                                                    />
                                                </Grid2>
                                            ))}
                                        </Grid2>
                                    </Box>
                                )}
                                {upcoming.length > 0 && (
                                    <Box component={'section'}>
                                        <SectionHeader title={t('landing.sections.upcoming')} />
                                        <Grid2 container spacing={2}>
                                            {upcoming.map(event => (
                                                <Grid2 key={event.id} size={{xs: 12, md: 6}}>
                                                    <LandingEventCard
                                                        event={event}
                                                        primary={event.id === primaryId}
                                                    />
                                                </Grid2>
                                            ))}
                                        </Grid2>
                                    </Box>
                                )}
                            </>
                        )}
                        {recent.length > 0 && (
                            <Box component={'section'}>
                                <SectionHeader
                                    title={t('landing.sections.recent')}
                                    actions={
                                        <ButtonLink to={'/results'} endIcon={<ArrowForward />}>
                                            {t('landing.allResults')}
                                        </ButtonLink>
                                    }
                                />
                                <Stack spacing={1.5}>
                                    {recent.map(event => (
                                        <EventChoiceCard key={event.id} event={event} />
                                    ))}
                                </Stack>
                            </Box>
                        )}
                    </>
                )}
                {/* Der Weg zum Konto für Vereine steht am Inhalt, nicht am Fensterrand; „Anmelden"
                    selbst ist im Kopf. */}
                {/* Die Liste aller Veranstaltungen (mit Suche, auch vergangene samt Ausschreibung
                    und Dokumenten) hatte ihren Eintrag in der Seitenleiste; ohne sie führt dieser
                    Verweis dorthin. */}
                <Box sx={{textAlign: {xs: 'center', sm: 'left'}}}>
                    <ButtonLink to={'/event'} endIcon={<ArrowForward />}>
                        {t('landing.allEvents')}
                    </ButtonLink>
                </Box>
                <Box sx={{textAlign: {xs: 'center', sm: 'left'}}}>
                    <AccountHint message={t('user.login.signUp.message')}>
                        <TextLink to={'/registration'} variant={'body2'}>
                            {t('user.login.signUp.link')}
                        </TextLink>
                    </AccountHint>
                </Box>
            </Stack>
        </Box>
    )
}

export default LandingPage
