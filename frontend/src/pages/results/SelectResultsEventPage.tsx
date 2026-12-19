import {Box, Card, Stack, Typography} from '@mui/material'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {getEvents} from '@api/sdk.gen.ts'
import {useTranslation} from 'react-i18next'
import {useMemo} from 'react'
import {ArrowBack, EventAvailable} from '@mui/icons-material'
import {EmptyState, IconButtonLink, LoadingState, SectionHeader} from '@components/ui'
import PublicPageHeader from '@components/results/PublicPageHeader.tsx'
import EventChoiceCard from '@components/results/EventChoiceCard.tsx'
import {EventPhase, groupEventsByPhase, todayIso} from './publicEventsLogic.ts'

const PHASES: {key: EventPhase; labelKey: `results.select.${EventPhase}`}[] = [
    {key: 'running', labelKey: 'results.select.running'},
    {key: 'upcoming', labelKey: 'results.select.upcoming'},
    {key: 'past', labelKey: 'results.select.past'},
    {key: 'undated', labelKey: 'results.select.undated'},
]

/**
 * Auswahl „Ergebnisse & Live": Zuschauer suchen fast immer die Veranstaltung, die gerade läuft.
 * Deshalb stehen die laufenden oben und hervorgehoben, darunter die kommenden und vergangenen –
 * statt einer alphabetischen Knopfliste.
 */
const SelectResultsEventPage = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const {data, pending} = useFetch(signal => getEvents({signal}), {
        onResponse: response => {
            if (response.error) {
                feedback.error(t('common.load.error.multiple.short', {entity: t('event.event')}))
            }
        },
        deps: [],
    })

    const groups = useMemo(
        () =>
            groupEventsByPhase(
                data?.data ?? [],
                e => ({from: e.firstEventDay, to: e.lastEventDay}),
                e => e.name,
                todayIso(new Date()),
            ),
        [data],
    )
    const total = data?.data.length ?? 0

    return (
        <Box>
            <PublicPageHeader
                back={
                    <IconButtonLink to={'/'} aria-label={t('results.select.home')}>
                        <ArrowBack />
                    </IconButtonLink>
                }
                title={t('landing.liveEventsLink')}
                meta={<Typography variant={'body2'}>{t('results.select.subtitle')}</Typography>}
            />
            {pending && !data ? (
                <LoadingState variant={'section'} />
            ) : total === 0 ? (
                <Card>
                    <EmptyState icon={<EventAvailable />} title={t('results.noEvents')} />
                </Card>
            ) : (
                <Stack spacing={{xs: 2, sm: 3}}>
                    {PHASES.filter(phase => groups[phase.key].length > 0).map(phase => (
                        <Box component={'section'} key={phase.key}>
                            <SectionHeader title={t(phase.labelKey)} />
                            <Stack spacing={1.5}>
                                {groups[phase.key].map(event => (
                                    <EventChoiceCard
                                        key={event.id}
                                        event={event}
                                        live={phase.key === 'running'}
                                    />
                                ))}
                            </Stack>
                        </Box>
                    ))}
                </Stack>
            )}
        </Box>
    )
}

export default SelectResultsEventPage
