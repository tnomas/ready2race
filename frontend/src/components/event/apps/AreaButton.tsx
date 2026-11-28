import {ReactNode} from 'react'
import type {ButtonProps} from '@mui/material'
import OpenInNewIcon from '@mui/icons-material/OpenInNewRounded'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'
import WorkplaceWindowIcon from '../../workplace/WorkplaceWindowIcon.tsx'
import {AreaTarget} from '../../../pages/event/eventApps.ts'
import {areaLinkProps} from './areaLinks.ts'

type Props = {
    eventId: string
    target: AreaTarget
    children: ReactNode
} & Pick<ButtonProps, 'variant' | 'size' | 'startIcon' | 'fullWidth' | 'sx'>

/**
 * Knopf auf einen App-Bereich; fremde Oberflächen mit Hinweis „neues Fenster", Arbeitsplätze mit
 * dem Symbol „öffnet in eigenem Fenster".
 */
const AreaButton = ({eventId, target, children, ...buttonProps}: Props) => {
    const {t} = useTranslation()
    const {newWindow, workplace, ...link} = areaLinkProps(eventId, target)
    return (
        <ButtonLink
            {...link}
            {...buttonProps}
            endIcon={
                workplace ? <WorkplaceWindowIcon decorative /> : newWindow ? <OpenInNewIcon /> : undefined
            }
            aria-description={
                workplace
                    ? t('workplace.opensWindow')
                    : newWindow
                      ? t('apps.frame.newWindow')
                      : undefined
            }
            sx={{cursor: 'pointer', ...buttonProps.sx}}>
            {children}
        </ButtonLink>
    )
}

export default AreaButton
