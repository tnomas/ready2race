import {Typography} from '@mui/material'
import {PropsWithChildren} from 'react'

type Props = PropsWithChildren<{
    /** Die ruhige Frage, z. B. „Sie haben noch kein Konto?". */
    message: string
}>

/**
 * Eine Zeile mit dem Weg zur jeweils anderen Konto-Seite: Frage in `text.secondary`, dahinter der
 * Verweis (`TextLink`), der sie beantwortet. Steht direkt unter der Karte von Anmeldung und
 * Registrierung (`SimpleFormLayout`, `below`) und am Ende der Startseite.
 */
const AccountHint = ({message, children}: Props) => (
    <Typography variant={'body2'} color={'text.secondary'}>
        {message} {children}
    </Typography>
)

export default AccountHint
