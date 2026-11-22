import {useMemo} from 'react'
import {Card, CardContent, Chip, Stack, Typography} from '@mui/material'
import EventAvailableIcon from '@mui/icons-material/EventAvailable'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {formatISO} from 'date-fns'
import AppHeader from '@components/qrApp/AppHeader.tsx'
import AppColumn from '@components/qrApp/AppColumn.tsx'
import {EmptyState, ErrorState, LoadingState} from '@components/ui'
import {useAppSession} from '@contexts/app/AppSessionContext.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
import {getOpenTasksForUser, getWorkShiftsForUser} from '@api/sdk.gen.ts'
import {TaskDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen.ts'
import {groupShifts, ShiftPhase, sortOpenTasks} from '@components/qrApp/myAssignments.ts'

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

    const groups = useMemo(() => groupShifts(shifts.data?.data ?? [], now), [shifts.data, now])
    const openTasks = useMemo(() => sortOpenTasks(tasks.data?.data ?? []), [tasks.data])

    const heading = (title: string) => (
        <Typography variant="overline" color="text.secondary">
            {title}
        </Typography>
    )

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
                borderWidth: phase === 'now' ? 2 : 1,
                borderColor: phase === 'now' ? 'primary.main' : 'divider',
                opacity: phase === 'past' ? 0.7 : 1,
            }}>
            <CardContent>
                <Stack
                    direction="row"
                    spacing={1}
                    alignItems="baseline"
                    justifyContent="space-between">
                    <Typography sx={{fontWeight: 700}}>{shift.title}</Typography>
                    {phase === 'now' && (
                        <Chip size="small" color="primary" label={t('app.assignments.now')} />
                    )}
                </Stack>
                <Typography>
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
                    <Typography sx={{fontWeight: 700}}>{task.name}</Typography>
                    <Chip size="small" label={t(`task.${task.state}`)} />
                </Stack>
                {task.dueDate && (
                    <Typography>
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
    const nothing =
        groups.now.length + groups.next.length + groups.past.length + openTasks.length === 0

    return (
        <AppColumn>
            <AppHeader
                title={t('app.assignments.title')}
                subtitle={event?.name}
                onBack={() => void navigate({to: '/app'})}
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
                    {groups.now.length > 0 && (
                        <Stack spacing={1}>
                            {heading(t('app.assignments.now'))}
                            {groups.now.map(s => shiftCard(s, 'now'))}
                        </Stack>
                    )}
                    {groups.next.length > 0 && (
                        <Stack spacing={1}>
                            {heading(t('app.assignments.next'))}
                            {groups.next.map(s => shiftCard(s, 'next'))}
                        </Stack>
                    )}
                    {openTasks.length > 0 && (
                        <Stack spacing={1}>
                            {heading(t('app.assignments.tasks'))}
                            {openTasks.map(taskCard)}
                        </Stack>
                    )}
                    {groups.past.length > 0 && (
                        <Stack spacing={1}>
                            {heading(t('app.assignments.past'))}
                            {groups.past.map(s => shiftCard(s, 'past'))}
                        </Stack>
                    )}
                </>
            )}
        </AppColumn>
    )
}

export default MyAssignmentsPage
