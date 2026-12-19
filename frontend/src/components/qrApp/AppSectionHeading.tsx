import {Typography} from '@mui/material'

/**
 * Zwischenzeile über einer Gruppe von Karten oder Zeilen der Helfer-App („Im Betrieb“, „Weitere
 * Posten“): Satzschreibung in `text.secondary`, keine Versalien. Semantisch ein `h2` unter dem
 * `h1` aus `AppPageHeader`.
 */
const AppSectionHeading = ({children}: {children: string}) => (
    <Typography variant="subtitle2" color="text.secondary" component="h2">
        {children}
    </Typography>
)

export default AppSectionHeading
