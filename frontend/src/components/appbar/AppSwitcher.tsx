import {useId, useState} from 'react'
import {Box, Button, Divider, ListItemIcon, ListItemText, Menu, MenuItem} from '@mui/material'
import AppsOutlined from '@mui/icons-material/AppsOutlined'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {rememberForHelperApp} from '@components/event/apps/areaLinks.ts'
import {
    appEntryArea,
    appReadOnly,
    areaLink,
    startPageLink,
    visibleEventApps,
} from '../../pages/event/eventApps.ts'
import type {EventPlace} from '../../pages/event/eventApps.ts'

type Props = {
    eventId: string
    place: EventPlace | null
    compact: boolean
}

/**
 * „App ▾" in der Kopfleiste (Design 5.2): wechselt zwischen den eigenen Apps der Veranstaltung
 * und zurück zur Startseite. Wer nur eine App hat, sieht den Umschalter nicht.
 */
const AppSwitcher = ({eventId, place, compact}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const menuId = useId()
    const apps = visibleEventApps(user)
    if (apps.length < 2) return null

    const current = place?.app ?? null
    const Icon = current?.icon ?? AppsOutlined
    const label = current ? t(current.nameKey) : t('apps.start.appsLabel')

    return (
        <>
            <Button
                color={'inherit'}
                onClick={e => setAnchor(e.currentTarget)}
                aria-haspopup={'menu'}
                aria-expanded={anchor !== null}
                aria-controls={anchor !== null ? menuId : undefined}
                aria-label={`${t('apps.frame.appSwitcher')}: ${label}`}
                startIcon={<Icon />}
                endIcon={<ArrowDropDown />}
                sx={{
                    cursor: 'pointer',
                    minWidth: 0,
                    textTransform: 'none',
                    fontWeight: 600,
                    px: 1,
                    '& .MuiButton-startIcon': compact ? {mr: 0} : undefined,
                }}>
                {!compact && (
                    <Box component={'span'} sx={{whiteSpace: 'nowrap'}}>
                        {label}
                    </Box>
                )}
            </Button>
            <Menu
                id={menuId}
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}
                slotProps={{paper: {sx: {minWidth: 240}}}}>
                <MenuItem
                    selected={current === null}
                    onClick={() => {
                        setAnchor(null)
                        void navigate(startPageLink(eventId))
                    }}
                    sx={{cursor: 'pointer'}}>
                    <ListItemIcon>
                        <HomeOutlined fontSize={'small'} />
                    </ListItemIcon>
                    <ListItemText primary={t('apps.frame.startPage')} />
                </MenuItem>
                <Divider />
                {apps.map(app => {
                    const AppIcon = app.icon
                    const entry = appEntryArea(app, user)
                    return (
                        <MenuItem
                            key={app.id}
                            selected={current?.id === app.id}
                            onClick={() => {
                                setAnchor(null)
                                rememberForHelperApp(eventId, entry.target)
                                // Auch die Helfer-App öffnet hier im selben Fenster: Der
                                // Umschalter wechselt den Arbeitsplatz, statt Fenster zu stapeln.
                                void navigate(areaLink(eventId, entry.target))
                            }}
                            sx={{cursor: 'pointer'}}>
                            <ListItemIcon>
                                <AppIcon fontSize={'small'} />
                            </ListItemIcon>
                            <ListItemText
                                primary={t(app.nameKey)}
                                secondary={
                                    appReadOnly(app, user) ? t('apps.frame.readOnly') : undefined
                                }
                            />
                        </MenuItem>
                    )
                })}
            </Menu>
        </>
    )
}

export default AppSwitcher
