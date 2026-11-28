import {isValidElement, ReactNode, useCallback, useId, useState} from 'react'
import {Box, Button, Collapse, Stack, Typography} from '@mui/material'
import LockOutlined from '@mui/icons-material/LockOutlined'
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import {useTranslation} from 'react-i18next'
import {flattenChildren} from './flattenChildren.ts'
import {SettingGroup} from './SettingGroup.tsx'
import {SettingRevealContext} from './settingFocus.ts'

/**
 * Lose Zeilen hintereinander bilden eine Gruppe ohne Titel; eine `SettingGroup` steht für sich.
 * So sieht jeder Abschnitt gleich aus, ohne dass jeder Inhalt seine Zeilen selbst gruppiert.
 */
const asGroups = (nodes: ReactNode[]): ReactNode[] => {
    const groups: ReactNode[] = []
    let loose: ReactNode[] = []
    const flush = () => {
        if (loose.length === 0) return
        groups.push(<SettingGroup key={`loose-${groups.length}`}>{loose}</SettingGroup>)
        loose = []
    }
    for (const node of nodes) {
        if (isValidElement(node) && node.type === SettingGroup) {
            flush()
            groups.push(node)
        } else {
            loose.push(node)
        }
    }
    flush()
    return groups
}

export type SettingSectionProps = {
    title: string
    /** Ein Satz, wofür der Abschnitt da ist. */
    description?: string
    /** Werte ohne Bedienelemente: einmal oben gesagt statt an jeder Zeile. */
    readOnly?: boolean
    /** Wer statt der Wettkampfleitung ändern darf (Satz unter der Überschrift). */
    readOnlyNote?: string
    /** Zeilen und Gruppen (`SettingGroup`); lose Zeilen werden zu einer Gruppe ohne Titel. */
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
 * Ein Abschnitt der Einstellungen (ADR-0116, Spec 4.3): Überschrift, darunter die Gruppen
 * (umrandete Flächen, Zeilen durch Linien getrennt), zuletzt eingeklappt „Erweitert". Schalter, die
 * ganze Blöcke steuern, stehen als erste Zeile — der Abschnitt sortiert nicht selbst, die
 * Reihenfolge ist Entscheidung des Inhalts.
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
    // Ein Suchtreffer unter „Erweitert“ klappt den Bereich auf (stabil, damit die Zeile nicht neu
    // scrollt).
    const revealAdvanced = useCallback(() => setAdvancedOpen(true), [])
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
                <Stack spacing={2} sx={{mt: 1.5}}>
                    {asGroups(rows)}
                </Stack>
            )}
            {advancedRows.length > 0 && (
                <Box sx={{mt: 1}}>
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
                        <SettingRevealContext.Provider value={revealAdvanced}>
                            <Stack spacing={2} sx={{mt: 0.5}}>
                                {asGroups(advancedRows)}
                            </Stack>
                        </SettingRevealContext.Provider>
                    </Collapse>
                </Box>
            )}
        </Box>
    )
}
