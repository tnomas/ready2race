import {Box, Stack, Typography} from '@mui/material'
import type {ReactNode} from 'react'
import {ErrorOutline, InfoOutlined} from '@mui/icons-material'

export type CheckItem = {
    id: string
    title: string
    detail?: ReactNode
    severity: 'warning' | 'error' | 'info'
    action?: ReactNode
}

/** Kompakte Befunde mit sichtbarem Text und Symbol. Farbe allein trägt keine Information. */
export function CheckPanel({items}: {items: CheckItem[]}) {
    if (!items.length) return null
    return (
        <Stack component="ul" sx={{listStyle: 'none', p: 0, m: 0}}>
            {items.map(item => (
                <Stack
                    component="li"
                    key={item.id}
                    direction="row"
                    spacing={1.5}
                    sx={{py: 1.25, borderTop: 1, borderColor: 'divider', alignItems: 'flex-start'}}>
                    <Box sx={{display: 'flex', pt: 0.25, color: item.severity + '.main'}}>
                        {item.severity === 'info' ? (
                            <InfoOutlined fontSize="small" />
                        ) : (
                            <ErrorOutline fontSize="small" />
                        )}
                    </Box>
                    <Box sx={{flex: 1, minWidth: 0, overflowWrap: 'anywhere'}}>
                        <Typography fontWeight={600} variant="body2">
                            {item.title}
                        </Typography>
                        {item.detail && (
                            <Box sx={{typography: 'body2', color: 'text.secondary', mt: 0.25}}>
                                {item.detail}
                            </Box>
                        )}
                        {item.action}
                    </Box>
                </Stack>
            ))}
        </Stack>
    )
}
