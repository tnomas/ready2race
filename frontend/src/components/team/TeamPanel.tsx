import {useEffect, useMemo, useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    Autocomplete,
    Box,
    Button,
    IconButton,
    MenuItem,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from '@mui/material'
import {Delete, Send} from '@mui/icons-material'
import {useRouter} from '@tanstack/react-router'
import {
    assignEventRole,
    assignOrganizerRole,
    deleteEventStaffInvitation,
    deleteOrganizerStaffInvitation,
    getEventStaff,
    getEventStaffInvitations,
    getOrganizerStaff,
    getOrganizerStaffInvitations,
    getRoles,
    getUser,
    getUsers,
    inviteEventStaff,
    inviteOrganizerStaff,
    removeEventRole,
    removeOrganizerRole,
    resendEventStaffInvitation,
    resendOrganizerStaffInvitation,
} from '@api/sdk.gen.ts'
import type {ApiError, AppUserDto, EmailLanguage, RoleAssignmentDto} from '@api/types.gen.ts'
import {useAuthenticatedUser} from '@contexts/user/UserContext.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {readStaffGlobal, updateStaffGlobal} from '@authorization/privileges.ts'
import {roleLabel} from '@authorization/roleLabels.ts'
import {roleOfInactiveApp} from '../../pages/event/eventApps.ts'
import {EmptyState, ErrorState, LevelMark, LoadingState, TextLink} from '@components/ui'
import {
    assignableRolesInContext,
    canReadOrganizerTeam,
    InvitationRow,
    invitationRows,
    peopleToLoad,
    roleChangeSteps,
    rowEditable,
    TeamPerson,
    TeamRow,
    teamErrorKey,
    teamRows,
} from './teamLogic.ts'

/** Wessen Team: eine Veranstaltung (mit ihrem Ausrichter, wenn bekannt) oder ein Ausrichter. */
export type TeamTarget =
    | {kind: 'event'; eventId: string; organizerId?: string}
    | {kind: 'organizer'; organizerId: string}

type Outcome = {error?: unknown; response?: Response}

const staffApi = (target: TeamTarget) =>
    target.kind === 'event'
        ? {
              list: (signal: AbortSignal) =>
                  getEventStaff({signal, path: {eventId: target.eventId}}),
              assign: (userId: string, roleId: string) =>
                  assignEventRole({path: {eventId: target.eventId}, body: {userId, roleId}}),
              remove: (assignmentId: string) =>
                  removeEventRole({path: {eventId: target.eventId, assignmentId}}),
              invite: (body: Parameters<typeof inviteEventStaff>[0]['body']) =>
                  inviteEventStaff({path: {eventId: target.eventId}, body}),
              invitations: (signal: AbortSignal) =>
                  getEventStaffInvitations({signal, path: {eventId: target.eventId}}),
              revokeInvitation: (invitationId: string) =>
                  deleteEventStaffInvitation({path: {eventId: target.eventId, invitationId}}),
              resendInvitation: (invitationId: string, callbackUrl: string) =>
                  resendEventStaffInvitation({
                      path: {eventId: target.eventId, invitationId},
                      body: {callbackUrl},
                  }),
              rolesQuery: {limit: 500, event: target.eventId},
          }
        : {
              list: (signal: AbortSignal) =>
                  getOrganizerStaff({signal, path: {organizerId: target.organizerId}}),
              assign: (userId: string, roleId: string) =>
                  assignOrganizerRole({
                      path: {organizerId: target.organizerId},
                      body: {userId, roleId},
                  }),
              remove: (assignmentId: string) =>
                  removeOrganizerRole({path: {organizerId: target.organizerId, assignmentId}}),
              invite: (body: Parameters<typeof inviteOrganizerStaff>[0]['body']) =>
                  inviteOrganizerStaff({path: {organizerId: target.organizerId}, body}),
              invitations: (signal: AbortSignal) =>
                  getOrganizerStaffInvitations({signal, path: {organizerId: target.organizerId}}),
              revokeInvitation: (invitationId: string) =>
                  deleteOrganizerStaffInvitation({
                      path: {organizerId: target.organizerId, invitationId},
                  }),
              resendInvitation: (invitationId: string, callbackUrl: string) =>
                  resendOrganizerStaffInvitation({
                      path: {organizerId: target.organizerId, invitationId},
                      body: {callbackUrl},
                  }),
              rolesQuery: {limit: 500},
          }

const personOf = (u: AppUserDto): TeamPerson => ({
    id: u.id,
    name: `${u.firstname} ${u.lastname}`.trim(),
    email: u.email,
})

/**
 * Team einer Veranstaltung bzw. eines Ausrichters (ADR-0124): Zuweisungen in genau diesem Kontext
 * anlegen, Rolle wechseln, entfernen; ein vorhandenes Konto wählen oder per E-Mail einladen. Wer
 * über eine Zuweisung beim Ausrichter ohnehin an der Veranstaltung arbeitet, steht lesend darunter.
 * Ob eine Vergabe erlaubt ist, entscheidet der Server (STAFF und Teilmengenregel im Kontext).
 */
const TeamPanel = ({target}: {target: TeamTarget}) => {
    const {t, i18n} = useTranslation()
    const user = useAuthenticatedUser()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const router = useRouter()
    const api = staffApi(target)
    // Abrufe hängen am Ziel, nicht am (je Render neuen) Adapter.
    const targetKey =
        target.kind === 'event' ? `event:${target.eventId}` : `organizer:${target.organizerId}`
    const canRead = user.checkPrivilege(readStaffGlobal)
    const canWrite = user.checkPrivilege(updateStaffGlobal)
    const [busy, setBusy] = useState(false)

    const staff = useFetch(signal => api.list(signal), {
        preCondition: () => canRead,
        deps: [targetKey, canRead],
    })
    // Wer beim Ausrichter zugewiesen ist, arbeitet an jeder seiner Veranstaltungen: lesend, nur
    // wenn der Betrachter das Team des Ausrichters sehen darf (sonst bleibt der Block weg).
    const inheritedOrganizer =
        target.kind === 'event' &&
        target.organizerId !== undefined &&
        canReadOrganizerTeam(user.grants, target.organizerId)
            ? target.organizerId
            : undefined
    const inherited = useFetch(
        signal => getOrganizerStaff({signal, path: {organizerId: inheritedOrganizer ?? ''}}),
        {
            preCondition: () => canRead && inheritedOrganizer !== undefined,
            deps: [inheritedOrganizer, canRead],
        },
    )
    // Offene Einladungen dieses Kontexts (READ STAFF hier, nicht READ USER der Plattform).
    const invitations = useFetch(signal => api.invitations(signal), {
        preCondition: () => canRead,
        deps: [targetKey, canRead],
    })
    const callbackUrl =
        location.origin +
        (router.basepath && router.basepath !== '/'
            ? `/${router.basepath.replace(/^\/+|\/+$/g, '')}`
            : '') +
        '/invitation/'
    const roles = useFetch(signal => getRoles({signal, query: {...api.rolesQuery}}), {
        preCondition: () => canRead,
        deps: [targetKey, canRead],
    })

    const assignments: RoleAssignmentDto[] = useMemo(() => staff.data ?? [], [staff.data])
    const inheritedAssignments: RoleAssignmentDto[] = useMemo(
        () => inherited.data ?? [],
        [inherited.data],
    )

    // Namen der zugewiesenen Konten (je Konto ein Abruf; Teams sind klein).
    const [people, setPeople] = useState<ReadonlyMap<string, TeamPerson>>(new Map())
    const requested = useRef(new Set<string>())
    useEffect(() => {
        const missing = peopleToLoad(assignments, inheritedAssignments).filter(
            id => !requested.current.has(id),
        )
        if (missing.length === 0) return
        missing.forEach(id => requested.current.add(id))
        // Nicht abbrechen: ein angefangener Abruf füllt die Namen auch für den nächsten Stand.
        Promise.all(missing.map(id => getUser({path: {userId: id}}).then(r => r.data)))
            .then(found => {
                setPeople(prev => {
                    const next = new Map(prev)
                    found.forEach(u => u && next.set(u.id, personOf(u)))
                    return next
                })
            })
            .catch(() => missing.forEach(id => requested.current.delete(id)))
    }, [assignments, inheritedAssignments])

    // Jobs tragen übersetzte Namen (roleLabel), eigene Rollen ihren eigenen.
    // Rollen abgeschalteter Apps (ADR-0125): nicht mehr angeboten, vergebene bleiben gekennzeichnet.
    const labelled = useMemo(
        () =>
            (roles.data?.data ?? []).map(r => ({
                ...r,
                name: roleOfInactiveApp(r, user)
                    ? `${roleLabel(r, t)} · ${t('team.appInactive')}`
                    : roleLabel(r, t),
            })),
        [roles.data, t, user],
    )
    const roleNames = useMemo(() => new Map(labelled.map(r => [r.id, r.name])), [labelled])
    const offeredRoles = useMemo(
        () => assignableRolesInContext(labelled.filter(r => !roleOfInactiveApp(r, user))),
        [labelled, user],
    )
    const rows = useMemo(
        () => teamRows(assignments, people, roleNames),
        [assignments, people, roleNames],
    )
    const pendingInvitations = useMemo(
        () => invitationRows(invitations.data ?? [], roleNames, new Date()),
        [invitations.data, roleNames],
    )
    const inheritedRows = useMemo(
        () => teamRows(inheritedAssignments, people, roleNames),
        [inheritedAssignments, people, roleNames],
    )

    const report = async (outcome: Outcome): Promise<boolean> => {
        if (!outcome.error && outcome.response?.ok !== false) return true
        const body = outcome.error as Partial<ApiError> | undefined
        feedback.error(t(teamErrorKey(outcome.response?.status, body?.errorCode)))
        return false
    }

    const run = async (f: () => Promise<Outcome>): Promise<boolean> => {
        setBusy(true)
        try {
            return await report(await f())
        } catch {
            feedback.error(t('common.error.unexpected'))
            return false
        } finally {
            setBusy(false)
        }
    }

    const changeRole = async (row: TeamRow, roleId: string) => {
        const steps = roleChangeSteps(row, roleId)
        if (!steps) return
        const ok =
            (await run(() => api.assign(steps.assign.userId, steps.assign.roleId))) &&
            (await run(() => api.remove(steps.remove)))
        if (ok) feedback.success(t('team.changed'))
        staff.reload()
    }

    const remove = (row: TeamRow) =>
        confirmAction(
            async () => {
                if (await run(() => api.remove(row.assignmentId))) {
                    feedback.success(t('team.removed'))
                }
                staff.reload()
            },
            {
                title: t('team.removeTitle'),
                content: t('team.removeQuestion', {name: row.name, role: row.roleName}),
                okText: t('team.remove'),
                destructive: true,
            },
        )

    const revokeInvitation = (inv: InvitationRow) =>
        confirmAction(
            async () => {
                if (await run(() => api.revokeInvitation(inv.id))) {
                    feedback.success(t('user.invitation.withdrawSuccess'))
                }
                invitations.reload()
            },
            {
                content: t('user.invitation.withdrawConfirm', {email: inv.email}),
                okText: t('user.invitation.withdraw'),
                destructive: true,
            },
        )

    const resendInvitation = (inv: InvitationRow) =>
        confirmAction(
            async () => {
                if (await run(() => api.resendInvitation(inv.id, callbackUrl))) {
                    feedback.success(t('user.invitation.resendSuccess'))
                }
                invitations.reload()
            },
            {
                content: t('user.invitation.resendConfirm', {email: inv.email}),
                okText: t('user.invitation.resend'),
            },
        )

    if (!canRead) return null
    if (staff.pending && !staff.data) return <LoadingState variant={'section'} />
    if (staff.error) {
        return <ErrorState dense message={t('team.error.load')} onRetry={staff.reload} />
    }

    return (
        <Stack spacing={3} sx={{py: 2}}>
            {rows.length === 0 ? (
                <EmptyState dense title={t('team.empty')} />
            ) : (
                <Table size={'small'} aria-label={t('team.title')}>
                    <TableHead>
                        <TableRow>
                            <TableCell>{t('team.account')}</TableCell>
                            <TableCell>{t('team.role')}</TableCell>
                            <TableCell>{t('team.since')}</TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map(row => {
                            const editable = rowEditable(row, user.id, canWrite)
                            return (
                                <TableRow key={row.assignmentId}>
                                    <TableCell>
                                        <Typography variant={'body2'}>{row.name}</Typography>
                                        {row.email && (
                                            <Typography
                                                variant={'caption'}
                                                color={'text.secondary'}>
                                                {row.email}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {editable && offeredRoles.some(r => r.id === row.roleId) ? (
                                            <TextField
                                                select
                                                size={'small'}
                                                value={row.roleId}
                                                disabled={busy}
                                                inputProps={{
                                                    'aria-label': t('team.changeRoleOf', {
                                                        name: row.name,
                                                    }),
                                                }}
                                                onChange={e =>
                                                    void changeRole(row, e.target.value)
                                                }>
                                                {offeredRoles.map(r => (
                                                    <MenuItem key={r.id} value={r.id}>
                                                        {r.name}
                                                    </MenuItem>
                                                ))}
                                            </TextField>
                                        ) : (
                                            row.roleName
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {row.createdAt
                                            ? new Date(row.createdAt).toLocaleDateString(
                                                  i18n.language,
                                              )
                                            : '–'}
                                    </TableCell>
                                    <TableCell align={'right'}>
                                        {editable && (
                                            <Tooltip title={t('team.remove')}>
                                                <IconButton
                                                    aria-label={t('team.removeOf', {
                                                        name: row.name,
                                                        role: row.roleName,
                                                    })}
                                                    disabled={busy}
                                                    onClick={() => remove(row)}
                                                    sx={{cursor: 'pointer'}}>
                                                    <Delete fontSize={'small'} />
                                                </IconButton>
                                            </Tooltip>
                                        )}
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            )}

            {pendingInvitations.length > 0 && (
                <Box>
                    <Typography variant={'subtitle2'}>
                        {t('user.invitation.pendingInvitations')}
                    </Typography>
                    <Table size={'small'} aria-label={t('user.invitation.pendingInvitations')}>
                        <TableBody>
                            {pendingInvitations.map(inv => (
                                <TableRow key={inv.id}>
                                    <TableCell>
                                        <Typography variant={'body2'}>{inv.name}</Typography>
                                        <Typography variant={'caption'} color={'text.secondary'}>
                                            {inv.email}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>{inv.roles}</TableCell>
                                    <TableCell>
                                        {inv.expired
                                            ? t('team.invitationExpired')
                                            : `${t('user.invitation.expiresAt')} ${new Date(
                                                  inv.expiresAt,
                                              ).toLocaleDateString(i18n.language)}`}
                                    </TableCell>
                                    <TableCell align={'right'}>
                                        {canWrite && (
                                            <>
                                                <Tooltip title={t('user.invitation.resend')}>
                                                    <IconButton
                                                        aria-label={t('user.invitation.resend')}
                                                        disabled={busy}
                                                        onClick={() => resendInvitation(inv)}
                                                        sx={{cursor: 'pointer'}}>
                                                        <Send fontSize={'small'} />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title={t('user.invitation.withdraw')}>
                                                    <IconButton
                                                        aria-label={t('user.invitation.withdraw')}
                                                        disabled={busy}
                                                        onClick={() => revokeInvitation(inv)}
                                                        sx={{cursor: 'pointer'}}>
                                                        <Delete fontSize={'small'} />
                                                    </IconButton>
                                                </Tooltip>
                                            </>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Box>
            )}

            {canWrite && (
                <AddMember
                    contextEventId={target.kind === 'event' ? target.eventId : undefined}
                    busy={busy}
                    roles={offeredRoles}
                    onAssign={async (userId, roleId) => {
                        const ok = await run(() => api.assign(userId, roleId))
                        if (ok) feedback.success(t('team.assigned'))
                        staff.reload()
                        return ok
                    }}
                    onInvite={async ({roleId, ...body}: InviteFields) => {
                        // `roleId` gehört nicht in den Rumpf: Der Server lehnt unbekannte Felder ab (400).
                        const ok = await run(() =>
                            api.invite({
                                ...body,
                                roles: [roleId],
                                callbackUrl,
                            }),
                        )
                        if (ok) feedback.success(t('team.invited', {email: body.email}))
                        invitations.reload()
                        return ok
                    }}
                />
            )}

            {inheritedRows.length > 0 && (
                <Box sx={{pt: 1, borderTop: 1, borderColor: 'divider'}}>
                    <Stack direction={'row'} alignItems={'center'} gap={0.75}>
                        <Box sx={{color: 'primary.main'}}>
                            <LevelMark level={'organizer'} />
                        </Box>
                        <Typography variant={'subtitle2'}>{t('team.inherited.title')}</Typography>
                    </Stack>
                    <Typography variant={'caption'} color={'text.secondary'} component={'div'}>
                        {t('team.inherited.hint')}{' '}
                        <TextLink to={'/organizer/members'} variant={'caption'}>
                            {t('team.inherited.open')}
                        </TextLink>
                    </Typography>
                    <Box component={'ul'} sx={{m: 0, mt: 1, pl: 2.5}}>
                        {inheritedRows.map(row => (
                            <Typography component={'li'} variant={'body2'} key={row.assignmentId}>
                                {row.name} · {row.roleName}
                            </Typography>
                        ))}
                    </Box>
                </Box>
            )}
        </Stack>
    )
}

type InviteFields = {
    email: string
    firstname: string
    lastname: string
    language: EmailLanguage
    roleId: string
}

/** Hinzufügen: vorhandenes Konto wählen oder per E-Mail einladen, jeweils mit Rolle. */
const AddMember = ({
    busy,
    roles,
    contextEventId,
    onAssign,
    onInvite,
}: {
    busy: boolean
    roles: {id: string; name: string}[]
    /** Veranstaltung des Teams: Kontext der Kontosuche. */
    contextEventId?: string
    onAssign: (userId: string, roleId: string) => Promise<boolean>
    onInvite: (fields: InviteFields) => Promise<boolean>
}) => {
    const {t, i18n} = useTranslation()
    const [mode, setMode] = useState<'account' | 'invite'>('account')
    const [roleId, setRoleId] = useState('')
    const [search, setSearch] = useState('')
    const [account, setAccount] = useState<TeamPerson | null>(null)
    const [invite, setInvite] = useState({email: '', firstname: '', lastname: ''})

    const candidates = useFetch(
        // Im Team einer Veranstaltung in deren Kontext lesen: Wer das Team nur dort pflegt, hat
        // READ USER nur dort (sonst 403 und keine Auswahl).
        signal =>
            getUsers({
                signal,
                query: {limit: 20, search: search.trim() || undefined, event: contextEventId},
            }),
        {preCondition: () => mode === 'account', deps: [search, mode, contextEventId]},
    )
    const options = (candidates.data?.data ?? []).map(personOf)
    const language: EmailLanguage = i18n.language.startsWith('en')
        ? 'EN'
        : i18n.language.startsWith('da')
          ? 'DA'
          : 'DE'

    if (roles.length === 0) {
        return (
            <Typography variant={'body2'} color={'text.secondary'}>
                {t('team.noAssignableRoles')}
            </Typography>
        )
    }

    const roleSelect = (
        <TextField
            select
            size={'small'}
            label={t('team.role')}
            value={roleId}
            onChange={e => setRoleId(e.target.value)}
            sx={{minWidth: 200}}>
            {roles.map(r => (
                <MenuItem key={r.id} value={r.id}>
                    {r.name}
                </MenuItem>
            ))}
        </TextField>
    )

    const submit = async () => {
        if (mode === 'account' && account && roleId) {
            if (await onAssign(account.id, roleId)) setAccount(null)
        } else if (mode === 'invite' && roleId && invite.email.trim()) {
            if (await onInvite({...invite, email: invite.email.trim(), language, roleId})) {
                setInvite({email: '', firstname: '', lastname: ''})
            }
        }
    }
    const ready =
        roleId !== '' &&
        (mode === 'account'
            ? account !== null
            : invite.email.trim() !== '' &&
              invite.firstname.trim() !== '' &&
              invite.lastname.trim() !== '')

    return (
        <Stack spacing={2}>
            <Typography variant={'subtitle2'}>{t('team.add')}</Typography>
            <ToggleButtonGroup
                size={'small'}
                exclusive
                value={mode}
                onChange={(_, v: 'account' | 'invite' | null) => v && setMode(v)}>
                <ToggleButton value={'account'}>{t('team.mode.account')}</ToggleButton>
                <ToggleButton value={'invite'}>{t('team.mode.invite')}</ToggleButton>
            </ToggleButtonGroup>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={2} alignItems={{sm: 'center'}}>
                {mode === 'account' ? (
                    <Autocomplete
                        size={'small'}
                        sx={{minWidth: 280}}
                        options={options}
                        value={account}
                        loading={candidates.pending}
                        filterOptions={x => x}
                        getOptionLabel={o => (o.email ? `${o.name} (${o.email})` : o.name)}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        onChange={(_, v) => setAccount(v)}
                        onInputChange={(_, v, reason) => reason === 'input' && setSearch(v)}
                        noOptionsText={t('team.noAccounts')}
                        renderInput={params => <TextField {...params} label={t('team.account')} />}
                    />
                ) : (
                    <>
                        <TextField
                            size={'small'}
                            type={'email'}
                            label={t('user.email.email')}
                            value={invite.email}
                            onChange={e => setInvite({...invite, email: e.target.value})}
                        />
                        <TextField
                            size={'small'}
                            label={t('user.firstname')}
                            value={invite.firstname}
                            onChange={e => setInvite({...invite, firstname: e.target.value})}
                        />
                        <TextField
                            size={'small'}
                            label={t('user.lastname')}
                            value={invite.lastname}
                            onChange={e => setInvite({...invite, lastname: e.target.value})}
                        />
                    </>
                )}
                {roleSelect}
                <Button
                    variant={'contained'}
                    disabled={!ready || busy}
                    onClick={() => void submit()}
                    sx={{cursor: 'pointer'}}>
                    {mode === 'account' ? t('team.assign') : t('team.invite')}
                </Button>
            </Stack>
            {mode === 'invite' && (
                <Typography variant={'caption'} color={'text.secondary'}>
                    {t('team.inviteHint')}
                </Typography>
            )}
        </Stack>
    )
}

export default TeamPanel
