import {useMemo} from 'react'
import {Card, CardContent, Chip, Paper, Stack, Typography} from '@mui/material'
import EventAvailableIcon from '@mui/icons-material/EventAvailable'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {formatISO} from 'date-fns'
import AppPageHeader from '@components/qrApp/AppPageHeader.tsx'
import AppSectionHeading from '@components/qrApp/AppSectionHeading.tsx'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import {EmptyState, ErrorState, LoadingState} from '@components/ui'
import {useAppSession} from '@contexts/app/AppSessionContext.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
import {getOpenTasksForUser, getWorkShiftsForUser} from '@api/sdk.gen.ts'
import {TaskDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen.ts'
import {
    groupShifts,
    ShiftPhase,
    sortOpenTasks,
    splitByEvent,
    summarizeShifts,
} from '@components/qrApp/myAssignments.ts'

/** Vergangene Schichten der letzten zwölf Stunden bleiben sichtbar (etwa: „war ich schon dran?“). */
const PAST_WINDOW_MS = 12 * 60 * 60 * 1000

const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})
const day = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    })

/**
 * „Meine Einsätze“: die eigenen Schichten und offenen Aufgaben, nur zum Ansehen. Der Server liefert die eigenen
 * ohne weiteres Recht (`/user/{id}/workshift`, `/user/{id}/task`); eingeteilt wird in der Verwaltung.
 */
const MyAssignmentsPage = () => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const user = useUser()
    const {event} = useAppSession()
    const userId = user.loggedIn ? user.id : ''
    // Einmal beim Öffnen festgehalten: die Seite ist ein Blick, kein Live-Bild.
    const now = useMemo(() => new Date(), [])

    const shifts = useFetch(
        signal =>
            getWorkShiftsForUser({
                signal,
                path: {userId},
                query: {
                    timeFrom: formatISO(now.getTime() - PAST_WINDOW_MS).slice(0, 19),
                },
            }),
        {preCondition: () => userId !== '', deps: [userId]},
    )
    const tasks = useFetch(
        signal => getOpenTasksForUser({signal, path: {userId}, query: {limit: 100}}),
        {preCondition: () => userId !== '', deps: [userId]},
    )

    // Was zur gewählten Veranstaltung gehört, steht vorn; Aufgaben und Schichten anderer
    // Veranstaltungen (oft liegen gebliebene alte) folgen getrennt am Ende.
    const shiftsByEvent = useMemo(
        () => splitByEvent(shifts.data?.data ?? [], event?.id),
        [shifts.data, event?.id],
    )
    const tasksByEvent = useMemo(
        () => splitByEvent(tasks.data?.data ?? [], event?.id),
        [tasks.data, event?.id],
    )
    const groups = useMemo(() => groupShifts(shiftsByEvent.here, now), [shiftsByEvent, now])
    const openTasks = useMemo(() => sortOpenTasks(tasksByEvent.here), [tasksByEvent])
    const elsewhereShifts = useMemo(
        () => groupShifts(shiftsByEvent.elsewhere, now),
        [shiftsByEvent, now],
    )
    const elsewhereTasks = useMemo(() => sortOpenTasks(tasksByEvent.elsewhere), [tasksByEvent])
    const summary = useMemo(() => summarizeShifts(groups, now), [groups, now])
    const summaryText =
        summary.kind === 'now'
            ? t('app.assignments.summary.now', {
                  title: summary.shift.title,
                  until: time(summary.shift.timeTo),
              })
            : summary.kind === 'next'
              ? summary.sameDay
                  ? t('app.assignments.summary.next', {
                        title: summary.shift.title,
                        at: time(summary.shift.timeFrom),
                    })
                  : t('app.assignments.summary.nextLater', {
                        title: summary.shift.title,
                        at: `${day(summary.shift.timeFrom)}, ${time(summary.shift.timeFrom)}`,
                    })
              : t('app.assignments.summary.none')

    const eventLabel = (eventId: string, eventName: string) =>
        eventId === event?.id ? null : (
            <Typography variant="body2" color="text.secondary">
                {eventName}
            </Typography>
        )

    const shiftCard = (shift: WorkShiftWithAssignedUsersDto, phase: ShiftPhase) => (
        <Card
            key={shift.id}
            variant="outlined"
            sx={{
                ...(phase === 'now' ? {borderWidth: 2, borderColor: 'primary.main'} : {}),
                opacity: phase === 'past' ? 0.7 : 1,
            }}>
            <CardContent>
                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="baseline"
                    justifyContent="space-between">
                    <Typography variant="h6" component="h3" sx={{overflowWrap: 'anywhere'}}>
                        {shift.title}
                    </Typography>
                    {phase === 'now' && (
                        <Chip
                            size="small"
                            color="primary"
                            label={t('app.assignments.now')}
                            sx={{flexShrink: 0}}
                        />
                    )}
                </Stack>
                <Typography sx={{fontVariantNumeric: 'tabular-nums'}}>
                    {day(shift.timeFrom)} · {time(shift.timeFrom)}–{time(shift.timeTo)}
                </Typography>
                {shift.workTypeName && (
                    <Typography variant="body2" color="text.secondary">
                        {shift.workTypeName}
                    </Typography>
                )}
                {shift.remark && <Typography variant="body2">{shift.remark}</Typography>}
                {eventLabel(shift.event, shift.eventName)}
            </CardContent>
        </Card>
    )

    const taskCard = (task: TaskDto) => (
        <Card key={task.id} variant="outlined">
            <CardContent>
                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="baseline"
                    justifyContent="space-between">
                    <Typography variant="h6" component="h3" sx={{overflowWrap: 'anywhere'}}>
                        {task.name}
                    </Typography>
                    <Chip size="small" label={t(`task.${task.state}`)} sx={{flexShrink: 0}} />
                </Stack>
                {task.dueDate && (
                    <Typography sx={{fontVariantNumeric: 'tabular-nums'}}>
                        {t('app.assignments.due', {
                            when: `${day(task.dueDate)} ${time(task.dueDate)}`,
                        })}
                    </Typography>
                )}
                {task.description && <Typography variant="body2">{task.description}</Typography>}
                {eventLabel(task.event, task.eventName)}
            </CardContent>
        </Card>
    )

    const loading = (shifts.pending && !shifts.data) || (tasks.pending && !tasks.data)
    const failed = shifts.error !== null || tasks.error !== null
    const elsewhereCount =
        elsewhereShifts.now.length + elsewhereShifts.next.length + elsewhereTasks.length
    const nothing =
        groups.now.length +
            groups.next.length +
            groups.past.length +
            openTasks.length +
            elsewhereCount ===
        0

    return (
        <AppColumn>
            <AppPageHeader
                title={t('app.assignments.title')}
                subtitle={event?.name}
                onBack={() => void navigate({to: '/app'})}
                help
            />
            {loading ? (
                <LoadingState variant="section" />
            ) : failed ? (
                <ErrorState
                    message={t('app.assignments.error')}
                    onRetry={() => {
                        shifts.reload()
                        tasks.reload()
                    }}
                />
            ) : nothing ? (
                <EmptyState
                    icon={<EventAvailableIcon />}
                    title={t('app.assignments.empty.title')}
                    description={t('app.assignments.empty.description')}
                />
            ) : (
                <>
                    {/* Der Zustand in einem Satz: was jetzt dran ist, sonst bis wann nichts. */}
                    <Paper
                        variant="outlined"
                        role="status"
                        sx={{
                            px: 2,
                            py: 1.5,
                            ...(summary.kind === 'now'
                                ? {borderWidth: 2, borderColor: 'primary.main'}
                                : {}),
                        }}>
                        <Typography variant="h6" component="p" sx={{overflowWrap: 'anywhere'}}>
                            {summaryText}
                        </Typography>
                    </Paper>
                    {groups.now.length > 0 && (
                        <Stack spacing={1}>
                            <AppSectionHeading>{t('app.assignments.now')}</AppSectionHeading>
                            {groups.now.map(s => shiftCard(s, 'now'))}
                        </Stack>
                    )}
                    {groups.next.length > 0 && (
                        <Stack spacing={1}>
                            <AppSectionHeading>{t('app.assignments.next')}</AppSectionHeading>
                            {groups.next.map(s => shiftCard(s, 'next'))}
                        </Stack>
                    )}
                    {openTasks.length > 0 && (
                        <Stack spacing={1}>
                            <AppSectionHeading>{t('app.assignments.tasks')}</AppSectionHeading>
                            {openTasks.map(taskCard)}
                        </Stack>
                    )}
                    {groups.past.length > 0 && (
                        <Stack spacing={1}>
                            <AppSectionHeading>{t('app.assignments.past')}</AppSectionHeading>
                            {groups.past.map(s => shiftCard(s, 'past'))}
                        </Stack>
                    )}
                    {elsewhereCount > 0 && (
                        <Stack spacing={1}>
                            <AppSectionHeading>
                                {t('app.assignments.otherEvents')}
                            </AppSectionHeading>
                            {elsewhereShifts.now.map(s => shiftCard(s, 'now'))}
                            {elsewhereShifts.next.map(s => shiftCard(s, 'next'))}
                            {elsewhereTasks.map(taskCard)}
                        </Stack>
                    )}
                </>
            )}
        </AppColumn>
    )
}

export default MyAssignmentsPage
