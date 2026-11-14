import {ReactNode, useEffect, useId, useState} from 'react'
import {Box, Button, Chip, CircularProgress, Collapse, Stack, Typography} from '@mui/material'
import CheckRounded from '@mui/icons-material/CheckRounded'
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded'
import {useTranslation} from 'react-i18next'

export type SettingStatus = 'idle' | 'saving' | 'saved' | 'error'

export type SettingRowProps = {
    /** Bezeichnung der Einstellung. */
    label: string
    /** Ein Satz zur Wirkung (höchstens 120 Zeichen, Design 7.2). */
    effect: string
    /** Die Stellen, an denen man die Wirkung sieht. */
    affects?: readonly string[]
    /** Längere Erklärung, eingeklappt hinter „Mehr dazu". */
    more?: ReactNode
    /** Das Bedienelement (nur wer ändern darf). */
    control?: ReactNode
    /** Der Wert als Text — Lesesicht ohne Bedienelement. */
    value?: ReactNode
    /** Geerbter bzw. wirksamer Wert („Vorgabe des Ausrichters: …"). */
    inherited?: ReactNode
    /** Rückmeldung des Speicherns an der Zeile. */
    status?: SettingStatus
    /** Inhalt in voller Breite unter der Zeile (Listen, Tabellen). */
    children?: ReactNode
    /** Bedienelement unter statt neben der Bezeichnung (breite Felder). */
    stacked?: boolean
    id?: string
}

/**
 * Eine Einstellung (Design 7.2, ADR-0116): Bezeichnung und Wert in einer Zeile, darunter genau
 * ein Satz zur Wirkung und „Wirkt auf", längere Erklärung hinter „Mehr dazu". Wer nicht ändern
 * darf, sieht den Wert als Text.
 *
 * Speichern geschieht an der Zeile selbst; die linke Kante leuchtet nach dem Speichern kurz auf
 * (die einzige Bewegung der Einstellungen: sie antwortet auf die eigene Handlung), ein Fehler
 * bleibt rot stehen, bis der nächste Versuch gelingt.
 */
export const SettingRow = ({
    label,
    effect,
    affects,
    more,
    control,
    value,
    inherited,
    status = 'idle',
    children,
    stacked = false,
    id,
}: SettingRowProps) => {
    const {t} = useTranslation()
    const [moreOpen, setMoreOpen] = useState(false)
    const moreId = useId()
    const labelId = useId()

    // „Gespeichert" verblasst nach kurzer Zeit; der Fehler bleibt.
    const [flash, setFlash] = useState(false)
    useEffect(() => {
        if (status !== 'saved') return
        setFlash(true)
        const timer = window.setTimeout(() => setFlash(false), 1600)
        return () => window.clearTimeout(timer)
    }, [status])

    const edge = status === 'error' ? 'error.main' : flash ? 'primary.main' : 'transparent'

    const statusMark = (
        <Box
            aria-live={'polite'}
            sx={{width: 20, height: 20, display: 'grid', placeItems: 'center', flexShrink: 0}}>
            {status === 'saving' && (
                <CircularProgress size={14} aria-label={t('settings.row.saving')} />
            )}
            {status === 'saved' && flash && (
                <CheckRounded
                    fontSize={'small'}
                    color={'primary'}
                    titleAccess={t('settings.row.saved')}
                />
            )}
            {status === 'error' && (
                <ErrorOutlineRounded
                    fontSize={'small'}
                    color={'error'}
                    titleAccess={t('settings.row.error')}
                />
            )}
        </Box>
    )

    const shown = control ?? (
        <Typography variant={'body2'} sx={{fontWeight: 600, textAlign: stacked ? 'left' : 'right'}}>
            {value}
        </Typography>
    )

    return (
        <Box
            id={id}
            role={'group'}
            aria-labelledby={labelId}
            sx={{
                position: 'relative',
                py: 2,
                pl: 2,
                pr: {xs: 0, sm: 1},
                borderLeft: 3,
                borderColor: edge,
                transition: 'border-color 600ms ease-out',
                '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
            }}>
            <Stack
                direction={stacked ? 'column' : {xs: 'column', sm: 'row'}}
                spacing={stacked ? 1 : {xs: 1, sm: 2}}
                alignItems={stacked ? 'stretch' : {xs: 'stretch', sm: 'center'}}>
                <Typography
                    id={labelId}
                    component={'div'}
                    sx={{flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.35}}>
                    {label}
                </Typography>
                <Stack
                    direction={'row'}
                    spacing={1}
                    alignItems={'center'}
                    justifyContent={stacked ? 'flex-start' : 'flex-end'}
                    sx={{flexShrink: 0, maxWidth: '100%'}}>
                    <Box sx={{minWidth: 0, maxWidth: '100%'}}>{shown}</Box>
                    {statusMark}
                </Stack>
            </Stack>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5, maxWidth: '62ch'}}>
                {effect}
            </Typography>
            {inherited && (
                <Typography variant={'body2'} sx={{mt: 0.5}}>
                    {inherited}
                </Typography>
            )}
            {(affects?.length || more) && (
                <Stack
                    direction={'row'}
                    alignItems={'center'}
                    flexWrap={'wrap'}
                    gap={0.75}
                    sx={{mt: 1}}>
                    {affects && affects.length > 0 && (
                        <>
                            <Typography variant={'caption'} color={'text.secondary'}>
                                {t('settings.row.affects')}
                            </Typography>
                            {affects.map(place => (
                                <Chip
                                    key={place}
                                    size={'small'}
                                    variant={'outlined'}
                                    label={place}
                                    sx={{height: 22, fontSize: '0.75rem'}}
                                />
                            ))}
                        </>
                    )}
                    {more && (
                        <Button
                            size={'small'}
                            onClick={() => setMoreOpen(o => !o)}
                            aria-expanded={moreOpen}
                            aria-controls={moreId}
                            sx={{ml: 'auto', minHeight: 32, cursor: 'pointer'}}>
                            {moreOpen ? t('settings.row.less') : t('settings.row.more')}
                        </Button>
                    )}
                </Stack>
            )}
            {more && (
                <Collapse in={moreOpen} id={moreId}>
                    <Typography
                        variant={'body2'}
                        color={'text.secondary'}
                        component={'div'}
                        sx={{mt: 1, maxWidth: '62ch'}}>
                        {more}
                    </Typography>
                </Collapse>
            )}
            {children && <Box sx={{mt: 1.5}}>{children}</Box>}
        </Box>
    )
}
