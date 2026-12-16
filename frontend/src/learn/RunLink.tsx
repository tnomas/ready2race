import type {ReactNode} from 'react'
import InlineLink from '@components/InlineLink'

export function RunLink({
    eventId,
    target,
    children,
    close,
}: {
    eventId?: string
    target: string
    children: ReactNode
    close?: () => void
}) {
    if (!eventId) return <>{children}</>
    return (
        <InlineLink
            to="/event/$eventId"
            params={{eventId}}
            search={{tab: 'schedule', run: target}}
            onClick={close}>
            {children}
        </InlineLink>
    )
}
