import {Button, Paper, Stack, Typography} from '@mui/material'
import BlockIcon from '@mui/icons-material/Block'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import {statusTextColor} from '../../theme/themeColors.ts'

/**
 * Wer keine einzige Welt betreten darf, landet hier. Der Knopf meldet ab statt zurückzuführen:
 * Ein Zurück ohne Abmelden führt über die Weiche sofort wieder hierher.
 */
const ForbiddenPage = () => {
    const {t} = useTranslation()
    const user = useUser()

    return (
        <AppColumn>
            <AppPageHeader title={t('app.forbidden.title')} help />
            <Paper variant="outlined" sx={{p: 2}}>
                <Stack direction="row" spacing={2} alignItems="center">
                    <BlockIcon
                        aria-hidden
                        sx={{fontSize: 32, color: theme => statusTextColor(theme, 'error')}}
                    />
                    <Typography>{t('app.forbidden.message')}</Typography>
                </Stack>
            </Paper>
            <Button
                variant="contained"
                size="large"
                fullWidth
                onClick={() => 'logout' in user && user.logout(true)}>
                {t('user.settings.logout')}
            </Button>
        </AppColumn>
    )
}

export default ForbiddenPage
