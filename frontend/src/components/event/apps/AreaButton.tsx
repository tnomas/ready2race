import {ReactNode} from 'react'
import type {ButtonProps} from '@mui/material'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'
import {AreaTarget} from '../../../pages/event/eventApps.ts'
import {areaLinkProps} from './areaLinks.ts'

type Props = {
    eventId: string
    target: AreaTarget
    children: ReactNode
} & Pick<ButtonProps, 'variant' | 'size' | 'startIcon' | 'fullWidth' | 'sx'>

/** Knopf auf einen App-Bereich; fremde Oberflächen mit Hinweis „neues Fenster". */
const AreaButton = ({eventId, target, children, ...buttonProps}: Props) => {
    const {t} = useTranslation()
    const {newWindow, ...link} = areaLinkProps(eventId, target)
    return (
        <ButtonLink
            {...link}
            {...buttonProps}
            endIcon={newWindow ? <OpenInNewIcon /> : undefined}
            aria-description={newWindow ? t('apps.frame.newWindow') : undefined}
            sx={{cursor: 'pointer', ...buttonProps.sx}}>
            {children}
        </ButtonLink>
    )
}

export default AreaButton
