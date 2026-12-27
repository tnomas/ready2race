import {useId, useState} from 'react'
import {
    Box,
    Button,
    Divider,
    ListItemIcon,
    ListItemText,
    ListSubheader,
    Menu,
    MenuItem,
} from '@mui/material'
import AppsOutlined from '@mui/icons-material/AppsOutlined'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {MenuItemLink} from '@components/ui'
import {rememberForHelperApp} from '@components/event/apps/areaLinks.ts'
import WorkplaceWindowIcon from '@components/workplace/WorkplaceWindowIcon.tsx'
import {workplaceLinkProps} from '@components/workplace/workplaceWindow.ts'
import {
    appReadOnly,
    appSwitcherEntries,
    areaLink,
    startPageLink,
    visibleEventApps,
    WORKPLACE_NAME_KEYS,
} from '../../pages/event/eventApps.ts'
import type {EventPlace} from '../../pages/event/eventApps.ts'

type Props = {
    eventId: string
    place: EventPlace | null
    compact: boolean
}

/**
 * „App ▾" in der Kopfleiste (Design 5.2): wechselt zwischen den eigenen Apps der Veranstaltung
 * und zurück zur Startseite. Wer nur eine App hat, sieht den Umschalter nicht. Die Arbeitsplätze
 * stehen unter der Trennlinie „In eigenem Fenster“ als echte Links mit ihrem Namen (Spec 5.1).
 */
const AppSwitcher = ({eventId, place, compact}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const menuId = useId()
    if (visibleEventApps(user).length < 2) return null
    const {apps, workplaces} = appSwitcherEntries(user)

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
                endIcon={compact ? undefined : <ArrowDropDown />}
                sx={{
                    cursor: 'pointer',
                    minWidth: 44,
                    minHeight: 44,
                    flexShrink: 0,
                    maxWidth: compact ? 48 : '22vw',
                    textTransform: 'none',
                    fontWeight: 600,
                    px: 1,
                    '& .MuiButton-startIcon': compact ? {m: 0} : undefined,
                    '& .MuiButton-endIcon': compact ? {m: 0} : undefined,
                }}>
                <Box
                    component={'span'}
                    sx={{
                        display: compact ? 'none' : 'block',
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis',
                        overflow: 'hidden',
                    }}>
                    {label}
                </Box>
            </Button>
            <Menu
                id={menuId}
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}
                slotProps={{
                    paper: {
                        sx: {
                            minWidth: 240,
                            maxWidth: 'calc(100vw - 32px)',
                            '& .MuiMenuItem-root': {
                                whiteSpace: 'normal',
                                overflowWrap: 'anywhere',
                                minHeight: 44,
                            },
                        },
                    },
                }}>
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
                {apps.map(({app, entry}) => {
                    const AppIcon = app.icon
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
                {workplaces.length > 0 && <Divider />}
                {workplaces.length > 0 && (
                    <ListSubheader sx={{lineHeight: '32px', bgcolor: 'transparent'}}>
                        {t('workplace.inOwnWindow')}
                    </ListSubheader>
                )}
                {workplaces.map(({area, workplace}) => {
                    const AreaIcon = area.icon
                    const own = workplaceLinkProps(eventId, workplace)
                    return (
                        <MenuItemLink
                            key={workplace}
                            {...areaLink(eventId, area.target)}
                            target={own.target}
                            rel={own.rel}
                            onClick={e => {
                                own.onClick(e)
                                setAnchor(null)
                            }}
                            aria-description={t('workplace.opensWindow')}
                            sx={{cursor: 'pointer'}}>
                            <ListItemIcon>
                                <AreaIcon fontSize={'small'} />
                            </ListItemIcon>
                            <ListItemText primary={t(WORKPLACE_NAME_KEYS[workplace])} />
                            <WorkplaceWindowIcon decorative sx={{ml: 1, color: 'text.secondary'}} />
                        </MenuItemLink>
                    )
                })}
            </Menu>
        </>
    )
}

export default AppSwitcher
