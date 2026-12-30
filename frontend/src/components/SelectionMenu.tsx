import {Box, ListItemText, Menu, MenuItem, PopoverOrigin} from '@mui/material'
import {MouseEvent, ReactNode, useState} from 'react'
import LoadingButton from '@components/form/LoadingButton.tsx'

type Anchor = {
    button: PopoverOrigin
    menu: PopoverOrigin
}

type Props = {
    buttonContent?: ReactNode
    items?: {id: string; label: string; problems?: string[]; icon?: ReactNode}[]
    keyLabel: string
    onSelectItem: (id: string) => Promise<void>
    pending?: boolean
    anchor?: Anchor
    disabled?: boolean
    /** Gefüllt, wenn der Knopf die eine Hauptaktion der Ansicht ist. */
    variant?: 'outlined' | 'contained'
}
const SelectionMenu = ({items, keyLabel, anchor, ...props}: Props) => {
    const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null)
    const menuOpen = Boolean(menuAnchorEl)
    const handleMenuClick = (event: MouseEvent<HTMLButtonElement>) => {
        setMenuAnchorEl(event.currentTarget)
    }
    const handleMenuClose = () => {
        setMenuAnchorEl(null)
    }

    return (
        <>
            <LoadingButton
                id={`${keyLabel}-button`}
                variant={props.variant ?? 'outlined'}
                aria-controls={menuOpen ? `${keyLabel}-menu` : undefined}
                aria-haspopup={'true'}
                aria-expanded={menuOpen ? 'true' : undefined}
                onClick={handleMenuClick}
                disabled={props.disabled}
                pending={props.pending ?? false}>
                {props.buttonContent}
            </LoadingButton>
            <Menu
                id={`${keyLabel}-menu`}
                anchorEl={menuAnchorEl}
                open={menuOpen}
                onClose={handleMenuClose}
                disableScrollLock={true}
                MenuListProps={{
                    'aria-labelledby': `${keyLabel}-button`,
                }}
                anchorOrigin={anchor?.button}
                transformOrigin={anchor?.menu}>
                {items?.map(item => (
                    <MenuItem
                        key={item.id}
                        sx={{
                            whiteSpace: 'normal',
                            minHeight: {xs: 48, sm: 44},
                            overflowWrap: 'anywhere',
                            maxWidth: 'min(26rem, calc(100vw - 32px))',
                            '&.Mui-disabled': {opacity: 1, color: 'text.secondary'},
                        }}
                        disabled={(item.problems?.length ?? 0) > 0}
                        onClick={() => {
                            void props.onSelectItem(item.id)
                            handleMenuClose()
                        }}
                        value={item.id}>
                        {item.icon !== undefined && (
                            <Box sx={{mr: 1, display: 'flex', alignItems: 'center'}}>
                                {item.icon}
                            </Box>
                        )}
                        <ListItemText
                            primary={item.label}
                            secondary={item.problems?.join(' ') || undefined}
                        />
                    </MenuItem>
                ))}
            </Menu>
        </>
    )
}
export default SelectionMenu
