import {Link, LinkComponentProps} from '@tanstack/react-router'
import {PropsWithChildren} from 'react'

const InlineLink = ({children, ...props}: PropsWithChildren<LinkComponentProps<'a'>>) => {
    return (
        <Link
            style={{
                color: 'inherit',
                textDecoration: 'underline',
                textUnderlineOffset: '0.18em',
                fontWeight: 600,
            }}
            {...props}>
            {children}
        </Link>
    )
}
export default InlineLink
