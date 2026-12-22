import {Card, CardContent, Grid2, Stack, Typography} from '@mui/material'
import {EmojiEventsOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'

/**
 * Die ersten Sekunden nach der Anmeldung für ein Konto ohne Verwaltungsaufgabe: wo man ist, was
 * dieses Konto kann und was fehlt, wenn man eigentlich für einen Verein oder im Regattabüro
 * arbeiten soll. Ohne diese Karte stand hier eine leere Übersicht mit „Meine Aufgaben (0)“.
 */
export const PersonalStartCard = () => {
    const {t} = useTranslation()
    return (
        <Grid2 size={12}>
            <Card>
                <CardContent sx={{p: {xs: 2, md: 3}, '&:last-child': {pb: {xs: 2, md: 3}}}}>
                    <Stack spacing={1.5} sx={{maxWidth: '68ch'}}>
                        <Typography variant={'h2'}>{t('dashboard.personal.title')}</Typography>
                        <Typography>{t('dashboard.personal.body')}</Typography>
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('dashboard.personal.missing')}
                        </Typography>
                        <Stack direction={'row'} gap={1} flexWrap={'wrap'} sx={{pt: 0.5}}>
                            <ButtonLink
                                to={'/results'}
                                variant={'contained'}
                                startIcon={<EmojiEventsOutlined />}>
                                {t('landing.liveEventsLink')}
                            </ButtonLink>
                            <ButtonLink
                                to={'/help/$topic'}
                                params={{topic: 'role-athlete'}}
                                variant={'outlined'}>
                                {t('dashboard.personal.help')}
                            </ButtonLink>
                        </Stack>
                    </Stack>
                </CardContent>
            </Card>
        </Grid2>
    )
}
