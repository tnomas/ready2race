import {useTranslation} from 'react-i18next'
import {useLocation} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext'
import {
    readRegistrationGlobal,
    updateCompetitionGlobal,
    updateEventGlobal,
    updateExecutionGlobal,
    updateRegistrationGlobal,
    updateTimingGlobal,
} from '@authorization/privileges'
import {useSettingsLink} from '@components/event/settings/useSettingsLink'
import {workplaceLinkProps} from '@components/workplace/workplaceWindow'
import type {CrumbLink} from '@utils/navigation/breadcrumbs'
import {areaCarryFrom, areaLink, EVENT_APPS} from '../pages/event/eventApps'
import {useAppActive} from '../pages/event/useAppActive'
import type {PreparationRights, PreparationStep} from './guide'

/** Welche Vorbereitungsschritte das Konto an diesem Ort selbst erledigen kann. */
export function usePreparationRights(): PreparationRights {
    const user = useUser()
    const timingActive = useAppActive('timing')
    return {
        setup: user.checkPrivilege(updateEventGlobal),
        planning: user.checkPrivilege(updateCompetitionGlobal),
        registration: user.checkPrivilege(updateRegistrationGlobal),
        readRegistration: user.checkPrivilege(readRegistrationGlobal),
        execution: user.checkPrivilege(updateExecutionGlobal),
        timing: timingActive && user.checkPrivilege(updateTimingGlobal),
    }
}

/**
 * Name und Ziel je Vorbereitungsschritt – eine Stelle für den Weg auf der Startseite und den
 * Veranstaltungscheck, damit beide denselben Schritt gleich nennen und an denselben Ort führen.
 */
export function usePreparationPresentation(eventId: string) {
    const {t} = useTranslation(undefined, {keyPrefix: 'learning.guide'})
    const dayLink = useSettingsLink(eventId, {list: 'days'})
    const registration = useSettingsLink(eventId, {section: 'registrations'})
    const publish = useSettingsLink(eventId, {section: 'publication'})
    const carry = areaCarryFrom(useLocation().search as Record<string, unknown>)
    const office = EVENT_APPS.find(a => a.id === 'raceOffice')!
    const area = (name: 'results' | 'raceDay' | 'planning' | 'registrations') =>
        areaLink(eventId, office.areas.find(a => a.id === name)!.target, carry)
    const present = (step: PreparationStep): {name: string; link: CrumbLink} => {
        switch (step.id) {
            case 'days':
                return {name: t('days'), link: dayLink}
            case 'races':
                return {name: t('races'), link: area('planning')}
            case 'rounds':
                return {
                    name: step.missing ? t('missing', {count: step.missing}) : t('rounds'),
                    link: area('planning'),
                }
            case 'period':
                return {name: t('period'), link: registration}
            case 'publish':
                return {name: t('publish'), link: publish}
            case 'numbers':
                return {name: t('numbers'), link: area('registrations')}
            case 'schedule':
                return {name: t('schedule'), link: area('raceDay')}
            case 'timing':
                return {
                    name: t('timing'),
                    link: {
                        to: '/event/$eventId/timing/leitstand',
                        params: {eventId},
                        search: {setup: 'basics'},
                        ...workplaceLinkProps(eventId, 'leitstand'),
                    },
                }
        }
    }
    return {present, area}
}
