import {useTranslation} from 'react-i18next'
import {Box} from '@mui/material'
import {EmptyState} from '@components/ui'
import {ButtonLink} from '@components/ui/links.tsx'
import type {EventApp} from '../../pages/event/eventApps.ts'
import {canEditEvent} from '../../pages/event/eventPageLogic.ts'
import {useUser} from '@contexts/user/UserContext.ts'

/**
 * Tiefer Link in eine App, die in der Veranstaltung abgeschaltet ist (ADR-0125): kein leeres Bild und
 * kein 403, sondern dieser Zustand im Rahmen. Wer die Veranstaltung einrichtet (UPDATE EVENT), bekommt
 * den Weg zu „Veranstaltung einrichten › Apps".
 */
const AppNotActivatedState = ({eventId, app}: {eventId: string; app: EventApp}) => {
    const {t} = useTranslation()
    const user = useUser()
    const canEdit = canEditEvent(user.checkPrivilege)
    const Icon = app.icon
    return (
        <Box sx={{py: 6}}>
            <EmptyState
                icon={<Icon />}
                title={t('apps.inactive.title', {app: t(app.nameKey)})}
                description={canEdit ? t('apps.inactive.canEdit') : t('apps.inactive.ask')}
                action={
                    canEdit ? (
                        <ButtonLink
                            variant={'contained'}
                            to={'/event/$eventId/setup'}
                            params={{eventId}}
                            hash={'apps'}>
                            {t('apps.inactive.action')}
                        </ButtonLink>
                    ) : undefined
                }
            />
        </Box>
    )
}

export default AppNotActivatedState
