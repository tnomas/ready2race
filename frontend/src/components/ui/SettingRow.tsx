import {ReactNode, useEffect, useId, useState} from 'react'
import {Box, CircularProgress, Stack, Typography} from '@mui/material'
import CheckRounded from '@mui/icons-material/CheckRounded'
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded'
import {useTranslation} from 'react-i18next'
import {SettingInfo} from './SettingInfo.tsx'
import {settingFocusSx, useSettingFocus} from './settingFocus.ts'

export type SettingStatus = 'idle' | 'saving' | 'saved' | 'error'

export type SettingRowProps = {
    /** Bezeichnung der Einstellung. */
    label: string
    /** Ein Satz zur Wirkung (höchstens 90 Zeichen, Spec 4.7). */
    effect: string
    /** Die Stellen, an denen man die Wirkung sieht (im Info-Popover). */
    affects?: readonly string[]
    /** Längere Erklärung (im Info-Popover). */
    more?: ReactNode
    /** Das Bedienelement (nur wer ändern darf). */
    control?: ReactNode
    /** Der Wert als Text — Lesesicht ohne Bedienelement. */
    value?: ReactNode
    /** Geerbter bzw. wirksamer Wert („Vorgabe des Ausrichters: …"). */
    inherited?: ReactNode
    /** Rückmeldung des Speicherns an der Zeile. */
    status?: SettingStatus
    /**
     * Was beim letzten Versuch schiefging (Grund, zuletzt gespeicherter Wert); bleibt stehen, bis
     * der nächste Versuch gelingt.
     */
    errorText?: ReactNode
    /** Inhalt in voller Breite unter der Zeile (Listen, Tabellen). */
    children?: ReactNode
    /** Bedienelement unter statt neben der Bezeichnung (breite Felder, Gruppen von Feldern). */
    stacked?: boolean
    id?: string
    /** Kennung im Katalog der Einstellungen: Sprungziel der Suche (`?focus=`). */
    settingId?: string
}

/**
 * Eine Einstellung (Spec 4.3): links Bezeichnung mit Info-Symbol und ein Satz zur Wirkung, rechts
 * das Bedienelement. „Wirkt auf" und „Mehr dazu" liegen hinter dem Info-Symbol. Wer nicht ändern
 * darf, sieht den Wert als Text.
 *
 * Speichern geschieht an der Zeile selbst; die linke Kante leuchtet nach dem Speichern kurz auf
 * (die einzige Bewegung der Einstellungen: sie antwortet auf die eigene Handlung), ein Fehler
 * bleibt rot stehen, bis der nächste Versuch gelingt.
 *
 * Ein Suchtreffer (`settingId` = `?focus=`) trägt einen festen Rahmen und scrollt ins Bild.
 *
 * Die Wurzel trägt `data-setting-row`: `SettingGroup` rückt nur fremde Inhalte ein, Zeilen nicht.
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
    errorText,
    children,
    stacked = false,
    id,
    settingId,
}: SettingRowProps) => {
    const {t} = useTranslation()
    const labelId = useId()
    const {ref, focused} = useSettingFocus<HTMLDivElement>(settingId)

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

    const effectLine = (
        <Typography
            variant={'body2'}
            color={'text.secondary'}
            sx={{fontSize: '0.8125rem', lineHeight: 1.35, mt: 0.25, maxWidth: '70ch'}}>
            {effect}
        </Typography>
    )

    return (
        <Box
            ref={ref}
            id={id}
            role={'group'}
            aria-labelledby={labelId}
            data-setting-row={''}
            data-setting-id={settingId}
            data-setting-focused={focused ? '' : undefined}
            sx={{
                ...(focused ? settingFocusSx : {}),
                scrollMarginTop: 16,
                position: 'relative',
                py: 0.75,
                pl: {xs: 1.5, sm: 2},
                pr: {xs: 1, sm: 1.5},
                borderLeft: 3,
                borderColor: edge,
                transition: 'border-color 600ms ease-out',
                '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
            }}>
            <Stack
                direction={stacked ? 'column' : 'row'}
                flexWrap={stacked ? 'nowrap' : 'wrap'}
                columnGap={2}
                rowGap={0.75}
                alignItems={stacked ? 'stretch' : 'center'}>
                <Box sx={{flex: stacked ? 'none' : '1 1 160px', minWidth: 0}}>
                    <Stack direction={'row'} alignItems={'center'} spacing={0.25}>
                        <Typography
                            id={labelId}
                            component={'div'}
                            sx={{fontWeight: 600, fontSize: '0.9375rem', lineHeight: 1.3}}>
                            {label}
                        </Typography>
                        <SettingInfo label={label} affects={affects} more={more} />
                    </Stack>
                    {!stacked && effectLine}
                </Box>
                <Stack
                    direction={'row'}
                    spacing={1}
                    alignItems={'center'}
                    justifyContent={stacked ? 'flex-start' : 'flex-end'}
                    sx={{
                        flex: '0 1 auto',
                        minWidth: 0,
                        maxWidth: '100%',
                        ml: stacked ? 0 : 'auto',
                    }}>
                    <Box sx={{minWidth: 0, maxWidth: '100%'}}>{shown}</Box>
                    {statusMark}
                </Stack>
            </Stack>
            {stacked && effectLine}
            {inherited && (
                <Typography variant={'body2'} sx={{mt: 0.5, fontSize: '0.8125rem'}}>
                    {inherited}
                </Typography>
            )}
            {status === 'error' && errorText && (
                <Typography
                    variant={'body2'}
                    color={'error'}
                    role={'alert'}
                    sx={{mt: 0.5, fontSize: '0.8125rem'}}>
                    {errorText}
                </Typography>
            )}
            {children && <Box sx={{mt: 1}}>{children}</Box>}
        </Box>
    )
}
