import {useState, type ReactNode, type KeyboardEvent} from 'react'
import {Box} from '@mui/material'
import {Group} from './useDisclosureState'
function moveFocus(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented)
        return
    if (event.key === 'Escape') {
        const target = event.target
        if (
            !(target instanceof HTMLElement) ||
            !event.currentTarget.contains(target) ||
            target.closest('input, textarea, select, [contenteditable], [role="combobox"]')
        )
            return
        const panel = target.closest('[data-disclosure]')
        if (panel?.parentElement !== event.currentTarget) return
        const heading = panel.querySelector<HTMLButtonElement>(
            ':scope > button[aria-expanded="true"]',
        )
        if (!heading) return
        event.preventDefault()
        event.stopPropagation()
        heading.focus()
        heading.click()
        return
    }
    const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const buttons = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
            ':scope > [data-disclosure] > button:enabled',
        ),
    )
    const index = buttons.findIndex(button => button === event.target)
    if (index < 0 || buttons.length < 2) return
    event.preventDefault()
    const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1
    const next =
        event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : (index + step + buttons.length) % buttons.length
    buttons[next].focus()
}

export function DisclosureGroup({children}: {children: ReactNode}) {
    const [active, select] = useState<string | null>(null)
    return (
        <Group.Provider value={{active, select}}>
            <Box
                onKeyDown={moveFocus}
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'stretch',
                    minWidth: 0,
                    bgcolor: 'background.paper',
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1.5,
                    '&:empty': {display: 'none'},
                    '& > [data-disclosure]': {display: 'contents'},
                    '& > :not([data-disclosure])': {width: '100%'},
                    '& > [data-disclosure] > button': {
                        flex: {xs: '1 1 100%', md: '1 1 0'},
                        minWidth: 0,
                        minHeight: 48,
                        py: 1,
                        px: {xs: 1.5, md: 2},
                        color: 'text.primary',
                        borderRadius: 1.25,
                        '&[aria-expanded=true]': {bgcolor: 'action.selected', color: 'primaryText'},
                    },
                    '& > [data-disclosure] + [data-disclosure] > button': {
                        borderTop: {xs: 1, md: 0},
                        borderLeft: {xs: 0, md: 1},
                        borderColor: {xs: 'divider', md: 'divider'},
                        borderRadius: 0,
                    },
                    '& > [data-disclosure] > [role=region]': {
                        order: {xs: 0, md: 1},
                        width: '100%',
                        minWidth: 0,
                        pt: 1.5,
                        borderTop: 1,
                        borderColor: 'divider',
                        overflowWrap: 'anywhere',
                    },
                }}>
                {children}
            </Box>
        </Group.Provider>
    )
}
