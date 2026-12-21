import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {speakableOrganizerName} from './scopeLogic.ts'

/** Name des Ausrichters der Verwaltung, wie ihn ein Satz nennen kann (sonst „dieses Ausrichters“). */
export const useSpeakableOrganizerName = (): string | undefined => {
    const {t} = useTranslation()
    const user = useUser()
    if (!user.loggedIn) return undefined
    return speakableOrganizerName(user.organizers, user.organizerId, [t('scope.level.organizer')])
}
