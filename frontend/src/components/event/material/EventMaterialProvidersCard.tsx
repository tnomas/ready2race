import {materialErrorKey} from '@components/material/materialErrors.ts'
import {useMemo, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Chip,
    Divider,
    FormControl,
    IconButton,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import MaterialInvitationAnswer from '@components/material/MaterialInvitationAnswer.tsx'
import {
    actsForProvider,
    claimIsOpen,
    claimSentence,
    invitationActions,
    invitationSentence,
} from '@components/material/materialPartiesLogic.ts'
import {useMaterialParty} from '@components/material/useEventMaterialProviders.ts'
import {useFormatDate, useSentence} from '@components/material/useSentence.ts'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {EventMaterialProviderDto} from '@api/types.gen.ts'
import NewMaterialProviderDialog from './NewMaterialProviderDialog.tsx'
import MaterialProviderClaimDialog from './MaterialProviderClaimDialog.tsx'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {updateEventGlobal} from '@authorization/privileges.ts'
import {
    getEvent,
    getEventMaterialProviderCandidates,
    getEventMaterialProviders,
    inviteMaterialProvider,
    uninviteMaterialProvider,
    withdrawMaterialProviderClaim,
} from '@api/sdk.gen.ts'
import {EmptyState, ErrorState, LoadingState, SectionHeader} from '@components/ui'

type Props = {
    eventId: string
}

/**
 * „Anbieter“ der Veranstaltung (ADR-0142), für beide Seiten: je Anbieter der Zustand der Einladung
 * in Worten („eingeladen am …, noch keine Antwort“, „dabei“, „abgelehnt: …“) und die Handgriffe der
 * Partei (`invitationActions`). Der Ausrichter lädt ein (mit einer Nachricht), aus und nach einer
 * Ablehnung erneut ein; der Anbieter sieht nur seine Zeile und beantwortet die Einladung. Laden
 * braucht READ EVENT GLOBAL oder den eigenen Anbieter, ein-/ausladen UPDATE EVENT GLOBAL; die
 * Auswahl zum Einladen kommt aus den Kandidaten der Veranstaltung (ADR-0119) und verlangt kein
 * Recht auf die Anbieter-Verwaltung der Plattform.
 */
const EventMaterialProvidersCard = ({eventId}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const mayManage = user.checkPrivilege(updateEventGlobal)
    const mayInvite = mayManage
    const party = useMaterialParty()
    const sentence = useSentence()
    const formatDate = useFormatDate()

    const [selectedProviderId, setSelectedProviderId] = useState('')
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
    const testEvent = event?.test === true
    const creation = useEntityAdministration(t('material.provider.provider'))
    const [claimFor, setClaimFor] = useState<EventMaterialProviderDto | null>(null)

    const {
        data: invited,
        pending: invitedPending,
        error: invitedError,
        reload,
    } = useFetch(signal => getEventMaterialProviders({signal, path: {eventId}}), {
        deps: [eventId, creation.table.lastRequested],
    })
    const now = useMemo(() => new Date(), [invited])

    const {data: allProviders, pending: allProvidersPending} = useFetch(
        signal => getEventMaterialProviderCandidates({signal, path: {eventId}}),
        {
            preCondition: () => mayInvite,
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('material.provider.providers'),
                        }),
                    )
                }
            },
            deps: [mayInvite, eventId, invited],
        },
    )

    const availableProviders = (allProviders ?? []).filter(p => !p.invited)

    const invite = async (providerId: string, text: string) => {
        if (!providerId || busy) {
            return
        }
        const {error} = await runRequest(setBusy, () =>
            inviteMaterialProvider({
                path: {eventId, providerId},
                body: {message: text.trim() === '' ? undefined : text.trim()},
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('event.material.inviteError'))
        } else {
            feedback.success(t('event.material.inviteSuccess'))
            setSelectedProviderId('')
            setMessage('')
            reload()
        }
    }

    const handleUninvite = (providerId: string, name: string) => {
        confirmAction(
            async () => {
                const {error} = await runRequest(setBusy, () =>
                    uninviteMaterialProvider({path: {eventId, providerId}}),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (materialErrorKey(error) === 'material.error.providerInUse') {
                    // 409: Es gibt schon Anfragen - Ausladen würde sie verwaisen lassen.
                    feedback.error(t('event.material.uninviteInUse', {name}))
                } else if (error) {
                    feedback.error(t('event.material.uninviteError', {name}))
                } else {
                    feedback.success(t('event.material.uninviteSuccess', {name}))
                    reload()
                }
            },
            {
                title: t('event.material.uninviteTitle', {name}),
                content: t('event.material.uninviteConfirm'),
                okText: t('event.material.uninvite'),
                destructive: true,
            },
        )
    }

    const handleWithdrawClaim = (provider: EventMaterialProviderDto) =>
        confirmAction(
            async () => {
                const {error} = await runRequest(setBusy, () =>
                    withdrawMaterialProviderClaim({
                        path: {eventId, providerId: provider.materialProvider},
                    }),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    const key = materialErrorKey(error)
                    feedback.error(t(key ?? 'common.error.unexpected'))
                    reload()
                } else {
                    feedback.success(t('material.parties.claim.withdrawn'))
                    reload()
                }
            },
            {
                title: t('material.parties.claim.withdrawTitle'),
                content: t('material.parties.claim.withdrawConfirm', {
                    email: provider.claimEmail ?? '',
                }),
                okText: t('material.parties.claim.withdraw'),
                destructive: true,
            },
        )

    return (
        <Paper variant={'outlined'} sx={{p: {xs: 1.5, sm: 2}}}>
            <SectionHeader
                title={t('event.material.providers')}
                description={
                    mayManage
                        ? t('event.material.description')
                        : t('event.material.descriptionProvider')
                }
            />
            {invitedError && !invited ? (
                <ErrorState
                    dense
                    message={t('common.load.error.multiple.short', {
                        entity: t('event.material.providers'),
                    })}
                    onRetry={reload}
                />
            ) : invitedPending && !invited ? (
                <LoadingState variant={'inline'} />
            ) : (invited?.length ?? 0) > 0 ? (
                <Stack divider={<Divider flexItem />}>
                    {invited?.map(provider => {
                        const actor = {
                            actsForProvider: actsForProvider(party, provider.materialProvider),
                            managesEvent: mayManage,
                        }
                        const actions = invitationActions(provider, actor)
                        const claim = mayManage ? claimSentence(provider, now, formatDate) : null
                        return (
                            <Stack
                                key={provider.materialProvider}
                                data-material-provider-row={provider.materialProvider}
                                spacing={1}
                                sx={{py: 1}}>
                                <Stack direction={'row'} alignItems={'center'} gap={1}>
                                    <Box sx={{flex: 1, minWidth: 0}}>
                                        <Stack
                                            direction={'row'}
                                            gap={1}
                                            alignItems={'center'}
                                            flexWrap={'wrap'}>
                                            <Typography fontWeight={600}>
                                                {provider.name}
                                            </Typography>
                                            {provider.status === 'ACCEPTED' &&
                                                provider.requestsClosed && (
                                                    <Chip
                                                        size={'small'}
                                                        label={t('event.material.closed')}
                                                    />
                                                )}
                                        </Stack>
                                        <Typography
                                            variant={'body2'}
                                            color={
                                                provider.status === 'ACCEPTED'
                                                    ? 'text.secondary'
                                                    : 'text.primary'
                                            }
                                            sx={{overflowWrap: 'anywhere'}}>
                                            {sentence.one(invitationSentence(provider, formatDate))}
                                        </Typography>
                                        {claim && (
                                            <Typography
                                                variant={'body2'}
                                                color={'text.secondary'}
                                                sx={{overflowWrap: 'anywhere'}}>
                                                {sentence.one(claim)}
                                            </Typography>
                                        )}
                                        {provider.message && provider.status !== 'ACCEPTED' && (
                                            <Typography
                                                variant={'body2'}
                                                color={'text.secondary'}
                                                sx={{overflowWrap: 'anywhere'}}>
                                                {mayManage
                                                    ? t('material.parties.invitation.messageOwn', {
                                                          message: provider.message,
                                                      })
                                                    : t('material.parties.invitation.message', {
                                                          message: provider.message,
                                                      })}
                                            </Typography>
                                        )}
                                        {provider.responseNote &&
                                            provider.status === 'ACCEPTED' && (
                                                <Typography
                                                    variant={'body2'}
                                                    color={'text.secondary'}
                                                    sx={{overflowWrap: 'anywhere'}}>
                                                    {t('material.parties.offer.providerNote', {
                                                        note: provider.responseNote,
                                                    })}
                                                </Typography>
                                            )}
                                        {provider.status === 'ACCEPTED' && (
                                            <Typography variant={'body2'} color={'text.secondary'}>
                                                {t('event.material.counts', {
                                                    requests: provider.openRequests,
                                                    damages: provider.openDamages,
                                                })}
                                            </Typography>
                                        )}
                                    </Box>
                                    {actions.includes('inviteAgain') && (
                                        <Button
                                            variant={'outlined'}
                                            size={'small'}
                                            disabled={busy}
                                            aria-label={t(
                                                'material.parties.invitation.inviteAgainNamed',
                                                {name: provider.name},
                                            )}
                                            onClick={() =>
                                                void invite(provider.materialProvider, '')
                                            }
                                            sx={{cursor: 'pointer', flexShrink: 0}}>
                                            {t('material.parties.invitation.inviteAgain')}
                                        </Button>
                                    )}
                                    {actions.includes('uninvite') && (
                                        <Tooltip title={t('event.material.uninvite')}>
                                            <span>
                                                <IconButton
                                                    aria-label={t('event.material.uninviteNamed', {
                                                        name: provider.name,
                                                    })}
                                                    disabled={busy}
                                                    onClick={() =>
                                                        handleUninvite(
                                                            provider.materialProvider,
                                                            provider.name,
                                                        )
                                                    }
                                                    sx={{cursor: 'pointer'}}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    )}
                                </Stack>
                                {claim && !testEvent && (
                                    <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                                        <Button
                                            variant={'outlined'}
                                            size={'small'}
                                            disabled={busy}
                                            onClick={() => setClaimFor(provider)}
                                            sx={{cursor: 'pointer'}}>
                                            {claimIsOpen(provider, now)
                                                ? t('material.parties.claim.resend')
                                                : t('material.parties.claim.send')}
                                        </Button>
                                        {claimIsOpen(provider, now) && (
                                            <Button
                                                size={'small'}
                                                disabled={busy}
                                                onClick={() => handleWithdrawClaim(provider)}
                                                sx={{cursor: 'pointer'}}>
                                                {t('material.parties.claim.withdraw')}
                                            </Button>
                                        )}
                                    </Stack>
                                )}
                                {claim && testEvent && (
                                    <Alert severity={'info'}>
                                        {t('material.parties.claim.testEvent')}
                                    </Alert>
                                )}
                                {actions.includes('accept') && (
                                    <MaterialInvitationAnswer
                                        eventId={eventId}
                                        providerId={provider.materialProvider}
                                        message={provider.message}
                                        onAnswered={reload}
                                    />
                                )}
                            </Stack>
                        )
                    })}
                </Stack>
            ) : (
                <EmptyState dense title={t('event.material.none')} />
            )}
            {mayInvite && availableProviders.length > 0 && (
                <Stack spacing={1.5} sx={{mt: 2, maxWidth: 560}}>
                    <FormControl size={'small'}>
                        <InputLabel id={'event-material-provider-invite-label'}>
                            {t('material.provider.provider')}
                        </InputLabel>
                        <Select
                            labelId={'event-material-provider-invite-label'}
                            label={t('material.provider.provider')}
                            value={selectedProviderId}
                            disabled={allProvidersPending}
                            onChange={e => setSelectedProviderId(e.target.value)}>
                            {availableProviders.map(provider => (
                                <MenuItem key={provider.id} value={provider.id}>
                                    {provider.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                    <TextField
                        size={'small'}
                        label={t('material.parties.invitation.inviteMessage')}
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        multiline
                        minRows={2}
                        slotProps={{htmlInput: {maxLength: 1000}}}
                    />
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('material.parties.invitation.inviteHint')}
                    </Typography>
                    <Box>
                        <Button
                            variant={'contained'}
                            disabled={!selectedProviderId || busy}
                            onClick={() => void invite(selectedProviderId, message)}
                            sx={{cursor: 'pointer'}}>
                            {t('event.material.invite')}
                        </Button>
                    </Box>
                </Stack>
            )}
            {mayInvite && allProviders !== null && (
                <Stack spacing={1} sx={{mt: 3, maxWidth: 560}} alignItems={'flex-start'}>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {availableProviders.length > 0
                            ? t('material.parties.create.hint')
                            : t('material.parties.create.hintNone')}
                    </Typography>
                    <Button
                        variant={availableProviders.length > 0 ? 'outlined' : 'contained'}
                        startIcon={<AddIcon />}
                        onClick={() => creation.table.openDialog()}
                        sx={{cursor: 'pointer'}}>
                        {t('material.parties.create.open')}
                    </Button>
                </Stack>
            )}
            {mayInvite && (
                <>
                    <NewMaterialProviderDialog
                        eventId={eventId}
                        testEvent={testEvent}
                        {...creation.dialog}
                    />
                    <MaterialProviderClaimDialog
                        eventId={eventId}
                        provider={claimFor}
                        onClose={() => setClaimFor(null)}
                        onSent={reload}
                    />
                </>
            )}
        </Paper>
    )
}

export default EventMaterialProvidersCard
