import {useDisclosureState} from '@components/ui/useDisclosureState'
import {ReleaseCheck} from './ReleaseCheck'
import {courseHint} from './eventChecks'
import {useRefreshAfterChange} from '@utils/eventChange/useRefreshAfterChange'
import {stretchedPollMs} from '@utils/eventChange/eventChangePush'
import {StartCheck} from './StartCheck'
import {operatingPhase} from './operations'
import {PlanReview} from './PlanReview'
import {PlanTools} from './Rehearsal'
import {format} from 'date-fns'
import {workplaceLinkProps} from '@components/workplace/workplaceWindow'
import {useAppActive} from '../pages/event/useAppActive'
import {Box, Button, LinearProgress, Stack, Typography, Alert} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getWorkShifts, getCompetitions, getEventSchedule, getEventTimingConfig} from '@api/sdk.gen'
import type {TimingStationDto, EventDto} from '@api/types.gen'
import {useGuideSource} from './useGuideSource'
import {ButtonLink, DisclosurePanel} from '@components/ui'
import {useUser} from '@contexts/user/UserContext'
import {
    updateResultGlobal,
    readUserGlobal,
    readEventGlobal,
    updateEventGlobal,
    updateTimingGlobal,
    updateCompetitionGlobal,
    updateRegistrationGlobal,
    updateExecutionGlobal,
} from '@authorization/privileges'
import {planStatus, preparationSteps} from './guide'
import {usePreparationPresentation, usePreparationRights} from './usePreparationSteps'

type GuideProps = {
    stations: ReturnType<typeof useGuideSource<TimingStationDto[], unknown>>
    event: EventDto
    days: string[]
    version: number
    connected: boolean
}
export function EventGuide({stations, event, days, version, connected}: GuideProps) {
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
    return (
        <Preparation
            stations={stations}
            version={version}
            connected={connected}
            timing={timing}
            key={event.id}
            event={event}
            days={days}
        />
    )
}

function Preparation({
    stations,
    event,
    days,
    timing,
    version,
    connected,
}: GuideProps & {timing: boolean}) {
    const {t} = useTranslation(undefined, {keyPrefix: 'learning.guide'})
    const user = useUser()
    const {t: label} = useTranslation()
    const id = event.id
    const [open, setOpen] = useDisclosureState()
    const planning = user.checkPrivilege(updateCompetitionGlobal)
    const execution = user.checkPrivilege(updateExecutionGlobal)
    const loadPlan = open && (planning || execution)
    const loadShifts = useAppActive('helpers') && loadPlan && user.checkPrivilege(readUserGlobal)
    const shifts = useGuideSource(id, loadShifts, signal =>
        getWorkShifts({signal, path: {eventId: id}}),
    )
    const system = useGuideSource(id, timing && open, signal =>
        getEventTimingConfig({signal, path: {eventId: id}}),
    )
    const list = useGuideSource(id, loadPlan, signal =>
        getCompetitions({signal, path: {eventId: id}, query: {limit: 1}}),
    )
    const schedule = useGuideSource(
        id,
        loadPlan,
        signal => getEventSchedule({signal, path: {eventId: id}}),
        stretchedPollMs(30000, connected),
        !execution,
    )
    const asOf = schedule.asOf ?? 0
    useRefreshAfterChange(version, loadPlan, schedule.pending, schedule.reload)
    const {present, area} = usePreparationPresentation(id)
    const rights = usePreparationRights()
    const total = list.data?.pagination.total
    const status = total !== undefined && schedule.data ? planStatus(total, schedule.data) : null
    const steps = preparationSteps(
        {
            days: days.length,
            competitions: total,
            plan: status,
            registrationAvailableFrom: event.registrationAvailableFrom,
            registrationAvailableTo: event.registrationAvailableTo,
            published: event.published,
            registrationsFinalized: event.registrationsFinalized,
            test: event.test,
            timingSystem: system.data?.timingSystem,
        },
        rights,
    ).map(step => ({...present(step), done: step.done}))
    const internal = timing && system.data?.timingSystem === 'INTERN'
    const hint = internal && stations.data && !stations.stale ? courseHint(stations.data) : null
    const refresh = () => {
        if (internal) stations.reload()
        if (loadPlan) {
            list.reload()
            schedule.reload()
        }
        if (timing) system.reload()
        if (loadShifts) shifts.reload()
    }
    const phase =
        loadPlan && schedule.data
            ? operatingPhase(schedule.data, days, format(new Date(), 'yyyy-MM-dd'))
            : 'prepare'
    const next =
        phase === 'prepare'
            ? steps.find(s => !s.done)
            : phase === 'review' && user.checkPrivilege(updateResultGlobal)
              ? {name: label('operations.results'), link: area('results')}
              : execution
                ? {name: label('operations.schedule'), link: area('raceDay')}
                : null
    if (!steps.length) return null
    const done = steps.filter(s => s.done).length
    return (
        <DisclosurePanel title={label('operations.cockpit')} open={open} onChange={setOpen}>
            <Box sx={{p: 2, pt: 0}}>
                {[
                    {source: list, name: label('operations.sourceRaces')},
                    {source: system, name: label('operations.sourceTiming')},
                ].map(({source, name}) =>
                    source.stale && source.asOf !== undefined ? (
                        <Alert
                            key={name}
                            severity="warning"
                            action={<Button onClick={source.reload}>{t('retry')}</Button>}>
                            {label('operations.sourceStale', {
                                name,
                                date: format(source.asOf, label('format.datetime')),
                            })}
                        </Alert>
                    ) : null,
                )}
                {(loadPlan && (list.error || schedule.error)) || (timing && system.error) ? (
                    <Alert
                        severity="warning"
                        action={<Button onClick={refresh}>{t('retry')}</Button>}>
                        {t('unknown')}
                    </Alert>
                ) : (loadPlan && !status) || (timing && !system.data) ? (
                    <LinearProgress aria-label={t('title')} />
                ) : (
                    <>
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                    xs: 'minmax(0,1fr)',
                                    md: loadPlan
                                        ? 'minmax(0,1.35fr) minmax(0,1fr)'
                                        : 'minmax(0,1fr)',
                                },
                                gap: {xs: 1.5, md: 4},
                                mt: 1,
                            }}>
                            {loadPlan && (
                                <Stack spacing={1} sx={{minWidth: 0}}>
                                    {loadPlan && schedule.data && (
                                        <>
                                            <Stack
                                                direction="row"
                                                alignItems="center"
                                                flexWrap="wrap"
                                                gap={1}>
                                                <Typography color="text.secondary" variant="body2">
                                                    {label('operations.scheduleAsOf', {
                                                        date: format(
                                                            asOf,
                                                            label('format.datetime'),
                                                        ),
                                                    })}
                                                </Typography>
                                                <Button size="small" onClick={refresh}>
                                                    {label('operations.refresh')}
                                                </Button>
                                            </Stack>
                                            {schedule.stale && (
                                                <Alert severity="warning">
                                                    {label('operations.lastKnown')}
                                                </Alert>
                                            )}
                                            <PlanReview
                                                eventId={execution ? id : undefined}
                                                schedule={schedule.data}
                                                days={days}
                                                shifts={
                                                    loadShifts && !shifts.stale
                                                        ? shifts.data?.data
                                                        : undefined
                                                }
                                            />
                                            {loadShifts && (shifts.stale || shifts.error) && (
                                                <Alert
                                                    severity="warning"
                                                    action={
                                                        <Button onClick={shifts.reload}>
                                                            {t('retry')}
                                                        </Button>
                                                    }>
                                                    {label('operations.shiftsUnknown')}
                                                </Alert>
                                            )}
                                            <Stack
                                                direction="row"
                                                useFlexGap
                                                flexWrap="wrap"
                                                gap={1}>
                                                {execution && phase === 'prepare' && (
                                                    <ButtonLink {...area('raceDay')}>
                                                        {label('operations.schedule')}
                                                    </ButtonLink>
                                                )}
                                                {execution && <StartCheck eventId={id} />}
                                                {execution &&
                                                    event.resultsRequireRelease &&
                                                    user.checkPrivilege(updateResultGlobal) && (
                                                        <ReleaseCheck eventId={id} />
                                                    )}
                                                {loadShifts && (
                                                    <ButtonLink
                                                        to="/event/$eventId"
                                                        params={{eventId: id}}
                                                        search={{tab: 'organization'}}>
                                                        {label('operations.shifts')}
                                                    </ButtonLink>
                                                )}
                                            </Stack>
                                            {schedule.data.slots.length > 0 && (
                                                <PlanTools
                                                    schedule={schedule.data}
                                                    name={event.name}
                                                    asOf={asOf}
                                                />
                                            )}
                                        </>
                                    )}
                                </Stack>
                            )}
                            <Box
                                sx={{
                                    minWidth: 0,
                                    borderLeft: {md: loadPlan ? 1 : 0},
                                    borderColor: {md: 'divider'},
                                    pl: {md: loadPlan ? 3 : 0},
                                }}>
                                <Typography variant="h4">
                                    {label(
                                        phase === 'race'
                                            ? 'operations.race'
                                            : phase === 'unfinished'
                                              ? 'operations.unfinished'
                                              : phase === 'review'
                                                ? 'operations.review'
                                                : 'learning.guide.title',
                                    )}
                                </Typography>
                                {phase === 'prepare' && (
                                    <>
                                        <Typography variant="body2" sx={{my: 1}}>
                                            {t('progress', {done, total: steps.length})}
                                        </Typography>
                                        <LinearProgress
                                            variant="determinate"
                                            value={(100 * done) / steps.length}
                                            aria-label={t('title')}
                                        />
                                    </>
                                )}
                                {next && (
                                    <ButtonLink {...next.link} variant="contained" sx={{my: 1.5}}>
                                        {next.name}
                                    </ButtonLink>
                                )}
                                {internal && (stations.error || stations.stale) && (
                                    <Alert
                                        severity="warning"
                                        action={
                                            <Button onClick={stations.reload}>{t('retry')}</Button>
                                        }>
                                        {label('operations.courseUnknown')}
                                    </Alert>
                                )}
                                {hint && (
                                    <Alert severity="info" sx={{my: 1}}>
                                        {label(`operations.${hint}`)}
                                        <Box>
                                            <ButtonLink
                                                to="/event/$eventId/timing/leitstand"
                                                params={{eventId: id}}
                                                search={{setup: 'course'}}
                                                {...workplaceLinkProps(id, 'leitstand')}>
                                                {label('operations.courseSetup')}
                                            </ButtonLink>
                                        </Box>
                                    </Alert>
                                )}
                                <Box
                                    component="details"
                                    sx={{mt: 1, '& summary': {cursor: 'pointer', fontWeight: 600}}}>
                                    <summary>
                                        {phase === 'prepare'
                                            ? t('all')
                                            : label('operations.preparation')}
                                    </summary>
                                    {steps.map(s => (
                                        <Stack
                                            key={s.name}
                                            direction="row"
                                            alignItems="center"
                                            spacing={1}>
                                            <Typography variant="body2" color="text.secondary">
                                                {s.done ? t('done') : t('open')}
                                            </Typography>
                                            <ButtonLink {...s.link} sx={{textAlign: 'left'}}>
                                                {s.name}
                                            </ButtonLink>
                                        </Stack>
                                    ))}
                                </Box>
                            </Box>
                        </Box>
                    </>
                )}
            </Box>
        </DisclosurePanel>
    )
}
