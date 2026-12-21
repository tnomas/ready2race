import {useEffect, useState} from 'react'
import {Box} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getInstance} from '@api/sdk.gen.ts'

/**
 * Schmales Band auf jeder Seite eines gekennzeichneten Systems (`INSTANCE_LABEL`, ADR-0135):
 * „Testsystem – Daten können jederzeit gelöscht werden“. Es lässt sich nicht schließen. Ohne Kennzeichnung
 * (Echtsystem) oder ohne Antwort rendert es nichts.
 */
export const InstanceBand = () => {
    const {t} = useTranslation()
    const [label, setLabel] = useState<string | null>(null)

    useEffect(() => {
        let active = true
        getInstance()
            .then(({data}) => {
                if (active && data?.label) setLabel(data.label)
            })
            .catch(() => undefined)
        return () => {
            active = false
        }
    }, [])

    if (!label) return null
    return (
        <Box
            role="status"
            sx={{
                bgcolor: 'warning.main',
                color: 'warning.contrastText',
                textAlign: 'center',
                typography: 'caption',
                fontWeight: 600,
                py: 0.25,
                px: 2,
                pt: 'max(2px, env(safe-area-inset-top))',
            }}>
            {t('instance.band', {label})}
        </Box>
    )
}
