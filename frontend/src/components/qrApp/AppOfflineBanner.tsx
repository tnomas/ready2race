import {Alert, AlertTitle} from '@mui/material'
import WifiOffIcon from '@mui/icons-material/WifiOff'
import {useTranslation} from 'react-i18next'
import {useOnline} from '@pwa/useOnline.ts'

/**
 * Sagt auf jeder Seite der Helfer-App in Worten, dass gerade kein Netz da ist – und was das heißt.
 * Ohne ihn endet jeder Tipp im selben Fehler-Toast, und niemand erfährt, dass Warten hilft.
 */
const AppOfflineBanner = () => {
    const {t} = useTranslation()
    const online = useOnline()
    if (online) return null
    return (
        <Alert
            severity="warning"
            icon={<WifiOffIcon />}
            role="status"
            sx={{width: 1, maxWidth: 640, mx: 'auto', mb: 2}}>
            <AlertTitle>{t('app.offline.title')}</AlertTitle>
            {t('app.offline.message')}
        </Alert>
    )
}

export default AppOfflineBanner
