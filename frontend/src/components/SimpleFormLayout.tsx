import {Box, Card, Stack} from '@mui/material'
import {PropsWithChildren, ReactNode} from 'react'

type Props = PropsWithChildren & {
    maxWidth: number
    /**
     * Verweis direkt unter der Karte, in ihrer Breite: „Noch kein Konto? Registrieren" bei der
     * Anmeldung, „Schon ein Konto? Anmelden" bei der Registrierung (`AccountHint`).
     */
    below?: ReactNode
}

/**
 * Die Karte der Konto-Seiten (Anmeldung, Registrierung, Passwort, Einladung): mittig, oben in der
 * Seite mit etwas Luft zum Kopf, Rahmen und Radius aus dem Theme. Was zur Karte gehört, aber nicht
 * hinein (der Weg zur jeweils anderen Seite), steht als `below` unmittelbar darunter.
 */
const SimpleFormLayout = ({children, maxWidth, below}: Props) => {
    return (
        <Stack sx={{alignItems: 'center', pt: {xs: 1, sm: 4, md: 6}, pb: {xs: 2, sm: 4}}}>
            <Card
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    boxSizing: 'border-box',
                    width: '100%',
                    maxWidth: maxWidth,
                    padding: {xs: 2.5, sm: 3},
                }}>
                {children}
            </Card>
            {below && <Box sx={{width: '100%', maxWidth, mt: 2, textAlign: 'center'}}>{below}</Box>}
        </Stack>
    )
}

export default SimpleFormLayout
