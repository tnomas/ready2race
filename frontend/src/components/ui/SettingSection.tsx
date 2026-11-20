import {ReactNode, useId, useState} from 'react'
import {Box, Button, Collapse, Divider, Stack, Typography} from '@mui/material'
import LockOutlined from '@mui/icons-material/LockOutlined'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import {useTranslation} from 'react-i18next'
import {flattenChildren} from './flattenChildren.ts'

export type SettingSectionProps = {
    title: string
    /** Ein Satz, wofür der Abschnitt da ist. */
    description?: string
    /** Werte ohne Bedienelemente: einmal oben gesagt statt an jeder Zeile. */
    readOnly?: boolean
    /** Wer statt der Wettkampfleitung ändern darf (Satz unter der Überschrift). */
    readOnlyNote?: string
    /** Höchstens sieben Einstellungen (Design 7.2). */
    children: ReactNode
    /** Selteneres, eingeklappt unter „Erweitert". */
    advanced?: ReactNode
    /**
     * Breite Fläche (Arbeitsplatz statt Seitenfläche): ab `lg` stehen die Zeilen in zwei Spalten,
     * statt eine schmale Spalte am linken Rand zu lassen.
     */
    wide?: boolean
    id?: string
}

/**
 * Ein Abschnitt der Einstellungen (ADR-0116): Überschrift, die Zeilen untereinander mit feinen
 * Trennlinien, darunter eingeklappt „Erweitert". Schalter, die ganze Blöcke steuern, stehen als
 * erste Zeile — der Abschnitt sortiert nicht selbst, die Reihenfolge ist Entscheidung des Inhalts.
 */
export const SettingSection = ({
    title,
    description,
    readOnly = false,
    readOnlyNote,
    children,
    advanced,
    wide = false,
    id,
}: SettingSectionProps) => {
    const {t} = useTranslation()
    const [advancedOpen, setAdvancedOpen] = useState(false)
    const advancedId = useId()
    const headingId = useId()
    const rows = flattenChildren(children)
    const advancedRows = flattenChildren(advanced)

    return (
        <Box component={'section'} id={id} aria-labelledby={headingId} sx={{scrollMarginTop: 8}}>
            <Typography id={headingId} variant={'h3'} sx={{fontSize: '1.15rem', fontWeight: 700}}>
                {title}
            </Typography>
            {description && (
                <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5}}>
                    {description}
                </Typography>
            )}
            {readOnly && (
                <Stack
                    direction={'row'}
                    spacing={1}
                    alignItems={'center'}
                    sx={{mt: 1, color: 'text.secondary'}}>
                    <LockOutlined sx={{fontSize: 16}} />
                    <Typography variant={'caption'}>
                        {readOnlyNote ?? t('settings.section.readOnly')}
                    </Typography>
                </Stack>
            )}
            {wide ? (
                <Box
                    sx={{
                        mt: 1,
                        display: 'grid',
                        gridTemplateColumns: {xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))'},
                        columnGap: 5,
                        '& > *': {borderBottom: 1, borderColor: 'divider'},
                    }}>
                    {rows}
                </Box>
            ) : (
                <Stack divider={<Divider flexItem />} sx={{mt: 1}}>
                    {rows}
                </Stack>
            )}
            {advancedRows.length > 0 && (
                // Selteneres sichtbar abgesetzt: eigene Fläche mit Linie links, damit man beim
                // Aufklappen sieht, wo die üblichen Einstellungen enden.
                <Box sx={{mt: 1, borderTop: 1, borderColor: 'divider', pt: 0.5}}>
                    <Button
                        size={'small'}
                        onClick={() => setAdvancedOpen(o => !o)}
                        aria-expanded={advancedOpen}
                        aria-controls={advancedId}
                        endIcon={
                            <ExpandMoreRounded
                                sx={{
                                    transform: advancedOpen ? 'rotate(180deg)' : 'none',
                                    transition: 'transform 150ms',
                                }}
                            />
                        }
                        sx={{minHeight: 36, cursor: 'pointer'}}>
                        {t('settings.section.advanced')}
                    </Button>
                    <Collapse in={advancedOpen} id={advancedId}>
                        <Stack
                            divider={<Divider flexItem />}
                            sx={{
                                mt: 0.5,
                                pl: {xs: 1.5, sm: 2},
                                borderLeft: 3,
                                borderColor: 'divider',
                                bgcolor: 'action.hover',
                                borderRadius: '0 4px 4px 0',
                            }}>
                            {advancedRows}
                        </Stack>
                    </Collapse>
                </Box>
            )}
        </Box>
    )
}
