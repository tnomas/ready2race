import {statusTextColor} from '../../theme/themeColors.ts'
import {useState} from 'react'
import {
    Autocomplete,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Link,
    MenuItem,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material'
import Add from '@mui/icons-material/Add'
import Edit from '@mui/icons-material/Edit'
import Storefront from '@mui/icons-material/Storefront'
import {useTranslation} from 'react-i18next'
import {useRouter} from '@tanstack/react-router'
import {
    addOrganizer,
    getPlatformOrganizers,
    getUsers,
    updatePlatformOrganizer,
} from '@api/sdk.gen.ts'
import type {EmailLanguage, OrganizerOverviewDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {runRequest} from '@utils/request.ts'
import {EmptyState, ErrorState, LoadingState, PageHeader} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateAdministrationConfigGlobal} from '@authorization/privileges.ts'
import {
    createFormReady,
    createOrganizerRequest,
    CreateOrganizerForm,
    isValidShortName,
    leadState,
    LeadMode,
    organizerErrorKey,
    suggestShortName,
} from './platformOrganizersLogic.ts'

const emptyForm: CreateOrganizerForm = {
    name: '',
    shortName: '',
    leadMode: 'later',
    invite: {email: '', firstname: '', lastname: ''},
}

/**
 * „Plattform › Ausrichter“ (ADR-0127): jeder Ausrichter mit seinem Zustand – Kurzadresse mit Weg zur
 * Einstiegsseite, Zahl der Veranstaltungen, wer ihn leitet – statt einer nackten Tabelle. Anlegen (mit erster
 * Leitung) und Name/Kurzadresse ändern; gelöscht wird kein Ausrichter.
 */
const PlatformOrganizersPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const canWrite = user.checkPrivilege(updateAdministrationConfigGlobal)
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<OrganizerOverviewDto | null>(null)

    const {data, error, pending, reload} = useFetch(signal => getPlatformOrganizers({signal}))

    const changed = async () => {
        reload()
        if (user.loggedIn) await user.refreshSession()
    }

    return (
        <Box>
            <PageHeader
                title={t('platform.organizers.title')}
                scope={'platform'}
                scopeDetail={t('scope.detail.organizers')}
                actions={
                    canWrite ? (
                        <Button
                            variant={'contained'}
                            startIcon={<Add />}
                            onClick={() => setCreating(true)}
                            sx={{cursor: 'pointer'}}>
                            {t('platform.organizers.create')}
                        </Button>
                    ) : undefined
                }
            />
            {error ? (
                <ErrorState message={t('platform.organizers.error.load')} onRetry={reload} />
            ) : pending && !data ? (
                <LoadingState />
            ) : (data ?? []).length === 0 ? (
                <EmptyState title={t('platform.organizers.empty')} />
            ) : (
                <Stack spacing={2}>
                    {(data ?? []).map(organizer => (
                        <OrganizerCard
                            key={organizer.id}
                            organizer={organizer}
                            canWrite={canWrite}
                            onEdit={() => setEditing(organizer)}
                        />
                    ))}
                </Stack>
            )}
            {creating && (
                <CreateOrganizerDialog
                    organizers={data ?? []}
                    onClose={() => setCreating(false)}
                    onCreated={async () => {
                        setCreating(false)
                        await changed()
                    }}
                />
            )}
            {editing && (
                <EditOrganizerDialog
                    organizer={editing}
                    onClose={() => setEditing(null)}
                    onSaved={async () => {
                        setEditing(null)
                        await changed()
                    }}
                />
            )}
        </Box>
    )
}

const OrganizerCard = ({
    organizer,
    canWrite,
    onEdit,
}: {
    organizer: OrganizerOverviewDto
    canWrite: boolean
    onEdit: () => void
}) => {
    const {t} = useTranslation()
    const user = useUser()
    const router = useRouter()
    const state = leadState(organizer)
    const selectable =
        user.loggedIn &&
        user.organizers.length > 1 &&
        user.organizers.some(o => o.id === organizer.id)
    const selected = user.loggedIn && user.organizerId === organizer.id
    const landing = router.buildLocation({to: '/o/$slug', params: {slug: organizer.shortName}}).href

    return (
        <Card variant={'outlined'}>
            <CardContent>
                <Stack
                    direction={{xs: 'column', sm: 'row'}}
                    spacing={2}
                    justifyContent={'space-between'}
                    alignItems={{sm: 'flex-start'}}>
                    <Stack direction={'row'} spacing={2} sx={{minWidth: 0}}>
                        <Storefront color={'primary'} sx={{mt: 0.5}} />
                        <Stack spacing={0.5} sx={{minWidth: 0}}>
                            <Stack direction={'row'} spacing={1} alignItems={'center'}>
                                <Typography variant={'h6'} component={'h2'} noWrap>
                                    {organizer.name}
                                </Typography>
                                {selected && (
                                    <Chip
                                        size={'small'}
                                        label={t('platform.organizers.selected')}
                                    />
                                )}
                            </Stack>
                            <Link
                                href={landing}
                                target={'_blank'}
                                rel={'noopener'}
                                variant={'body2'}>
                                /o/{organizer.shortName}
                            </Link>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {t('platform.organizers.events', {
                                    count: organizer.eventCount,
                                    published: organizer.publishedEventCount,
                                })}
                            </Typography>
                            <Typography
                                variant={'body2'}
                                sx={{
                                    // `warning.main` ist als Fließtext auf Weiß kaum lesbar.
                                    color: theme =>
                                        state === 'none'
                                            ? statusTextColor(theme, 'warning')
                                            : theme.palette.text.secondary,
                                }}>
                                {state === 'lead'
                                    ? t('platform.organizers.lead.some', {
                                          names: organizer.leads
                                              .map(l => `${l.firstname} ${l.lastname}`)
                                              .join(', '),
                                      })
                                    : state === 'invited'
                                      ? t('platform.organizers.lead.invited', {
                                            count: organizer.pendingLeadInvitations,
                                        })
                                      : t('platform.organizers.lead.none')}
                            </Typography>
                        </Stack>
                    </Stack>
                    <Stack direction={'row'} spacing={1} sx={{flexShrink: 0}}>
                        {selectable && !selected && user.loggedIn && (
                            <Button
                                size={'small'}
                                onClick={() => user.selectOrganizer(organizer.id)}
                                sx={{cursor: 'pointer'}}>
                                {t('platform.organizers.select')}
                            </Button>
                        )}
                        {canWrite && (
                            <Button
                                size={'small'}
                                startIcon={<Edit />}
                                onClick={onEdit}
                                sx={{cursor: 'pointer'}}>
                                {t('common.edit')}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </CardContent>
        </Card>
    )
}

type Person = {id: string; label: string}

const CreateOrganizerDialog = ({
    organizers,
    onClose,
    onCreated,
}: {
    organizers: OrganizerOverviewDto[]
    onClose: () => void
    onCreated: () => Promise<void>
}) => {
    const {t, i18n} = useTranslation()
    const feedback = useFeedback()
    const router = useRouter()
    const [form, setForm] = useState<CreateOrganizerForm>(emptyForm)
    const [shortNameTouched, setShortNameTouched] = useState(false)
    const [account, setAccount] = useState<Person | null>(null)
    const [search, setSearch] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const candidates = useFetch(
        signal => getUsers({signal, query: {limit: 20, search: search.trim() || undefined}}),
        {preCondition: () => form.leadMode === 'account', deps: [search, form.leadMode]},
    )
    const options: Person[] = (candidates.data?.data ?? []).map(u => ({
        id: u.id,
        label: `${u.firstname} ${u.lastname} (${u.email})`,
    }))
    const language: EmailLanguage = i18n.language.startsWith('en')
        ? 'EN'
        : i18n.language.startsWith('da')
          ? 'DA'
          : 'DE'
    const callbackUrl =
        location.origin +
        (router.basepath && router.basepath !== '/'
            ? `/${router.basepath.replace(/^\/+|\/+$/g, '')}`
            : '') +
        '/invitation/'

    const shortNameInvalid = form.shortName !== '' && !isValidShortName(form.shortName)

    const submit = async () => {
        const {error} = await runRequest(setSubmitting, () =>
            addOrganizer({body: createOrganizerRequest(form, language, callbackUrl)}),
        )
        if (error) {
            const code = 'errorCode' in error ? error.errorCode : undefined
            const status = 'status' in error ? error.status.value : undefined
            feedback.error(t(organizerErrorKey(status, code)))
        } else {
            feedback.success(t('platform.organizers.created'))
            await onCreated()
        }
    }

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth={'sm'}>
            <DialogTitle>{t('platform.organizers.create')}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{pt: 1}}>
                    <TextField
                        label={t('organizer.settings.name.label')}
                        value={form.name}
                        required
                        onChange={e => {
                            const name = e.target.value
                            setForm(f => ({
                                ...f,
                                name,
                                shortName: shortNameTouched ? f.shortName : suggestShortName(name),
                            }))
                        }}
                    />
                    <TextField
                        label={t('organizer.settings.shortName.label')}
                        value={form.shortName}
                        required
                        error={shortNameInvalid}
                        helperText={
                            shortNameInvalid
                                ? t('organizer.settings.shortName.invalid')
                                : t('platform.organizers.shortNameEffect', {
                                      shortName: form.shortName || '…',
                                  })
                        }
                        onChange={e => {
                            setShortNameTouched(true)
                            setForm(f => ({...f, shortName: e.target.value}))
                        }}
                    />
                    <TextField
                        select
                        label={t('platform.organizers.copy.label')}
                        value={form.copyFrom ?? ''}
                        helperText={
                            form.copyFrom
                                ? t('platform.organizers.copy.effect')
                                : t('platform.organizers.copy.emptyEffect')
                        }
                        onChange={e =>
                            setForm(f => ({...f, copyFrom: e.target.value || undefined}))
                        }>
                        <MenuItem value={''}>{t('platform.organizers.copy.empty')}</MenuItem>
                        {organizers.map(o => (
                            <MenuItem key={o.id} value={o.id}>
                                {t('platform.organizers.copy.from', {name: o.name})}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Typography variant={'subtitle2'}>
                        {t('platform.organizers.lead.title')}
                    </Typography>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('platform.organizers.lead.effect')}
                    </Typography>
                    <ToggleButtonGroup
                        size={'small'}
                        exclusive
                        value={form.leadMode}
                        onChange={(_, mode: LeadMode | null) =>
                            mode && setForm(f => ({...f, leadMode: mode}))
                        }>
                        <ToggleButton value={'later'}>
                            {t('platform.organizers.lead.later')}
                        </ToggleButton>
                        <ToggleButton value={'account'}>{t('team.mode.account')}</ToggleButton>
                        <ToggleButton value={'invite'}>{t('team.mode.invite')}</ToggleButton>
                    </ToggleButtonGroup>
                    {form.leadMode === 'account' && (
                        <Autocomplete
                            options={options}
                            value={account}
                            loading={candidates.pending}
                            filterOptions={x => x}
                            getOptionLabel={o => o.label}
                            isOptionEqualToValue={(a, b) => a.id === b.id}
                            onChange={(_, v) => {
                                setAccount(v)
                                setForm(f => ({...f, leadUserId: v?.id}))
                            }}
                            onInputChange={(_, v, reason) => reason === 'input' && setSearch(v)}
                            noOptionsText={t('team.noAccounts')}
                            renderInput={params => (
                                <TextField {...params} label={t('team.account')} />
                            )}
                        />
                    )}
                    {form.leadMode === 'invite' && (
                        <>
                            <TextField
                                type={'email'}
                                label={t('user.email.email')}
                                value={form.invite.email}
                                onChange={e =>
                                    setForm(f => ({
                                        ...f,
                                        invite: {...f.invite, email: e.target.value},
                                    }))
                                }
                            />
                            <Stack direction={{xs: 'column', sm: 'row'}} spacing={2}>
                                <TextField
                                    fullWidth
                                    label={t('user.firstname')}
                                    value={form.invite.firstname}
                                    onChange={e =>
                                        setForm(f => ({
                                            ...f,
                                            invite: {...f.invite, firstname: e.target.value},
                                        }))
                                    }
                                />
                                <TextField
                                    fullWidth
                                    label={t('user.lastname')}
                                    value={form.invite.lastname}
                                    onChange={e =>
                                        setForm(f => ({
                                            ...f,
                                            invite: {...f.invite, lastname: e.target.value},
                                        }))
                                    }
                                />
                            </Stack>
                        </>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} sx={{cursor: 'pointer'}}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant={'contained'}
                    disabled={!createFormReady(form) || submitting}
                    onClick={submit}
                    sx={{cursor: 'pointer'}}>
                    {t('platform.organizers.createSubmit')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

const EditOrganizerDialog = ({
    organizer,
    onClose,
    onSaved,
}: {
    organizer: OrganizerOverviewDto
    onClose: () => void
    onSaved: () => Promise<void>
}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [name, setName] = useState(organizer.name)
    const [shortName, setShortName] = useState(organizer.shortName)
    const [submitting, setSubmitting] = useState(false)
    const shortNameInvalid = !isValidShortName(shortName)

    const submit = async () => {
        const {error} = await runRequest(setSubmitting, () =>
            updatePlatformOrganizer({
                path: {organizerId: organizer.id},
                body: {name: name.trim(), shortName: shortName.trim()},
            }),
        )
        if (error) {
            const code = 'errorCode' in error ? error.errorCode : undefined
            const status = 'status' in error ? error.status.value : undefined
            feedback.error(t(organizerErrorKey(status, code)))
        } else {
            feedback.success(t('organizer.settings.saved'))
            await onSaved()
        }
    }

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth={'sm'}>
            <DialogTitle>{organizer.name}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{pt: 1}}>
                    <TextField
                        label={t('organizer.settings.name.label')}
                        value={name}
                        required
                        onChange={e => setName(e.target.value)}
                    />
                    <TextField
                        label={t('organizer.settings.shortName.label')}
                        value={shortName}
                        required
                        error={shortNameInvalid}
                        helperText={
                            shortNameInvalid
                                ? t('organizer.settings.shortName.invalid')
                                : t('platform.organizers.shortNameChange')
                        }
                        onChange={e => setShortName(e.target.value)}
                    />
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} sx={{cursor: 'pointer'}}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant={'contained'}
                    disabled={name.trim() === '' || shortNameInvalid || submitting}
                    onClick={submit}
                    sx={{cursor: 'pointer'}}>
                    {t('common.save')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

export default PlatformOrganizersPage
