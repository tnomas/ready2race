import {IconButton, Tooltip} from '@mui/material'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {useTranslation} from 'react-i18next'
import {useLocation} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {IconButtonLink} from '@components/ui'
import {
    appSettingsVisible,
    areaCarryFrom,
    areaLink,
    EventPlace,
} from '../../pages/event/eventApps.ts'
import {useAppSettings} from './appSettingsContext.ts'

type Props = {
    eventId: string
    place: EventPlace
}

/**
 * „⚙" der geöffneten App (Design 5.2, ADR-0116): öffnet ihre Einstellungen als Seitenfläche über
 * dem Arbeitsbild. Es gibt keinen zweiten Weg dorthin. Zeitnahme und Livestream führen in ihren
 * Arbeitsplatz im Zustand „Einrichten" (Leitstand, Regie; ADR-0118).
 */
const AppSettingsButton = ({eventId, place}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const carry = areaCarryFrom(useLocation().search)
    const sheet = useAppSettings()
    const settings = place.app.settings
    if (!settings || !appSettingsVisible(place.app, user)) return null
    const label = t('apps.frame.appSettings', {app: t(place.app.nameKey)})

    if (settings.kind === 'target') {
        const active = place.area === null && settings.target.kind !== 'workplace'
        return (
            <Tooltip title={label}>
                <IconButtonLink
                    {...areaLink(eventId, settings.target, carry)}
                    color={'inherit'}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    sx={{cursor: 'pointer', bgcolor: active ? 'action.selected' : undefined}}>
                    <SettingsOutlined />
                </IconButtonLink>
            </Tooltip>
        )
    }

    const open = sheet.request?.app === place.app.id
    // Der Abschnitt des Bereichs, in dem man gerade ist (Regattabüro › Kasse → „Kasse").
    const section = settings.sections.find(s => s.area === place.area?.id)?.id
    return (
        <Tooltip title={label}>
            <IconButton
                color={'inherit'}
                aria-label={label}
                aria-haspopup={'dialog'}
                aria-expanded={open}
                onClick={() => sheet.open({app: place.app.id, section})}
                sx={{cursor: 'pointer', bgcolor: open ? 'action.selected' : undefined}}>
                <SettingsOutlined />
            </IconButton>
        </Tooltip>
    )
}

export default AppSettingsButton
