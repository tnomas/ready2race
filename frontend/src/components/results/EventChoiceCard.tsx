import {Box, Card, Chip, Stack, Typography} from '@mui/material'
import {ChevronRight, EventAvailable, LocationOn} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {format} from 'date-fns'
import {EventDto} from '@api/types.gen.ts'
import {PublicMetaItem} from './PublicPageHeader.tsx'
import {CardActionAreaLink} from './CardActionAreaLink.tsx'
import {formatEventDateRange} from '../../pages/results/publicEventsLogic.ts'

type Props = {
    event: EventDto
    /** Die Veranstaltung läuft heute: Rahmen in Primärfarbe, größerer Name, „Live"-Marke. */
    live?: boolean
}

/**
 * Eine Veranstaltung als ganze, anklickbare Zeile mit Name, Datum und Ort – der Weg zu ihren
 * Ergebnissen. Steht in der Auswahl „Ergebnisse & Live" und auf der Startseite unter „Zuletzt".
 */
const EventChoiceCard = ({event, live = false}: Props) => {
    const {t} = useTranslation()
    const dateRange = formatEventDateRange(
        {from: event.firstEventDay, to: event.lastEventDay},
        date => format(date, t('format.date')),
    )
    return (
        <Card
            sx={
                live
                    ? {borderColor: 'primary.main', borderWidth: 2, borderStyle: 'solid'}
                    : undefined
            }>
            <CardActionAreaLink
                to={'/results/event/$eventId'}
                params={{eventId: event.id}}
                sx={{cursor: 'pointer'}}>
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        px: {xs: 2, sm: 2.5},
                        py: live ? 2.5 : 2,
                    }}>
                    <Box sx={{flex: 1, minWidth: 0}}>
                        <Stack
                            direction={'row'}
                            spacing={1}
                            sx={{alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5}}>
                            <Typography
                                component={'h3'}
                                variant={live ? 'h2' : 'h3'}
                                sx={{overflowWrap: 'anywhere'}}>
                                {event.name}
                            </Typography>
                            {live && (
                                <Chip
                                    size={'small'}
                                    color={'primary'}
                                    label={t('landing.status.live')}
                                />
                            )}
                        </Stack>
                        {(dateRange || event.location) && (
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    columnGap: 2,
                                    rowGap: 0.5,
                                    mt: 0.75,
                                }}>
                                {dateRange && (
                                    <PublicMetaItem icon={<EventAvailable />}>
                                        {dateRange}
                                    </PublicMetaItem>
                                )}
                                {event.location && (
                                    <PublicMetaItem icon={<LocationOn />}>
                                        {event.location}
                                    </PublicMetaItem>
                                )}
                            </Box>
                        )}
                    </Box>
                    <ChevronRight aria-hidden sx={{color: 'text.secondary', flexShrink: 0}} />
                </Box>
            </CardActionAreaLink>
        </Card>
    )
}

export default EventChoiceCard
