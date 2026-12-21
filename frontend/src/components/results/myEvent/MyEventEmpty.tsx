import {Box, Divider, Stack, Typography} from '@mui/material'
import QrCode2Icon from '@mui/icons-material/QrCode2'
import {useTranslation} from 'react-i18next'
import {useLocation} from '@tanstack/react-router'
import {getOwnParticipantLinks} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {ButtonLink} from '@components/ui'
import {linkedPersonsAtEvent, withoutBandPath} from './myEventEmptyLogic.ts'

/**
 * „Mein Event“ ohne hinterlegten Code. Der Hauptweg bleibt das Band (eine Code-Eingabe von Hand
 * gibt es bewusst nicht); darunter steht der zweite Weg, den es wirklich gibt: das Konto, das der
 * Verein mit dem eigenen Eintrag verbunden hat (ADR-0129). Wer angemeldet und hier gemeldet ist,
 * öffnet sein Event mit einem Tipp.
 */
export const MyEventEmpty = ({eventId}: {eventId: string}) => {
    const {t} = useTranslation()
    const user = useUser()
    const routerLocation = useLocation()

    const {data: links} = useFetch(signal => getOwnParticipantLinks({signal}), {
        preCondition: () => user.loggedIn,
        deps: [user.loggedIn],
    })

    const path = withoutBandPath(user.loggedIn, user.loggedIn ? links : null, eventId)
    const persons = linkedPersonsAtEvent(links, eventId)

    return (
        <Stack alignItems="center" textAlign="center" gap={1} sx={{py: 5, px: 2}}>
            <QrCode2Icon aria-hidden sx={{fontSize: 56, color: 'text.secondary'}} />
            <Typography variant="h2" component="h2">
                {t('myEvent.emptyTitle')}
            </Typography>
            <Typography color="text.secondary" sx={{maxWidth: 420}}>
                {t('myEvent.emptyHint')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{maxWidth: 420}}>
                {t('myEvent.emptyWhere')}
            </Typography>
            {path !== 'none' && (
                <Box sx={{width: 1, maxWidth: 420, mt: 2}}>
                    <Divider sx={{mb: 2}} />
                    <Typography variant="subtitle2" component="h3" sx={{mb: 0.5}}>
                        {t('myEvent.withoutBand.title')}
                    </Typography>
                    {path === 'open' ? (
                        <Stack gap={1} alignItems="center" sx={{mt: 1}}>
                            {persons.map(person => (
                                <ButtonLink
                                    key={person.participantId}
                                    to={'/results/event/$eventId'}
                                    params={{eventId}}
                                    search={{tab: 'my-event', person: person.participantId}}
                                    variant="contained"
                                    sx={{minHeight: 44}}>
                                    {t('myEvent.withoutBand.open', {
                                        name: `${person.firstname} ${person.lastname}`,
                                    })}
                                </ButtonLink>
                            ))}
                        </Stack>
                    ) : (
                        <>
                            <Typography variant="body2" color="text.secondary">
                                {t(`myEvent.withoutBand.${path}`)}
                            </Typography>
                            {path === 'login' && (
                                <ButtonLink
                                    to="/login"
                                    search={{redirect: routerLocation.href}}
                                    variant="outlined"
                                    sx={{mt: 1.5, minHeight: 44}}>
                                    {t('user.login.login')}
                                </ButtonLink>
                            )}
                            {path !== 'login' && user.loggedIn && (
                                <ButtonLink
                                    to={'/user/$userId'}
                                    params={{userId: user.id}}
                                    variant="outlined"
                                    sx={{mt: 1.5, minHeight: 44}}>
                                    {t('personLink.own.title')}
                                </ButtonLink>
                            )}
                        </>
                    )}
                </Box>
            )}
        </Stack>
    )
}
