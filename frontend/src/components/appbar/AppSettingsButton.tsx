import {lazy, Suspense, useState} from 'react'
import {IconButton, Tooltip} from '@mui/material'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {IconButtonLink} from '@components/ui'
import {loadChunk} from '@utils/chunkReload.ts'
import {useLocation} from '@tanstack/react-router'
import {
    appSettingsVisible,
    areaCarryFrom,
    areaLink,
    EventPlace,
} from '../../pages/event/eventApps.ts'

const CheckSeverityDialog = lazy(() =>
    loadChunk(() => import('@components/event/liveDashboard/CheckSeverityDialog.tsx')),
)

type Props = {
    eventId: string
    place: EventPlace
}

/**
 * „⚙" der geöffneten App (Design 5.2): ihre Einstellungen, an genau einer Stelle. In Stufe A1
 * sind das die Einstellungen der Veranstaltung (Regattabüro), „Prüfungen verwalten"
 * (Schiedsrichter) und der Reiter „Einstellungen" der Materialvermietung; A3 baut sie je App aus.
 */
const AppSettingsButton = ({eventId, place}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const [dialogOpen, setDialogOpen] = useState(false)
    const carry = areaCarryFrom(useLocation().search)
    const settings = place.app.settings
    if (!settings || !appSettingsVisible(place.app, user)) return null
    const label = t('apps.frame.appSettings', {app: t(place.app.nameKey)})

    if (settings.kind === 'target') {
        const active = place.area === null
        return (
            <Tooltip title={label}>
                <IconButtonLink
                    {...areaLink(eventId, settings.target, carry)}
                    color={'inherit'}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    sx={{
                        cursor: 'pointer',
                        bgcolor: active ? 'action.selected' : undefined,
                    }}>
                    <SettingsOutlined />
                </IconButtonLink>
            </Tooltip>
        )
    }

    return (
        <>
            <Tooltip title={label}>
                <IconButton
                    color={'inherit'}
                    aria-label={label}
                    aria-haspopup={'dialog'}
                    aria-expanded={dialogOpen}
                    onClick={() => setDialogOpen(true)}
                    sx={{cursor: 'pointer'}}>
                    <SettingsOutlined />
                </IconButton>
            </Tooltip>
            {dialogOpen && (
                <Suspense fallback={null}>
                    <CheckSeverityDialog
                        open={dialogOpen}
                        onClose={() => setDialogOpen(false)}
                        eventId={eventId}
                    />
                </Suspense>
            )}
        </>
    )
}

export default AppSettingsButton
