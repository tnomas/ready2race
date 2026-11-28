import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded'
import type {SxProps, Theme} from '@mui/material'
import {useTranslation} from 'react-i18next'

/**
 * Das eine kleine Symbol „öffnet in eigenem Fenster“ (Spec 5.1) an jedem Weg in einen Arbeitsplatz:
 * App-Umschalter, Startseite, Schnellsprung, Einstellungsseite, Seitenleiste und Links im Rahmen.
 */
const WorkplaceWindowIcon = ({
    sx,
    decorative = false,
}: {
    sx?: SxProps<Theme>
    /** Trägt der Link den Hinweis schon (`aria-description`), bleibt das Symbol stumm. */
    decorative?: boolean
}) => {
    const {t} = useTranslation()
    return (
        <OpenInNewRounded
            titleAccess={decorative ? undefined : t('workplace.opensWindow')}
            aria-hidden={decorative ? true : undefined}
            sx={[
                {fontSize: '1em', verticalAlign: '-0.125em'},
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
        />
    )
}

export default WorkplaceWindowIcon
