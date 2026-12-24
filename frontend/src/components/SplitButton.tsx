import {type ReactNode, useId, useState} from 'react'
import {useTranslation} from 'react-i18next'
import Button from '@mui/material/Button'
import ButtonGroup from '@mui/material/ButtonGroup'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ListItemIcon from '@mui/material/ListItemIcon'

export type SplitButtonOption = {
    icon?: ReactNode
    label: string
    onClick: () => void
}

const SplitButton = ({main, options}: {main: SplitButtonOption; options: SplitButtonOption[]}) => {
    const {t} = useTranslation()
    const id = useId()
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
    const close = () => setAnchor(null)
    return (
        <>
            <ButtonGroup
                variant="outlined"
                sx={{maxWidth: '100%', width: {xs: '100%', sm: 'auto'}, minWidth: 0}}>
                <Button
                    type="button"
                    startIcon={main.icon}
                    onClick={main.onClick}
                    sx={{
                        overflowWrap: 'anywhere',
                        whiteSpace: 'normal',
                        flex: '1 1 auto',
                        minWidth: 0,
                        minHeight: 44,
                    }}>
                    {main.label}
                </Button>
                {options.length > 0 && (
                    <Button
                        type="button"
                        id={id}
                        aria-label={t('common.moreFor', {action: main.label})}
                        aria-controls={anchor ? id + '-menu' : undefined}
                        aria-expanded={!!anchor}
                        aria-haspopup="menu"
                        sx={{minWidth: 44, minHeight: 44, px: 1, flexShrink: 0}}
                        onKeyDown={event => {
                            if (event.key === 'ArrowDown') {
                                event.preventDefault()
                                setAnchor(event.currentTarget)
                            }
                        }}
                        onClick={event => setAnchor(event.currentTarget)}>
                        <ArrowDropDownIcon />
                    </Button>
                )}
            </ButtonGroup>
            <Menu
                anchorEl={anchor}
                open={!!anchor}
                onClose={close}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
                MenuListProps={{id: id + '-menu', 'aria-labelledby': id}}>
                {options.map(option => (
                    <MenuItem
                        key={option.label}
                        sx={{
                            minHeight: 44,
                            whiteSpace: 'normal',
                            overflowWrap: 'anywhere',
                            maxWidth: 'min(26rem, calc(100vw - 32px))',
                        }}
                        onClick={() => {
                            close()
                            option.onClick()
                        }}>
                        {option.icon && <ListItemIcon>{option.icon}</ListItemIcon>}
                        {option.label}
                    </MenuItem>
                ))}
            </Menu>
        </>
    )
}
export default SplitButton
