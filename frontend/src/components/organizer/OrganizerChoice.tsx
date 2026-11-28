import {Card, CardActionArea, CardContent, Stack, Typography} from '@mui/material'
import Storefront from '@mui/icons-material/Storefront'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {PageHeader} from '@components/ui'

/**
 * Auswahl des Ausrichters der Verwaltung (ADR-0127): steht im Bereich „Ausrichter“ statt der Seite, solange
 * jemand mehrere Ausrichter erreicht und keinen gewählt hat – statt eines 400 `ORGANIZER_REQUIRED` als
 * Fehlerseite. Die Wahl schreibt `selectOrganizer` (die eine Stelle); danach erscheint die Seite.
 */
const OrganizerChoice = () => {
    const {t} = useTranslation()
    const user = useUser()
    if (!user.loggedIn) return null
    return (
        <Stack spacing={2} sx={{maxWidth: 720}}>
            <PageHeader
                title={t('organizer.choice.title')}
                subtitle={t('organizer.choice.effect')}
            />
            {user.organizers.map(organizer => (
                <Card key={organizer.id} variant={'outlined'}>
                    <CardActionArea
                        onClick={() => user.selectOrganizer(organizer.id)}
                        sx={{cursor: 'pointer'}}>
                        <CardContent>
                            <Stack direction={'row'} spacing={2} alignItems={'center'}>
                                <Storefront color={'primary'} />
                                <Stack sx={{minWidth: 0}}>
                                    <Typography variant={'subtitle1'} fontWeight={600} noWrap>
                                        {organizer.name ?? organizer.id}
                                    </Typography>
                                    {organizer.shortName && (
                                        <Typography variant={'body2'} color={'text.secondary'}>
                                            /o/{organizer.shortName}
                                        </Typography>
                                    )}
                                </Stack>
                            </Stack>
                        </CardContent>
                    </CardActionArea>
                </Card>
            ))}
        </Stack>
    )
}

export default OrganizerChoice
