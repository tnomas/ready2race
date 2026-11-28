import {Button, Paper, Stack, Typography} from '@mui/material'
import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    getOwnParticipantLinks,
    OwnParticipantLinkDto,
    releaseOwnParticipantLink,
} from '@api/index.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {ErrorState, LoadingState, SectionHeader, TextLink} from '@components/ui'

/**
 * „Meine Personen“ im eigenen Konto (ADR-0129): die Personen-Einträge, mit denen das Konto verbunden ist,
 * je mit dem Weg zu „Mein Event“ ohne Zugangscode und dem Lösen der Verbindung.
 */
const MyPersonsSection = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [pending, setPending] = useState(false)

    const {data, error, reload} = useFetch(signal => getOwnParticipantLinks({signal}))

    const release = (link: OwnParticipantLinkDto) =>
        confirmAction(
            async () => {
                const {error} = await runRequest(setPending, () =>
                    releaseOwnParticipantLink({path: {participantId: link.participantId}}),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    feedback.error(t('personLink.own.error.release'))
                } else {
                    feedback.success(t('personLink.own.released'))
                }
                reload()
            },
            {
                title: t('personLink.own.releaseTitle'),
                content: t('personLink.own.releaseConfirm', {
                    name: `${link.firstname} ${link.lastname}`,
                    club: link.clubName,
                }),
                okText: t('personLink.own.release'),
                destructive: true,
            },
        )

    return (
        <Paper sx={{p: {xs: 2, sm: 3}}}>
            <SectionHeader
                title={t('personLink.own.title')}
                description={t('personLink.own.description')}
            />
            {error ? (
                <ErrorState message={t('personLink.own.error.load')} onRetry={reload} />
            ) : !data ? (
                <LoadingState />
            ) : data.length === 0 ? (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('personLink.own.empty')}
                </Typography>
            ) : (
                <Stack spacing={2} sx={{mt: 1}}>
                    {data.map(link => (
                        <Stack
                            key={link.participantId}
                            spacing={0.5}
                            sx={{borderTop: 1, borderColor: 'divider', pt: 1.5}}>
                            <Stack
                                direction={'row'}
                                justifyContent={'space-between'}
                                alignItems={'baseline'}
                                gap={1}
                                flexWrap={'wrap'}>
                                <Typography sx={{fontWeight: 600}}>
                                    {link.firstname} {link.lastname}
                                </Typography>
                                <Button
                                    size={'small'}
                                    color={'error'}
                                    disabled={pending}
                                    onClick={() => release(link)}
                                    className={'cursor-pointer'}>
                                    {t('personLink.own.release')}
                                </Button>
                            </Stack>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {link.clubName}
                            </Typography>
                            {link.events.length === 0 ? (
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {t('personLink.own.noEvents')}
                                </Typography>
                            ) : (
                                link.events.map(event => (
                                    <TextLink
                                        key={event.eventId}
                                        to={'/results/event/$eventId'}
                                        params={{eventId: event.eventId}}
                                        search={{tab: 'my-event', person: link.participantId}}>
                                        {t('personLink.own.myEvent', {event: event.name})}
                                    </TextLink>
                                ))
                            )}
                        </Stack>
                    ))}
                </Stack>
            )}
        </Paper>
    )
}

export default MyPersonsSection
