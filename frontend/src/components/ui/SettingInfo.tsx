import {ReactNode, useId, useState} from 'react'
import {Box, Chip, IconButton, Popover, Stack, Typography} from '@mui/material'
import InfoOutlined from '@mui/icons-material/InfoOutlined'
import {useTranslation} from 'react-i18next'

export type SettingInfoProps = {
    /** Bezeichnung der Einstellung (für den Namen des Knopfs). */
    label: string
    /** Die Stellen, an denen man die Wirkung sieht. */
    affects?: readonly string[]
    /** Längere Erklärung. */
    more?: ReactNode
}

/**
 * Das Info-Symbol an der Bezeichnung einer Einstellung (Spec 4.3): „Wirkt auf“ und die längere
 * Erklärung liegen in einem Popover statt als Markenreihe unter jeder Zeile. Ein echter Knopf, mit
 * Tastatur erreichbar; ohne Inhalt erscheint nichts.
 */
export const SettingInfo = ({label, affects, more}: SettingInfoProps) => {
    const {t} = useTranslation()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const popoverId = useId()
    const hasAffects = !!affects && affects.length > 0
    if (!hasAffects && !more) return null
    return (
        <>
            <IconButton
                size={'small'}
                onClick={e => setAnchor(e.currentTarget)}
                aria-label={t('settings.row.info', {label})}
                aria-haspopup={'dialog'}
                aria-expanded={anchor !== null}
                aria-controls={anchor ? popoverId : undefined}
                sx={{p: 0.25, color: 'text.secondary', cursor: 'pointer'}}>
                <InfoOutlined sx={{fontSize: 18}} />
            </IconButton>
            <Popover
                id={popoverId}
                open={anchor !== null}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{vertical: 'bottom', horizontal: 'left'}}
                transformOrigin={{vertical: 'top', horizontal: 'left'}}
                slotProps={{paper: {sx: {p: 2, maxWidth: 380}, role: 'dialog', 'aria-label': label}}}>
                <Stack spacing={1.25}>
                    {hasAffects && (
                        <Box>
                            <Typography variant={'caption'} color={'text.secondary'}>
                                {t('settings.row.affects')}
                            </Typography>
                            <Stack direction={'row'} flexWrap={'wrap'} gap={0.75} sx={{mt: 0.5}}>
                                {affects.map(place => (
                                    <Chip
                                        key={place}
                                        size={'small'}
                                        variant={'outlined'}
                                        label={place}
                                        sx={{height: 22, fontSize: '0.75rem'}}
                                    />
                                ))}
                            </Stack>
                        </Box>
                    )}
                    {more && (
                        <Typography variant={'body2'} component={'div'} color={'text.secondary'}>
                            {more}
                        </Typography>
                    )}
                </Stack>
            </Popover>
        </>
    )
}
