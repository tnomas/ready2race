import {DisplayContext, modes} from '../../theme/displayMode.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    IconButton,
    IconButtonProps,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material'
import {AccountCircle, Login, Logout, Person} from '@mui/icons-material'
import {Link} from '@tanstack/react-router'
import {IconButtonLink} from '@components/ui'
import React, {useState} from 'react'
import {useTranslation} from 'react-i18next'

type Props = {
    /** Farbe des Knopfs; in den Arbeitsplätzen erbt er die Schrift ihres Kopfs. */
    color?: IconButtonProps['color']
}

const UserWidget = ({color}: Props) => {
    const user = useUser()
    const display = React.useContext(DisplayContext)
    const {t} = useTranslation()

    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
    const open = Boolean(anchorEl)
    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget)
    }
    const handleClose = () => {
        setAnchorEl(null)
    }

    if (user.loggedIn) {
        const handleLogout = () => {
            user.logout()
        }

        return (
            <>
                <Tooltip title={t('user.settings.menu')}>
                    <IconButton
                        onClick={handleClick}
                        color={color}
                        aria-label={t('user.settings.menu')}>
                        <AccountCircle />
                    </IconButton>
                </Tooltip>
                <Menu
                    className={'ready2race'}
                    anchorEl={anchorEl}
                    open={open}
                    onClose={handleClose}
                    onClick={handleClose}
                    transformOrigin={{horizontal: 'right', vertical: 'top'}}
                    anchorOrigin={{horizontal: 'right', vertical: 'bottom'}}
                    slotProps={{
                        paper: {
                            elevation: 0,
                            sx: {
                                overflow: 'visible',
                                filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.32))',
                            },
                        },
                    }}>
                    <MenuItem onClick={handleClose} sx={{p: 0}}>
                        <Link
                            to={'/user/$userId'}
                            params={{userId: user.id}}
                            style={{width: '100%'}}>
                            <Stack
                                direction="row"
                                spacing={2}
                                sx={{width: 1, py: '6px', px: '16px', boxSizing: 'border-box'}}>
                                <Person />
                                <Typography>{t('user.settings.profile')}</Typography>
                            </Stack>
                        </Link>
                    </MenuItem>
                    {display &&
                        modes.map(mode => (
                            <MenuItem
                                key={mode}
                                role="menuitemradio"
                                aria-checked={display.mode === mode}
                                selected={display.mode === mode}
                                onClick={() => display.select(mode)}>
                                {t(`displayMode.${mode}`)} {display.mode === mode && '✓'}
                            </MenuItem>
                        ))}
                    <MenuItem onClick={handleLogout}>
                        <Stack direction="row" spacing={2}>
                            <Logout />
                            <Typography>{t('user.settings.logout')}</Typography>
                        </Stack>
                    </MenuItem>
                </Menu>
            </>
        )
    } else {
        return (
            <Tooltip title={t('user.login.login')}>
                <IconButtonLink to={'/login'} color={color} aria-label={t('user.login.login')}>
                    <Login />
                </IconButtonLink>
            </Tooltip>
        )
    }
}

export default UserWidget
