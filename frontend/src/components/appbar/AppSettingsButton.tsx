import {Tooltip} from '@mui/material'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {useTranslation} from 'react-i18next'
import {useLocation, useRouter} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {IconButtonLink} from '@components/ui'
import {
    areaCarryFrom,
    EventLocation,
    EventPlace,
    settingsLinkFor,
} from '../../pages/event/eventApps.ts'
import {fromOf} from '../../pages/event/eventSettingsPageLogic.ts'

type Props = {
    eventId: string
    /** Wo man laut Adresse ist (`settings` auf der Einstellungsseite selbst). */
    location: EventLocation
    place: EventPlace | null
}

/**
 * Das eine Zahnrad der Kopfleiste (Spec 4.1): ein Link auf die Einstellungsseite, in den Abschnitt
 * des Bereichs, in dem man ist, sonst in den ersten sichtbaren. Es erscheint, sobald die Person
 * einen Eintrag der Seite sieht, und verlässt die Hauptanwendung nie. Der Rückweg (`?from=`) ist
 * die Stelle, von der man kam.
 */
const AppSettingsButton = ({eventId, location, place}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const router = useRouter()
    const current = useLocation()
    const link = settingsLinkFor(eventId, place, user)
    if (link === null) return null
    const onPage = location.segment === 'settings'
    const search = current.search as Record<string, unknown>
    const from = onPage
        ? typeof search.from === 'string'
            ? search.from
            : undefined
        : fromOf(current.href, router.basepath)
    const label = t('apps.frame.settings')
    return (
        <Tooltip title={label}>
            <IconButtonLink
                {...link}
                search={{from, ...areaCarryFrom(search)}}
                color={'inherit'}
                aria-label={label}
                aria-current={onPage ? 'page' : undefined}
                sx={{cursor: 'pointer', bgcolor: onPage ? 'action.selected' : undefined}}>
                <SettingsOutlined />
            </IconButtonLink>
        </Tooltip>
    )
}

export default AppSettingsButton
