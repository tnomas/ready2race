import {useId, type ReactNode} from 'react'
import {Box, Button} from '@mui/material'
import ExpandMore from '@mui/icons-material/ExpandMore'

/** Beim Schließen werden die Inhalte ausgehängt. So enden auch laufende Abrufe. */
export function DisclosurePanel({
    title,
    open,
    onChange,
    children,
}: {
    title: string
    open: boolean
    onChange: (open: boolean) => void
    children: ReactNode
}) {
    const id = useId()
    const heading = id + '-heading'
    return (
        <Box
            component="section"
            data-disclosure=""
            aria-labelledby={heading}
            sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: 'background.paper',
                minWidth: 0,
            }}>
            <Button
                id={heading}
                type="button"
                fullWidth
                aria-controls={id}
                aria-expanded={open}
                onClick={() => onChange(!open)}
                sx={{
                    minHeight: 48,
                    justifyContent: 'space-between',
                    py: 1.5,
                    px: 2,
                    textAlign: 'left',
                    overflowWrap: 'anywhere',
                    borderRadius: 2,
                    '&.Mui-focusVisible': {outline: '2px solid currentColor', outlineOffset: -4},
                }}
                endIcon={<ExpandMore sx={{transform: open ? 'rotate(180deg)' : 'none'}} />}>
                {title}
            </Button>
            <Box id={id} role="region" aria-labelledby={heading} hidden={!open}>
                {open && children}
            </Box>
        </Box>
    )
}
