import {Tooltip} from '@mui/material'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import {useTranslation} from 'react-i18next'
import {updateBoardGlobal, updateExecutionGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {ButtonLink, IconButtonLink} from '@components/ui'

/**
 * Sprung zu „Hinweis schalten" im Renntag des Regattabüros (ADR-0114) aus den Apps Anzeigen und
 * Sprecher: Der Hinweis hat einen Ort, die anderen Apps verlinken dorthin. Nur für Rollen, die
 * ihn schalten dürfen (UPDATE EVENT, wie der Server verlangt) — sonst führte er in einen 403.
 */
const NoticeJumpLink = ({
    eventId,
    variant = 'button',
    color,
}: {
    eventId: string
    variant?: 'button' | 'icon'
    color?: string
}) => {
    const {t} = useTranslation()
    const user = useUser()
    // Den Hinweis schaltet der Renntag oder wer die Anzeigen bedient (wie der Server).
    if (!user.checkPrivilege(updateExecutionGlobal) && !user.checkPrivilege(updateBoardGlobal)) {
        return null
    }
    const link = {
        to: '/event/$eventId',
        params: {eventId},
        search: {tab: 'schedule', notice: true},
    } as const
    return variant === 'icon' ? (
        <Tooltip title={t('event.notice.jump')}>
            <IconButtonLink {...link} aria-label={t('event.notice.jump')} sx={{color}}>
                <CampaignOutlined />
            </IconButtonLink>
        </Tooltip>
    ) : (
        <ButtonLink {...link} variant={'outlined'} startIcon={<CampaignOutlined />}>
            {t('event.notice.jump')}
        </ButtonLink>
    )
}

export default NoticeJumpLink
