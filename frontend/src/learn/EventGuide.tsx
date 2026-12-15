import {workplaceLinkProps} from '@components/workplace/workplaceWindow'
import {useAppActive} from '../pages/event/useAppActive'
import {Box, Button, LinearProgress, Stack, Typography, Alert} from '@mui/material'
import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {getCompetitions, getEventSchedule, getEventTimingConfig} from '@api/sdk.gen'
import type {EventDto} from '@api/types.gen'
import {useFetch} from '@utils/hooks'
import {ButtonLink} from '@components/ui'
import {useUser} from '@contexts/user/UserContext'
import {
    readEventGlobal,
    updateEventGlobal,
    updateTimingGlobal,
    updateCompetitionGlobal,
    updateRegistrationGlobal,
    updateExecutionGlobal,
    readRegistrationGlobal,
} from '@authorization/privileges'
import {useSettingsLink} from '@components/event/settings/useSettingsLink'
import {areaLink, areaCarryFrom, EVENT_APPS} from '../pages/event/eventApps'
import {useLocation} from '@tanstack/react-router'
import type {CrumbLink} from '@utils/navigation/breadcrumbs'
import {planStatus} from './guide'

export function EventGuide({event, days}: {event: EventDto; days: number}) {
    const user = useUser()
    const timing = useAppActive('timing') && user.checkPrivilege(updateTimingGlobal)
    if (
        !user.checkPrivilege(readEventGlobal) ||
        !(
            user.checkPrivilege(updateCompetitionGlobal) ||
            user.checkPrivilege(updateEventGlobal) ||
            user.checkPrivilege(updateExecutionGlobal) ||
            user.checkPrivilege(updateRegistrationGlobal) ||
            timing
        ) ||
        event.challengeEvent
    )
        return null
    return <Preparation timing={timing} key={event.id} event={event} days={days} />
}

function Preparation({event, days, timing}: {event: EventDto; days: number; timing: boolean}) {
    const {t} = useTranslation(undefined, {keyPrefix: 'learning.guide'})
    const user = useUser()
    const id = event.id
    const key = 'guide.' + (user.loggedIn ? user.id : '') + '.' + id
    const [hidden, setHidden] = useState(() => {
        try {
            return localStorage.getItem(key) === 'closed'
        } catch {
            return false
        }
    })
    const toggle = () => {
        setHidden(!hidden)
        try {
            localStorage.setItem(key, hidden ? 'open' : 'closed')
        } catch {
            /* Die Auswahl bleibt in dieser Ansicht erhalten. */
        }
    }
    const planning = user.checkPrivilege(updateCompetitionGlobal)
    const execution = user.checkPrivilege(updateExecutionGlobal)
    const loadPlan = !hidden && (planning || execution)
    const system = useFetch(signal => getEventTimingConfig({signal, path: {eventId: id}}), {
        preCondition: () => timing && !hidden,
        deps: [timing, hidden, id],
    })
    const list = useFetch(
        signal => getCompetitions({signal, path: {eventId: id}, query: {limit: 1}}),
        {preCondition: () => loadPlan, deps: [loadPlan, id]},
    )
    const schedule = useFetch(signal => getEventSchedule({signal, path: {eventId: id}}), {
        preCondition: () => loadPlan,
        deps: [loadPlan, id],
    })
    const dayLink = useSettingsLink(id, {list: 'days'})
    const registration = useSettingsLink(id, {section: 'registrations'})
    const publish = useSettingsLink(id, {section: 'publication'})
    const carry = areaCarryFrom(useLocation().search as Record<string, unknown>)
    const office = EVENT_APPS.find(a => a.id === 'raceOffice')!
    const area = (name: 'raceDay' | 'planning' | 'registrations') =>
        areaLink(id, office.areas.find(a => a.id === name)!.target, carry)
    if (hidden)
        return (
            <Button onClick={toggle} sx={{alignSelf: 'start'}}>
                {t('show')}
            </Button>
        )
    const total = list.data?.pagination.total
    const status = total !== undefined && schedule.data ? planStatus(total, schedule.data) : null
    const steps: {name: string; done: boolean; link: CrumbLink}[] = []
    const add = (name: string, done: boolean, link: CrumbLink) => steps.push({name, done, link})
    if (user.checkPrivilege(updateEventGlobal)) add(t('days'), days > 0, dayLink)
    if (planning) {
        add(t('races'), !!total, area('planning'))
        add(
            status?.missing ? t('missing', {count: status.missing}) : t('rounds'),
            !!status?.hasHeats,
            area('planning'),
        )
    }
    if (user.checkPrivilege(updateRegistrationGlobal))
        add(
            t('period'),
            !!event.registrationAvailableFrom && !!event.registrationAvailableTo,
            registration,
        )
    if (user.checkPrivilege(updateEventGlobal)) add(t('publish'), event.published, publish)
    if (
        user.checkPrivilege(updateRegistrationGlobal) &&
        user.checkPrivilege(readRegistrationGlobal)
    )
        add(t('numbers'), event.registrationsFinalized, area('registrations'))
    if (user.checkPrivilege(updateExecutionGlobal))
        add(t('schedule'), !!status?.scheduled, area('raceDay'))
    if (timing)
        add(t('timing'), !!system.data?.timingSystem, {
            to: '/event/$eventId/timing/leitstand',
            params: {eventId: id},
            search: {setup: 'basics'},
            ...workplaceLinkProps(id, 'leitstand'),
        })
    const next = steps.find(s => !s.done)
    const done = steps.filter(s => s.done).length
    if (!steps.length) return null
    return (
        <Box
            component="section"
            sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                p: 2,
                bgcolor: 'background.paper',
            }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant="h3">{t('title')}</Typography>
                <Button size="small" onClick={toggle}>
                    {t('hide')}
                </Button>
            </Stack>
            {(loadPlan && (list.error || schedule.error)) || (timing && system.error) ? (
                <Alert
                    severity="warning"
                    action={
                        <Button
                            onClick={() => {
                                if (loadPlan) {
                                    list.reload()
                                    schedule.reload()
                                }
                                if (timing) system.reload()
                            }}>
                            {t('retry')}
                        </Button>
                    }>
                    {t('unknown')}
                </Alert>
            ) : (loadPlan && (!status || list.pending || schedule.pending)) ||
              (timing && system.pending) ? (
                <LinearProgress aria-label={t('title')} />
            ) : (
                <>
                    <Typography variant="body2" sx={{my: 1}}>
                        {t('progress', {done, total: steps.length})}
                    </Typography>
                    <LinearProgress
                        variant="determinate"
                        value={(100 * done) / steps.length}
                        aria-label={t('title')}
                    />
                    {next && (
                        <ButtonLink {...next.link} variant="contained" sx={{my: 1.5}}>
                            {next.name}
                        </ButtonLink>
                    )}
                    <Box
                        component="details"
                        sx={{mt: 1, '& summary': {cursor: 'pointer', fontWeight: 600}}}>
                        <summary>{t('all')}</summary>
                        {steps.map(s => (
                            <Stack key={s.name} direction="row" alignItems="center" spacing={1}>
                                <Typography variant="body2" color="text.secondary">
                                    {s.done ? t('done') : t('open')}
                                </Typography>
                                <ButtonLink {...s.link} sx={{textAlign: 'left'}}>
                                    {s.name}
                                </ButtonLink>
                            </Stack>
                        ))}
                    </Box>
                </>
            )}
        </Box>
    )
}
