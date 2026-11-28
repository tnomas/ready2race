import {ReactNode, useId} from 'react'
import {Box, Divider, Stack, Typography} from '@mui/material'
import {flattenChildren} from './flattenChildren.ts'

export type SettingGroupProps = {
    /** Kleine Überschrift über der Fläche (ohne: eine Gruppe ohne Titel). */
    title?: string
    children: ReactNode
}

/**
 * Zusammengehörige Einstellungen (Spec 4.3): eine umrandete Fläche, die Zeilen durch Linien
 * getrennt, darüber eine kleine Überschrift. Inhalte, die keine Zeile sind (Hinweise, Tabellen,
 * Felder ohne `SettingRow`), werden eingerückt, damit sie nicht am Rand kleben.
 */
export const SettingGroup = ({title, children}: SettingGroupProps) => {
    const titleId = useId()
    const rows = flattenChildren(children)
    if (rows.length === 0) return null
    return (
        <Box role={title ? 'group' : undefined} aria-labelledby={title ? titleId : undefined}>
            {title && (
                <Typography
                    id={titleId}
                    component={'div'}
                    variant={'subtitle2'}
                    color={'text.secondary'}
                    sx={{mb: 0.5, fontWeight: 600}}>
                    {title}
                </Typography>
            )}
            <Stack
                divider={<Divider flexItem />}
                sx={{
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                    overflow: 'hidden',
                    '& > :not([data-setting-row]):not(hr)': {px: {xs: 1.5, sm: 2}, py: 1.5},
                }}>
                {rows}
            </Stack>
        </Box>
    )
}
