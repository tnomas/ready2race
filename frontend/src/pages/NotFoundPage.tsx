import {Box, Button, Stack, Typography} from '@mui/material'
import {AdminThemeScope} from '../theme/AdminThemeScope.tsx'
import PublicAppBar from '@components/appbar/PublicAppBar.tsx'
import {useNavigate, useRouterState} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import TravelExploreOutlined from '@mui/icons-material/TravelExploreOutlined'

/**
 * Unbekannte Adresse. Statt TanStacks englischem „Not Found" ohne Layout eine übersetzte Seite mit
 * Rückweg - in der Helfer-App zurück zur Weiche unter /app, sonst zur Startseite.
 */
const NotFoundPage = () => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const inApp = useRouterState({
        select: s => s.location.pathname === '/app' || s.location.pathname.startsWith('/app/'),
    })

    // Die Seite steht außerhalb jedes Layouts (TanStack rendert sie an der Wurzel): Sie bringt
    // deshalb die Designsprache der öffentlichen Seiten selbst mit und – außerhalb der Helfer-App –
    // deren Kopf, damit Logo, Sprache und Anmelden auch hier erreichbar sind.
    return (
        <AdminThemeScope>
            <Box sx={{bgcolor: 'canvas', minHeight: '100vh'}}>
                {!inApp && <PublicAppBar maxWidth={868} gutter={2} languageChoice={'always'} />}
                <Stack
                    component="main"
                    spacing={2}
                    alignItems="center"
                    justifyContent="center"
                    p={4}
                    sx={{minHeight: '50vh'}}>
                    <TravelExploreOutlined
                        aria-hidden
                        sx={{fontSize: 56, color: 'text.disabled'}}
                    />
                    <Typography variant="h1" textAlign="center">
                        {t('notFound.title')}
                    </Typography>
                    <Typography textAlign="center" sx={{maxWidth: 560}}>
                        {t('notFound.description')}
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="center">
                        <Button
                            variant="contained"
                            onClick={() => void navigate({to: inApp ? '/app' : '/'})}>
                            {inApp ? t('notFound.appHome') : t('notFound.home')}
                        </Button>
                        {!inApp && (
                            <Button
                                variant="outlined"
                                onClick={() => void navigate({to: '/results'})}>
                                {t('landing.liveEventsLink')}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Box>
        </AdminThemeScope>
    )
}

export default NotFoundPage
