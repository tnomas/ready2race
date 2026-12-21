import {Fragment} from 'react'
import {Box, Divider, List, ListItem, Stack, Typography} from '@mui/material'
import {ChevronRight, PersonPinOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {getOwnParticipantLinks} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {ButtonLink, EmptyState, ErrorState, LoadingState} from '@components/ui'
import {DashboardWidget} from '@components/dashboard/DashboardWidget.tsx'

type Props = {
    userId: string
    /**
     * Auch ohne Verbindung zeigen (mit Erklärung, wie man eine bekommt). Für Konten ohne
     * Verwaltungsaufgabe ist „Mein Event“ der Grund, angemeldet zu sein; alle anderen sehen die
     * Karte nur, wenn sie etwas enthält.
     */
    showEmpty: boolean
}

/**
 * „Mein Event“ auf der Übersicht: die mit dem Konto verbundenen Personen (ADR-0129) und je
 * Veranstaltung ein Tipp zu Läufen, Startzeiten und Ergebnissen – ohne den Umweg über das Konto
 * („Meine Personen“), den niemand findet, der ihn nicht kennt.
 */
export const MyPersonsWidget = ({userId, showEmpty}: Props) => {
    const {t} = useTranslation()
    const {data, error, reload} = useFetch(signal => getOwnParticipantLinks({signal}))

    if (!showEmpty && (error || !data || data.length === 0)) return null

    const content = error ? (
        <ErrorState dense message={t('personLink.own.error.load')} onRetry={reload} />
    ) : !data ? (
        <LoadingState variant={'section'} />
    ) : data.length === 0 ? (
        <EmptyState
            dense
            icon={<PersonPinOutlined />}
            title={t('dashboard.myPersons.empty')}
            description={t('dashboard.myPersons.emptyHint')}
        />
    ) : (
        <Stack spacing={2}>
            {data.map(link => (
                <Box key={link.participantId}>
                    <Typography sx={{fontWeight: 600, overflowWrap: 'anywhere'}}>
                        {link.firstname} {link.lastname}
                    </Typography>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {link.clubName}
                    </Typography>
                    {link.events.length === 0 ? (
                        <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5}}>
                            {t('personLink.own.noEvents')}
                        </Typography>
                    ) : (
                        <List disablePadding sx={{mt: 0.5}}>
                            {link.events.map((event, index) => (
                                <Fragment key={event.eventId}>
                                    {index !== 0 && <Divider component={'li'} />}
                                    <ListItem disableGutters disablePadding>
                                        <ButtonLink
                                            to={'/results/event/$eventId'}
                                            params={{eventId: event.eventId}}
                                            search={{tab: 'my-event', person: link.participantId}}
                                            color={'inherit'}
                                            endIcon={<ChevronRight />}
                                            sx={{
                                                width: 1,
                                                minHeight: 44,
                                                justifyContent: 'space-between',
                                                textAlign: 'left',
                                                fontWeight: 500,
                                                overflowWrap: 'anywhere',
                                            }}>
                                            {event.name}
                                        </ButtonLink>
                                    </ListItem>
                                </Fragment>
                            ))}
                        </List>
                    )}
                </Box>
            ))}
        </Stack>
    )

    return (
        <DashboardWidget
            size={{xs: 12, lg: 6}}
            header={t('dashboard.myPersons.title')}
            maxHeight={'none'}
            content={content}
            footerAction={
                <ButtonLink to={'/user/$userId'} params={{userId}} size={'small'}>
                    {t('dashboard.myPersons.manage')}
                </ButtonLink>
            }
        />
    )
}
