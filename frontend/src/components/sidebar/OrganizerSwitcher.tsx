import {useId, useState} from 'react'
import {Button, ListItemIcon, ListItemText, Menu, MenuItem} from '@mui/material'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import Check from '@mui/icons-material/Check'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'

/**
 * Umschalter des Ausrichters der Verwaltung (ADR-0127) im Kopf des Bereichs „Ausrichter“ der Seitenleiste.
 * Erscheint nur, wer mehr als einen Ausrichter erreicht; die Wahl schreibt `selectOrganizer`.
 */
const OrganizerSwitcher = () => {
    const {t} = useTranslation()
    const user = useUser()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const menuId = useId()
    if (!user.loggedIn || user.organizers.length < 2) return null
    const current = user.organizers.find(o => o.id === user.organizerId)
    const label = current?.name ?? t('organizer.choice.choose')

    return (
        <>
            <Button
                size={'small'}
                color={'inherit'}
                endIcon={<ArrowDropDown />}
                onClick={e => setAnchor(e.currentTarget)}
                aria-haspopup={'menu'}
                aria-expanded={anchor !== null}
                aria-controls={anchor !== null ? menuId : undefined}
                aria-label={`${t('organizer.choice.switcher')}: ${label}`}
                sx={{
                    cursor: 'pointer',
                    textTransform: 'none',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontWeight: 600,
                    px: 2,
                }}>
                <span style={{overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                    {label}
                </span>
            </Button>
            <Menu
                id={menuId}
                anchorEl={anchor}
                open={anchor !== null}
                onClose={() => setAnchor(null)}>
                {user.organizers.map(organizer => (
                    <MenuItem
                        key={organizer.id}
                        selected={organizer.id === user.organizerId}
                        onClick={() => {
                            setAnchor(null)
                            user.selectOrganizer(organizer.id)
                        }}
                        sx={{cursor: 'pointer'}}>
                        <ListItemIcon>
                            {organizer.id === user.organizerId && <Check fontSize={'small'} />}
                        </ListItemIcon>
                        <ListItemText
                            primary={organizer.name ?? organizer.id}
                            secondary={
                                organizer.shortName ? `/o/${organizer.shortName}` : undefined
                            }
                        />
                    </MenuItem>
                ))}
            </Menu>
        </>
    )
}

export default OrganizerSwitcher
