import {Box, Stack, Typography} from '@mui/material'
import {getEvents} from '@api/sdk.gen.ts'
import Throbber from '@components/Throbber.tsx'
import {speakerColors} from '@components/speaker/speakerData.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {scopeUserAtEvent} from '@contexts/user/scopeUser.ts'
import {readBoardGlobal} from '@authorization/privileges.ts'
import {ButtonLink} from '@components/ui'
import {isAppIdActive} from '../event/eventApps.ts'

const SelectSpeakerEventPage = () => {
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
    const user = useUser()
    const events = (data?.data ?? []).filter(
        event =>
            isAppIdActive('speaker', {activeApps: event.apps}) &&
            scopeUserAtEvent(user, event.id, event).checkPrivilege(readBoardGlobal),
    )

    return (
        <Box
            sx={{
                minHeight: '100vh',
                bgcolor: speakerColors.background,
                color: speakerColors.text,
            }}>
            <Stack spacing={2} sx={{maxWidth: 600, mx: 'auto', p: 4}}>
                <Typography variant={'h4'} align={'center'} fontWeight={'bold'}>
                    🎙️ {t('speaker.title')}
                </Typography>
                <Typography align={'center'} sx={{color: speakerColors.textSecondary}}>
                    {t('speaker.selectEvent')}
                </Typography>
                {pending && !data ? (
                    <Throbber />
                ) : events.length > 0 ? (
                    events
                        .sort((a, b) => (a.name > b.name ? 1 : -1))
                        .map(event => (
                            <ButtonLink
                                key={event.id}
                                to={'/speaker/event/$eventId'}
                                params={{eventId: event.id}}
                                style={{width: '100%'}}
                                variant={'outlined'}
                                fullWidth
                                sx={{
                                    color: speakerColors.text,
                                    borderColor: speakerColors.border,
                                    py: 1.5,
                                    '&:hover': {
                                        borderColor: speakerColors.upcoming,
                                        bgcolor: speakerColors.panel,
                                    },
                                }}>
                                {event.name}
                            </ButtonLink>
                        ))
                ) : (
                    <Typography sx={{textAlign: 'center', color: speakerColors.textSecondary}}>
                        {t('results.noEvents')}
                    </Typography>
                )}
            </Stack>
        </Box>
    )
}

export default SelectSpeakerEventPage
