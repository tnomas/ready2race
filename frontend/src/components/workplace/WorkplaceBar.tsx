import {ReactNode} from 'react'
import {Box, Button, IconButton, Stack, SxProps, Theme, Tooltip, Typography} from '@mui/material'
import CheckIcon from '@mui/icons-material/Check'
import CloseRounded from '@mui/icons-material/CloseRounded'
import FullscreenIcon from '@mui/icons-material/Fullscreen'
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {useTranslation} from 'react-i18next'
import UserWidget from '@components/appbar/UserWidget.tsx'

/**
 * Was „Schließen“ im Kopf ist: ein Knopf (Fenster schließen, auf die Startseite, im Leitstand der
 * Helfer-App zur Postenwahl) oder – wer nur diesen Arbeitsplatz bedient – das Konto-Menü.
 */
export type WorkplaceCloseAction = {kind: 'button'; onClick: () => void} | {kind: 'account'}

export type WorkplaceBarProps = {
    /** Name des Arbeitsplatzes („Leitstand“, „Regie“, „Sprecher“). */
    title: string
    eventName?: string | null
    /** Zustandsmarken des Arbeitsplatzes (Verbunden, Live …), ganz links in der rechten Gruppe. */
    status?: ReactNode
    /**
     * Das Zahnrad, der einzige Weg zu den Einstellungen des Arbeitsplatzes. Aktiv (Leitstand und
     * Regie im Zustand „Einrichten“) steht dort „Fertig“. Fehlt es, darf die Person nichts einstellen.
     */
    settings?: {active: boolean; onToggle: () => void; label: string}
    /** Vollbild, wo es das gibt. */
    fullscreen?: {active: boolean; onToggle: () => void}
    close: WorkplaceCloseAction
    /** Eigenes des Arbeitsplatzes zwischen Name und rechter Gruppe (Szenen, Uhr, „Als Nächstes“). */
    children?: ReactNode
    /** Kleid des Arbeitsplatzes (Hintergrund, Rand, Schrift). */
    sx?: SxProps<Theme>
}

const ICON_SX = {width: 44, height: 44, cursor: 'pointer'} as const

/**
 * Der eine Kopf von Leitstand, Regie und Sprecher (Spec 5.3): links Name und Veranstaltung, rechts
 * in fester Reihenfolge Zustand, Zahnrad, Vollbild, Schließen. Das Kleid bleibt je Arbeitsplatz
 * (`sx`); die Knöpfe erben dessen Schrift. Schmal folgen Zustand und Mittelteil unter Titel und Knöpfen.
 */
const WorkplaceBar = ({
    title,
    eventName,
    status,
    settings,
    fullscreen,
    close,
    children,
    sx,
}: WorkplaceBarProps) => {
    const {t} = useTranslation()
    const closeLabel = t('workplace.close')
    const fullscreenLabel = t('workplace.fullscreen')
    return (
        <Stack
            component={'header'}
            direction={'row'}
            alignItems={'center'}
            flexWrap={'wrap'}
            useFlexGap
            columnGap={{xs: 0.75, sm: 1.5}}
            rowGap={0.5}
            data-workplace-bar
            sx={[
                {
                    px: {xs: 1, sm: 1.5},
                    py: 0.75,
                    borderBottom: 1,
                    borderColor: 'divider',
                    flexShrink: 0,
                    minWidth: 0,
                },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}>
            <Box
                sx={{
                    minWidth: 0,
                    flex: {xs: '1 1 0', lg: children ? '0 1 auto' : '1 1 0'},
                    maxWidth: {lg: children ? '28%' : 'none'},
                }}>
                <Typography
                    component={'h1'}
                    title={title}
                    variant={'subtitle1'}
                    noWrap
                    sx={{fontWeight: 800, lineHeight: 1.2}}>
                    {title}
                </Typography>
                <Typography
                    variant={'caption'}
                    title={eventName ?? undefined}
                    noWrap
                    sx={{display: 'block', opacity: 0.75, lineHeight: 1.3}}>
                    {eventName ?? ''}
                </Typography>
            </Box>
            {children && (
                <Box
                    sx={{
                        minWidth: 0,
                        flex: {xs: '1 1 100%', lg: '1 1 0'},
                        order: {xs: 10, lg: 0},
                        display: 'flex',
                        flexWrap: {xs: 'wrap', lg: 'nowrap'},
                        alignItems: 'center',
                        gap: 1,
                    }}>
                    {children}
                </Box>
            )}
            {status && (
                <Stack
                    direction="row"
                    alignItems="center"
                    gap={0.5}
                    flexWrap="wrap"
                    sx={{
                        minWidth: 0,
                        maxWidth: {xs: '100%', sm: '40%', lg: '30%'},
                        order: {xs: 5, sm: 0},
                        flex: {xs: '1 1 100%', sm: '0 1 auto'},
                        ml: {sm: 'auto'},
                        justifyContent: {xs: 'flex-start', sm: 'flex-end'},
                        '&:empty': {display: 'none'},
                        '& .MuiChip-root': {maxWidth: '100%'},
                    }}>
                    {status}
                </Stack>
            )}
            <Stack
                direction="row"
                alignItems="center"
                gap={0.5}
                sx={{
                    flexShrink: 0,
                    ml: status ? 0 : 'auto',
                    minWidth: 0,
                    maxWidth: '100%',
                    flexWrap: 'wrap',
                    justifyContent: 'flex-end',
                    '& .MuiIconButton-root': {
                        minWidth: {xs: 44, sm: 40},
                        minHeight: {xs: 44, sm: 40},
                    },
                }}>
                {settings &&
                    (settings.active ? (
                        <Button
                            onClick={settings.onToggle}
                            variant={'contained'}
                            color={'warning'}
                            startIcon={<CheckIcon />}
                            aria-pressed
                            sx={{minHeight: 44, cursor: 'pointer', flexShrink: 0}}>
                            {t('workplace.done')}
                        </Button>
                    ) : (
                        <Tooltip title={settings.label}>
                            <IconButton
                                onClick={settings.onToggle}
                                color={'inherit'}
                                aria-label={settings.label}
                                aria-pressed={false}
                                sx={ICON_SX}>
                                <SettingsOutlined />
                            </IconButton>
                        </Tooltip>
                    ))}
                {fullscreen && (
                    <Tooltip title={fullscreenLabel}>
                        <IconButton
                            onClick={fullscreen.onToggle}
                            color={'inherit'}
                            aria-label={fullscreenLabel}
                            aria-pressed={fullscreen.active}
                            sx={ICON_SX}>
                            {fullscreen.active ? <FullscreenExitIcon /> : <FullscreenIcon />}
                        </IconButton>
                    </Tooltip>
                )}
                {close.kind === 'button' ? (
                    <Tooltip title={closeLabel}>
                        <IconButton
                            onClick={close.onClick}
                            color={'inherit'}
                            aria-label={closeLabel}
                            sx={ICON_SX}>
                            <CloseRounded />
                        </IconButton>
                    </Tooltip>
                ) : (
                    <UserWidget color={'inherit'} />
                )}
            </Stack>
        </Stack>
    )
}

export default WorkplaceBar
