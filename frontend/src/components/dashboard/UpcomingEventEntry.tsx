import {useUser} from '@contexts/user/UserContext.ts'
import {scopeUserAtEvent, canRegisterClub} from '@contexts/user/scopeUser.ts'
import {Box, Divider, ListItem, ListItemText, Stack, Typography, useTheme} from '@mui/material'
import {Event, Forward, LocationOn} from '@mui/icons-material'
import {ClockIcon} from '@mui/x-date-pickers'
import {getRegistrationPeriods, getRegistrationState} from '@utils/helpers.ts'
import {useTranslation} from 'react-i18next'
import {EventPublicDto} from '@api/types.gen.ts'
import {ButtonLink} from '@components/ui'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'

type Props = {
    event: EventPublicDto
    hideRegistration?: boolean
}

const UpcomingEventEntry = ({event, hideRegistration}: Props) => {
    const theme = useTheme()
    const {t, i18n} = useTranslation()

    const {registrationPeriod, lateRegistrationPeriod} = getRegistrationPeriods(event, t)

    const user = useUser()
    const showRegistration =
        !user.loggedIn || canRegisterClub(scopeUserAtEvent(user, event.id, event))
    const registrationState = getRegistrationState(event)

    return (
        <ListItem sx={{py: {xs: 2, md: 2.5}}}>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: 1,
                    [theme.breakpoints.down('md')]: {
                        flexDirection: 'column',
                    },
                }}>
                <ListItemText
                    sx={{flex: 1}}
                    disableTypography={true}
                    primary={
                        <Stack spacing={1.5}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: {xs: 1, md: 1.5},
                                    alignItems: 'center',
                                }}>
                                <ButtonLink
                                    to={'/event/$eventId'}
                                    params={{eventId: event.id}}
                                    size={'medium'}>
                                    <Typography color={'primary'} variant={'h6'}>
                                        {event.name}
                                    </Typography>
                                </ButtonLink>
                                {event.eventFrom != null && (
                                    <Stack direction="row" spacing={0.75} alignItems={'center'}>
                                        <Event
                                            fontSize={'medium'}
                                            sx={{
                                                color: 'text.secondary',
                                            }}
                                        />
                                        <Typography color={'text.secondary'}>
                                            {formatEventDateRange(
                                                event.eventFrom,
                                                event.eventTo,
                                                i18n.language,
                                            )}
                                        </Typography>
                                    </Stack>
                                )}
                                {event.location && (
                                    <Stack direction="row" spacing={0.75} alignItems={'center'}>
                                        <LocationOn
                                            fontSize={'medium'}
                                            sx={{
                                                color: 'text.secondary',
                                            }}
                                        />
                                        <Typography color={'text.secondary'}>
                                            {event.location}
                                        </Typography>
                                    </Stack>
                                )}
                                <Typography color={'text.secondary'}>
                                    {event.competitionCount} {t('event.competition.competitions')}
                                </Typography>
                            </Box>
                            {event.description && (
                                <Stack px={1} py={0.5}>
                                    <Typography fontWeight={'light'}>
                                        {event.description}
                                    </Typography>
                                </Stack>
                            )}
                        </Stack>
                    }
                    secondary={
                        <Stack
                            fontSize={'1em'}
                            direction={'row'}
                            pt={1.5}
                            px={1}
                            spacing={1.5}
                            divider={<Divider orientation="vertical" flexItem />}>
                            <ClockIcon />
                            <Stack spacing={0.75}>
                                <Typography
                                    variant={'body2'}
                                    color={'text.secondary'}
                                    sx={
                                        registrationState === 'REGULAR'
                                            ? {fontWeight: 'fontWeightMedium'}
                                            : undefined
                                    }>
                                    {t('event.registrationAvailable.timespan') +
                                        ': ' +
                                        registrationPeriod}
                                </Typography>
                                {lateRegistrationPeriod && (
                                    <Typography
                                        variant={'body2'}
                                        color={'text.secondary'}
                                        sx={
                                            registrationState === 'LATE'
                                                ? {fontWeight: 'fontWeightMedium'}
                                                : undefined
                                        }>
                                        {t('event.registrationAvailable.lateTimespan') +
                                            ': ' +
                                            lateRegistrationPeriod}
                                    </Typography>
                                )}
                            </Stack>
                        </Stack>
                    }
                />
                {showRegistration && !hideRegistration && registrationState !== 'CLOSED' && (
                    <Box sx={{alignSelf: 'center', mt: {xs: 2, md: 0}}}>
                        <ButtonLink
                            to={`/event/$eventId/register`}
                            params={{eventId: event.id}}
                            search={event.challengeEvent ? {tab: 'competitions'} : undefined}
                            endIcon={<Forward />}
                            variant={'contained'}>
                            {t('event.registerNow')}
                        </ButtonLink>
                    </Box>
                )}
            </Box>
        </ListItem>
    )
}

export default UpcomingEventEntry
