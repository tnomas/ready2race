import {MouseEvent, useRef, useState} from 'react'
import {
    Box,
    Card,
    IconButton,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material'
import ArrowForward from '@mui/icons-material/ArrowForward'
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import MoreVert from '@mui/icons-material/MoreVert'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {deleteEventRegistration, getEventDays} from '@api/sdk.gen.ts'
import {EventRegistrationViewDto} from '@api/types.gen.ts'
import {deleteRegistrationOwn} from '@authorization/privileges.ts'
import {ButtonLink, EmptyState, LoadingState, SectionHeader} from '@components/ui'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {canRegisterClub} from '@contexts/user/scopeUser.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useFormatMoney} from '@utils/money.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {statusTextColor} from '../../theme/themeColors.ts'
import ClubRegistrationEntries from './ClubRegistrationEntries.tsx'
import ClubRaceDay from './ClubRaceDay.tsx'
import ClubOrganizerContact from './ClubOrganizerContact.tsx'
import {raceDayStage} from './clubRaceDayLogic.ts'
import {
    clubRegistrationStatus,
    RegistrationPeriod,
    remainingKind,
    totalFees,
} from './clubRegistrationStatusLogic.ts'

type Props = {
    event: RegistrationPeriod & {id: string; organizerId?: string}
    /** Die Meldung des eigenen Vereins; `null` = noch keine, `undefined` = wird geladen. */
    registration: EventRegistrationViewDto | null | undefined
    /** Nach dem Löschen: die Meldung neu laden. */
    onChanged: () => void
}

/**
 * „Meine Meldung“ aus Sicht des Vereins: wo er steht (nicht gemeldet, gemeldet, Meldezeitraum
 * noch nicht offen, Nachmeldung, geschlossen) und die eine Handlung, die jetzt dran ist. Ersetzt
 * für Konten ohne Blick auf alle Meldungen die Tabelle, in der höchstens eine Zeile stand; was
 * deren Zeile anbot (ansehen, Nachricht lesen, löschen), bleibt hier erreichbar.
 */
const ClubRegistrationStatus = ({event, registration, onChanged}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const feedback = useFeedback()
    const formatMoney = useFormatMoney()
    const {confirmAction} = useConfirmation()

    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
    const [deleting, setDeleting] = useState(false)
    const deletingRef = useRef(false)

    // Kurz vor, während und nach der Veranstaltung zählt der Renntag mehr als die Meldung. Die
    // Tage der Veranstaltung stehen nicht an ihr selbst, sondern in ihrer Tagesliste.
    const {data: days} = useFetch(
        signal => getEventDays({signal, path: {eventId: event.id}, query: {limit: 100}}),
        {deps: [event.id]},
    )
    const dates = (days?.data ?? []).map(day => day.date).sort()
    const stage = raceDayStage(dates[0], dates[dates.length - 1], new Date())

    if (registration === undefined) {
        return (
            <Card component={'section'} sx={{p: 2}}>
                <LoadingState />
            </Card>
        )
    }

    const registered = registration !== null
    const {phase, action} = clubRegistrationStatus({
        period: event,
        registered,
        canRegister: canRegisterClub(user),
        now: new Date(),
    })

    const date = (value: string) => format(new Date(value), t('format.datetime'))
    const remaining = (daysLeft: number) => {
        switch (remainingKind(daysLeft)) {
            case 'today':
                return t('event.registration.club.remaining.today')
            case 'tomorrow':
                return t('event.registration.club.remaining.tomorrow')
            case 'days':
                return t('event.registration.club.remaining.days', {count: daysLeft})
        }
    }

    const phaseText = (() => {
        switch (phase.kind) {
            case 'unscheduled':
                return t('event.registration.club.phase.unscheduled')
            case 'upcoming':
                return t('event.registration.club.phase.upcoming', {date: date(phase.opensAt)})
            case 'open': {
                const main =
                    phase.deadline === null || phase.daysLeft === null
                        ? registered
                            ? t('event.registration.club.phase.openNoDeadlineRegistered')
                            : t('event.registration.club.phase.openNoDeadline')
                        : t(
                              registered
                                  ? 'event.registration.club.phase.openRegistered'
                                  : 'event.registration.club.phase.open',
                              {
                                  date: date(phase.deadline),
                                  remaining: remaining(phase.daysLeft),
                              },
                          )
                return phase.lateUntil
                    ? `${main} ${t('event.registration.club.phase.lateFollows', {
                          date: date(phase.lateUntil),
                      })}`
                    : main
            }
            case 'late':
                return t(
                    registered
                        ? 'event.registration.club.phase.lateRegistered'
                        : 'event.registration.club.phase.late',
                    {date: date(phase.deadline), remaining: remaining(phase.daysLeft)},
                )
            case 'closed':
                return t(
                    registered
                        ? 'event.registration.club.phase.closedRegistered'
                        : 'event.registration.club.phase.closed',
                    {date: date(phase.closedAt)},
                )
        }
    })()

    const mainAction = action && (
        <ButtonLink
            to={'/event/$eventId/register'}
            params={{eventId: event.id}}
            variant={'contained'}
            endIcon={<ArrowForward />}>
            {action === 'edit'
                ? t('event.registration.club.action.edit')
                : t('event.registration.club.action.start')}
        </ButtonLink>
    )

    // Nach dem Meldeschluss ändert nur noch das Regattabüro: Die Karte nennt, wer das ist.
    const contactLine =
        phase.kind === 'closed' && event.organizerId ? (
            <ClubOrganizerContact organizerId={event.organizerId} />
        ) : null

    if (registration === null) {
        return (
            <Card component={'section'}>
                <EmptyState
                    icon={<AssignmentOutlined />}
                    title={
                        phase.kind === 'closed'
                            ? t('event.registration.club.title.missed')
                            : t('event.registration.club.title.notRegistered')
                    }
                    description={
                        <>
                            {phaseText}
                            {contactLine}
                        </>
                    }
                    action={mainAction || undefined}
                />
            </Card>
        )
    }

    const entityName = t('event.registration.registration')
    const requestDelete = () => {
        setMenuAnchor(null)
        confirmAction(
            async () => {
                // Sperre gegen den Doppelklick, bevor der nächste Render den Eintrag sperrt.
                if (deletingRef.current) return
                deletingRef.current = true
                const {error} = await runRequest(setDeleting, () =>
                    deleteEventRegistration({
                        path: {eventId: registration.eventId, eventRegistrationId: registration.id},
                    }),
                ).finally(() => {
                    deletingRef.current = false
                })
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    feedback.error(t('entity.delete.error', {entity: entityName}))
                } else {
                    feedback.success(t('entity.delete.success', {entity: entityName}))
                }
                onChanged()
            },
            {
                title: t('entity.delete.confirmTitle', {entity: entityName}),
                content: t('entity.delete.confirmGeneric'),
                okText: t('common.delete'),
                destructive: true,
            },
        )
    }

    const canDelete = user.checkPrivilege(deleteRegistrationOwn)
    const fees = totalFees(registration)
    const lateFees = Number(registration.lateFees)

    const facts: Array<{label: string; value: string; note?: string}> = [
        {
            label: t('event.registration.registrations'),
            value: String(registration.competitionRegistrationCount),
        },
        {label: t('event.participants'), value: String(registration.participantCount)},
        // Ohne hinterlegte Gebühren bleibt das Meldegeld weg, statt „0,00 €“ zu zeigen.
        ...(fees > 0
            ? [
                  {
                      label: t('event.registration.fees.total'),
                      value: formatMoney(fees),
                      note:
                          lateFees > 0
                              ? t('event.registration.fees.split', {
                                    regular: formatMoney(Number(registration.regularFees)),
                                    late: formatMoney(lateFees),
                                })
                              : undefined,
                  },
              ]
            : []),
        {label: t('entity.updatedAt'), value: date(registration.updatedAt)},
    ]

    return (
        <Card component={'section'} sx={{p: 2}}>
            <SectionHeader
                level={2}
                title={t('event.registration.club.title.registered')}
                description={phaseText}
                actions={
                    <>
                        <ButtonLink
                            to={'/event/$eventId/registration/$eventRegistrationId'}
                            params={{
                                eventId: registration.eventId,
                                eventRegistrationId: registration.id,
                            }}
                            variant={'outlined'}>
                            {t('event.registration.club.details')}
                        </ButtonLink>
                        {mainAction}
                        {canDelete && (
                            <>
                                <Tooltip title={t('common.actions')}>
                                    <IconButton
                                        aria-label={t('common.actions')}
                                        aria-haspopup={'menu'}
                                        onClick={(e: MouseEvent<HTMLElement>) =>
                                            setMenuAnchor(e.currentTarget)
                                        }
                                        sx={{cursor: 'pointer'}}>
                                        <MoreVert />
                                    </IconButton>
                                </Tooltip>
                                <Menu
                                    anchorEl={menuAnchor}
                                    open={menuAnchor !== null}
                                    onClose={() => setMenuAnchor(null)}>
                                    <MenuItem
                                        onClick={requestDelete}
                                        disabled={deleting}
                                        sx={{
                                            cursor: 'pointer',
                                            color: theme => statusTextColor(theme, 'error'),
                                        }}>
                                        <ListItemIcon sx={{color: 'inherit'}}>
                                            <DeleteOutline fontSize={'small'} />
                                        </ListItemIcon>
                                        <ListItemText>
                                            {t('event.registration.club.delete')}
                                        </ListItemText>
                                    </MenuItem>
                                </Menu>
                            </>
                        )}
                    </>
                }
            />
            {contactLine && <Box sx={{mt: -1, mb: 2}}>{contactLine}</Box>}
            <Stack
                component={'dl'}
                direction={'row'}
                flexWrap={'wrap'}
                useFlexGap
                sx={{m: 0, columnGap: 4, rowGap: 1.5}}>
                {facts.map(fact => (
                    <Box key={fact.label}>
                        <Typography component={'dt'} variant={'body2'} color={'text.secondary'}>
                            {fact.label}
                        </Typography>
                        <Box component={'dd'} sx={{m: 0}}>
                            <Typography sx={{fontWeight: 600, fontVariantNumeric: 'tabular-nums'}}>
                                {fact.value}
                            </Typography>
                            {fact.note && (
                                <Typography variant={'caption'} color={'text.secondary'}>
                                    {fact.note}
                                </Typography>
                            )}
                        </Box>
                    </Box>
                ))}
            </Stack>
            {stage !== 'far' && (
                <Box sx={{mt: 2, pt: 2, borderTop: 1, borderColor: 'divider'}}>
                    <ClubRaceDay eventId={registration.eventId} stage={stage} />
                </Box>
            )}
            <Box sx={{mt: 2, pt: 2, borderTop: 1, borderColor: 'divider'}}>
                <ClubRegistrationEntries
                    eventId={registration.eventId}
                    version={registration.updatedAt}
                />
            </Box>
            {registration.message && (
                <Box sx={{mt: 2, pt: 2, borderTop: 1, borderColor: 'divider'}}>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('event.registration.club.yourMessage')}
                    </Typography>
                    <Typography sx={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
                        {registration.message}
                    </Typography>
                </Box>
            )}
        </Card>
    )
}

export default ClubRegistrationStatus
