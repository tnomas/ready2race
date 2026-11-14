import {ReactNode} from 'react'
import type {ButtonProps} from '@mui/material'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'
import {writeRememberedEvent} from '@components/qrApp/appMemory.ts'
import {browserStore} from '@utils/navigation/lastEvent.ts'
import {
    AreaTarget,
    areaLink,
    carriesEventToHelperApp,
    opensNewWindow,
} from '../../../pages/event/eventApps.ts'

/**
 * Was ein Link auf einen App-Bereich braucht: Router-Ziel, ob ein neues Fenster aufgeht (nur die
 * Helfer-App, eine eigene PWA mit eigener Sitzung) und den Klick, der die Veranstaltung ins
 * Gerätegedächtnis der Helfer-App legt — so öffnet sie dieselbe Veranstaltung, aus der man kam.
 */
export const rememberForHelperApp = (eventId: string, target: AreaTarget): void => {
    if (!carriesEventToHelperApp(target)) return
    const store = browserStore()
    if (!store) return
    try {
        writeRememberedEvent(eventId, store)
    } catch {
        // ohne Speicher wählt die Helfer-App selbst
    }
}

export const areaLinkProps = (eventId: string, target: AreaTarget) => {
    const newWindow = opensNewWindow(target)
    return {
        ...areaLink(eventId, target),
        ...(newWindow ? {target: '_blank', rel: 'noopener'} : {}),
        onClick: () => rememberForHelperApp(eventId, target),
        newWindow,
    }
}

type Props = {
    eventId: string
    target: AreaTarget
    children: ReactNode
} & Pick<ButtonProps, 'variant' | 'size' | 'startIcon' | 'fullWidth' | 'sx'>

/** Knopf auf einen App-Bereich; fremde Oberflächen mit Hinweis „neues Fenster". */
const AreaButton = ({eventId, target, children, ...buttonProps}: Props) => {
    const {t} = useTranslation()
    const {newWindow, ...link} = areaLinkProps(eventId, target)
    return (
        <ButtonLink
            {...link}
            {...buttonProps}
            endIcon={newWindow ? <OpenInNewIcon /> : undefined}
            aria-description={newWindow ? t('apps.frame.newWindow') : undefined}
            sx={{cursor: 'pointer', ...buttonProps.sx}}>
            {children}
        </ButtonLink>
    )
}

export default AreaButton
