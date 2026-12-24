import {useEffect, useRef, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Divider,
    IconButton,
    Paper,
    Stack,
    Switch,
    Tooltip,
    Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import {useTranslation} from 'react-i18next'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {
    deleteMaterialDemand,
    deleteMaterialOffer,
    getMaterialOffers,
    setMaterialRequestsClosed,
} from '@api/sdk.gen.ts'
import {EventMaterialProviderDto, MaterialOfferDto} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {EmptyState, ErrorState, LoadingState, SettingRow, SettingStatus} from '@components/ui'
import {useSettingText} from '@components/event/settings/useSettingText.ts'
import MaterialOfferDialog from '@components/material/MaterialOfferDialog.tsx'
import MaterialDemandDialog from '@components/material/MaterialDemandDialog.tsx'
import MaterialOfferDecisionDialog from '@components/material/MaterialOfferDecisionDialog.tsx'
import {useMaterialDeleteError} from './useMaterialDeleteError.ts'
import {materialErrorKey} from './materialErrors.ts'
import MaterialInvitationAnswer from './MaterialInvitationAnswer.tsx'
import RepresentedItems from './RepresentedItems.tsx'
import {
    invitationAllows,
    invitationSentence,
    offerActions,
    offerSentence,
    offerState,
    sortOffers,
} from './materialPartiesLogic.ts'
import {useFormatDate, useSentence} from './useSentence.ts'

type Props = {
    eventId: string
    provider: EventMaterialProviderDto
    /** Schreibt das Konto für diesen Anbieter (Angebote, Zusage, Vergabe)? */
    actsForProvider: boolean
    /** Richtet das Konto die Veranstaltung ein (Bedarf melden, Vergabe schließen)? */
    managesEvent: boolean
    /** Ist es der einzige Anbieter der Ansicht? Nur dann trägt er die eine gefüllte Hauptaktion. */
    onlyOne: boolean
    /** Den Namen des Anbieters als Zwischenzeile zeigen (Sicht des Ausrichters). */
    showName: boolean
    /** Lädt die Anbieter der Veranstaltung neu (Zustand der Vergabe). */
    reload: () => void
}

/**
 * „Bedarf und Angebote“ eines Anbieters an der Veranstaltung (ADR-0142): die Vergabe (offen oder
 * geschlossen) und eine Liste mit Zustand je Zeile. Der Ausrichter meldet Bedarf und ändert ihn,
 * solange er nicht zugesagt ist; der Anbieter sagt zu oder lehnt ab und pflegt, was Vereine
 * anfragen können. Welche Handgriffe eine Zeile zeigt, sagt `offerActions`. Solange die Einladung
 * nicht angenommen ist, steht sie oben: Der Anbieter beantwortet sie hier, und seine Handgriffe
 * gibt es erst danach (`invitationAllows`).
 */
const MaterialSettingsPanel = ({
    eventId,
    provider,
    actsForProvider,
    managesEvent: arrangesEvent,
    onlyOne,
    showName,
    reload,
}: Props) => {
    const {t} = useTranslation()
    const text = useSettingText()
    const feedback = useFeedback()
    const sentence = useSentence()
    const formatDate = useFormatDate()
    const {confirmAction} = useConfirmation()
    const providerId = provider.materialProvider
    const allows = invitationAllows(provider.status)
    // Wer den Anbieter vertritt, legt sein Angebot selbst an: Bedarf hätte niemanden, der zusagt.
    const managesEvent = arrangesEvent && !provider.managedByOrganizer
    const worksAsProvider = actsForProvider && allows.providerWork
    const reportsDemand = managesEvent && allows.demand

    const [submitting, setSubmitting] = useState(false)
    const [status, setStatus] = useState<SettingStatus>('idle')
    const [checked, setChecked] = useState(provider.requestsClosed)
    useEffect(() => {
        setChecked(provider.requestsClosed)
    }, [provider.requestsClosed])

    const handleToggle = async (value: boolean) => {
        if (submitting) return
        setChecked(value)
        setStatus('saving')
        const {error} = await runRequest(setSubmitting, () =>
            setMaterialRequestsClosed({
                path: {eventId, providerId},
                body: {requestsClosed: value},
            }),
        )
        if (error) {
            setChecked(!value)
            setStatus('error')
            feedback.error(
                isRequestNetworkError(error)
                    ? t('common.error.network')
                    : t('entity.edit.error', {entity: text('offers.requestsClosed').label}),
            )
        } else {
            setStatus('saved')
            reload()
        }
    }

    const administration = useEntityAdministration<MaterialOfferDto>(t('material.offer.offer'))
    const demand = useEntityAdministration<MaterialOfferDto>(t('material.parties.demand.entity'))
    const accept = useEntityAdministration<MaterialOfferDto>(t('material.parties.decision.entity'))
    const decline = useEntityAdministration<MaterialOfferDto>(t('material.parties.decision.entity'))
    const {
        data: offers,
        pending,
        error,
        reload: reloadOffers,
    } = useFetch(signal => getMaterialOffers({signal, path: {eventId, providerId}}), {
        deps: [
            eventId,
            providerId,
            administration.table.lastRequested,
            demand.table.lastRequested,
            accept.table.lastRequested,
            decline.table.lastRequested,
        ],
    })
    // Zähler der Anbieterzeile (wartende Bedarfe) nachziehen, sobald eine Zeile ihren Zustand wechselt.
    const mounted = useRef(false)
    useEffect(() => {
        if (mounted.current) reload()
        mounted.current = true
    }, [demand.table.lastRequested, accept.table.lastRequested, decline.table.lastRequested])
    const onDeleteError = useMaterialDeleteError(t('material.offer.offer'))
    const [busy, setBusy] = useState(false)

    const handleDelete = (offer: MaterialOfferDto) =>
        confirmAction(
            async () => {
                const {error} = await runRequest(setBusy, () =>
                    deleteMaterialOffer({path: {eventId, providerId, offerId: offer.id}}),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    onDeleteError(error)
                } else {
                    feedback.success(
                        t('entity.delete.success', {entity: t('material.offer.offer')}),
                    )
                    reloadOffers()
                }
            },
            {
                title: t('material.parties.offer.deleteTitle', {type: offer.materialTypeName}),
                content: t('material.parties.offer.deleteConfirm'),
                okText: t('common.delete'),
                destructive: true,
            },
        )

    const handleWithdraw = (offer: MaterialOfferDto, accepted = false) =>
        confirmAction(
            async () => {
                const {error} = await runRequest(setBusy, () =>
                    deleteMaterialDemand({path: {eventId, providerId, offerId: offer.id}}),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    const key = materialErrorKey(error)
                    feedback.error(
                        key
                            ? t(key)
                            : t('entity.delete.error', {
                                  entity: t('material.parties.demand.entity'),
                              }),
                    )
                    reloadOffers()
                } else {
                    feedback.success(t('material.parties.demand.withdrawn'))
                    reloadOffers()
                    reload()
                }
            },
            {
                title: accepted
                    ? t('material.parties.demand.withdrawAcceptedTitle', {
                          type: offer.materialTypeName,
                      })
                    : t('material.parties.demand.deleteTitle', {type: offer.materialTypeName}),
                content: accepted
                    ? t('material.parties.demand.withdrawAcceptedConfirm')
                    : t('material.parties.demand.deleteConfirm'),
                okText: t('material.parties.demand.withdraw'),
                destructive: true,
            },
        )

    const actor = {actsForProvider, managesEvent, invitation: provider.status}
    const sorted = sortOffers(offers ?? [])
    // Je Ansicht eine gefüllte Hauptaktion: Wartet Bedarf auf eine Antwort, ist es die oberste Zusage;
    // sonst „Angebot anlegen“ des Anbieters bzw. „Bedarf melden“ des Ausrichters.
    const firstWaiting = worksAsProvider
        ? sorted.find(o => offerActions(o, actor).includes('accept'))?.id
        : undefined
    const offerIsMain = onlyOne && firstWaiting === undefined
    const demandIsMain = onlyOne && reportsDemand && !worksAsProvider
    const answers = actsForProvider && provider.status === 'INVITED'

    return (
        <Stack spacing={2}>
            {showName && (
                <Typography variant={'subtitle2'} color={'text.secondary'}>
                    {provider.name}
                </Typography>
            )}
            {answers ? (
                <MaterialInvitationAnswer
                    eventId={eventId}
                    providerId={providerId}
                    message={provider.message}
                    onAnswered={() => {
                        reload()
                        reloadOffers()
                    }}
                />
            ) : (
                provider.status !== 'ACCEPTED' && (
                    <Alert
                        severity={provider.status === 'DECLINED' ? 'warning' : 'info'}
                        data-material-invitation-state={provider.status}>
                        <Typography fontWeight={600} sx={{overflowWrap: 'anywhere'}}>
                            {sentence.one(invitationSentence(provider, formatDate))}
                        </Typography>
                        <Typography variant={'body2'}>
                            {provider.status === 'DECLINED'
                                ? managesEvent
                                    ? t('material.parties.invitation.declinedOrganizer')
                                    : null
                                : managesEvent
                                  ? t('material.parties.invitation.waitingOrganizer')
                                  : t('material.parties.invitation.waitingReader')}
                        </Typography>
                    </Alert>
                )
            )}
            {provider.managedByOrganizer && (
                <Alert severity={'info'} data-material-managed={providerId}>
                    <Typography fontWeight={600}>
                        {t('material.parties.claim.managedTitle')}
                    </Typography>
                    <Typography variant={'body2'}>
                        {arrangesEvent
                            ? t('material.parties.claim.managedOrganizer')
                            : t('material.parties.claim.managedReader')}
                    </Typography>
                </Alert>
            )}
            {provider.status === 'ACCEPTED' && (
                <SettingRow
                    {...text('offers.requestsClosed')}
                    inherited={
                        checked ? t('material.settings.closedNow') : t('material.settings.openNow')
                    }
                    status={status}
                    value={checked ? t('settings.value.on') : t('settings.value.off')}
                    control={
                        actsForProvider || arrangesEvent ? (
                            <Switch
                                checked={checked}
                                disabled={submitting}
                                onChange={(_, value) => void handleToggle(value)}
                                inputProps={{'aria-label': text('offers.requestsClosed').label}}
                            />
                        ) : undefined
                    }
                />
            )}
            {(worksAsProvider || reportsDemand) && (
                <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                    {worksAsProvider && (
                        <Button
                            variant={offerIsMain ? 'contained' : 'outlined'}
                            startIcon={<AddIcon />}
                            onClick={() => administration.table.openDialog()}
                            sx={{cursor: 'pointer'}}>
                            {t('material.parties.offer.add')}
                        </Button>
                    )}
                    {reportsDemand && (
                        <Button
                            variant={demandIsMain ? 'contained' : 'outlined'}
                            startIcon={<AddIcon />}
                            onClick={() => demand.table.openDialog()}
                            sx={{cursor: 'pointer'}}>
                            {t('material.parties.demand.add')}
                        </Button>
                    )}
                </Stack>
            )}
            {error && !offers ? (
                <ErrorState
                    dense
                    message={t('common.load.error.multiple.short', {
                        entity: t('material.offer.offers'),
                    })}
                    onRetry={reloadOffers}
                />
            ) : pending && !offers ? (
                <LoadingState variant={'inline'} />
            ) : sorted.length === 0 ? (
                <EmptyState
                    dense
                    title={t('material.parties.offer.none')}
                    description={
                        worksAsProvider
                            ? provider.managedByOrganizer
                                ? t('material.parties.offer.noneRepresented')
                                : t('material.parties.offer.noneProvider')
                            : reportsDemand
                              ? t('material.parties.offer.noneOrganizer')
                              : t('material.parties.offer.noneReader')
                    }
                />
            ) : (
                <Paper variant={'outlined'}>
                    <Stack divider={<Divider flexItem />}>
                        {sorted.map(offer => {
                            const actions = offerActions(offer, actor)
                            const state = offerState(offer)
                            const type = offer.materialTypeName
                            return (
                                <Stack
                                    key={offer.id}
                                    direction={'row'}
                                    alignItems={'center'}
                                    flexWrap={'wrap'}
                                    gap={1}
                                    sx={{px: {xs: 1.5, sm: 2}, py: 1.25}}>
                                    <Box sx={{flex: 1, minWidth: 200}}>
                                        <Typography
                                            fontWeight={600}
                                            sx={{overflowWrap: 'anywhere'}}>
                                            {type}
                                        </Typography>
                                        <Typography
                                            variant={'body2'}
                                            color={
                                                state === 'waiting'
                                                    ? 'text.primary'
                                                    : 'text.secondary'
                                            }
                                            sx={{overflowWrap: 'anywhere'}}>
                                            {sentence.join(offerSentence(offer))}
                                        </Typography>
                                        {offer.organizerNote && (
                                            <Typography
                                                variant={'body2'}
                                                color={'text.secondary'}
                                                sx={{overflowWrap: 'anywhere'}}>
                                                {t('material.parties.offer.organizerNote', {
                                                    note: offer.organizerNote,
                                                })}
                                            </Typography>
                                        )}
                                        {offer.providerNote && state !== 'declined' && (
                                            <Typography
                                                variant={'body2'}
                                                color={'text.secondary'}
                                                sx={{overflowWrap: 'anywhere'}}>
                                                {t('material.parties.offer.providerNote', {
                                                    note: offer.providerNote,
                                                })}
                                            </Typography>
                                        )}
                                    </Box>
                                    {actions.includes('accept') && (
                                        <Button
                                            variant={
                                                onlyOne && offer.id === firstWaiting
                                                    ? 'contained'
                                                    : 'outlined'
                                            }
                                            size={'small'}
                                            aria-label={t('material.parties.decision.acceptNamed', {
                                                type,
                                            })}
                                            onClick={() => accept.table.openDialog(offer)}
                                            sx={{cursor: 'pointer'}}>
                                            {t('material.parties.decision.accept')}
                                        </Button>
                                    )}
                                    {actions.includes('decline') && (
                                        <Button
                                            size={'small'}
                                            aria-label={t(
                                                'material.parties.decision.declineNamed',
                                                {type},
                                            )}
                                            onClick={() => decline.table.openDialog(offer)}
                                            sx={{cursor: 'pointer'}}>
                                            {t('material.parties.decision.decline')}
                                        </Button>
                                    )}
                                    {actions.includes('askAgain') && (
                                        <Button
                                            variant={'outlined'}
                                            size={'small'}
                                            onClick={() => demand.table.openDialog(offer)}
                                            sx={{cursor: 'pointer'}}>
                                            {t('material.parties.demand.askAgain')}
                                        </Button>
                                    )}
                                    {(actions.includes('editOffer') ||
                                        actions.includes('editDemand')) && (
                                        <Tooltip title={t('common.edit')}>
                                            <IconButton
                                                aria-label={
                                                    actions.includes('editOffer')
                                                        ? t('material.parties.offer.editNamed', {
                                                              type,
                                                          })
                                                        : t('material.parties.demand.editNamed', {
                                                              type,
                                                          })
                                                }
                                                onClick={() =>
                                                    actions.includes('editOffer')
                                                        ? administration.table.openDialog(offer)
                                                        : demand.table.openDialog(offer)
                                                }
                                                sx={{cursor: 'pointer'}}>
                                                <EditIcon />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                    {(actions.includes('deleteOffer') ||
                                        actions.includes('deleteDemand') ||
                                        actions.includes('withdrawAccepted')) && (
                                        <Tooltip
                                            title={
                                                actions.includes('deleteOffer')
                                                    ? t('common.delete')
                                                    : t('material.parties.demand.withdraw')
                                            }>
                                            <span>
                                                <IconButton
                                                    aria-label={
                                                        actions.includes('deleteOffer')
                                                            ? t(
                                                                  'material.parties.offer.deleteNamed',
                                                                  {type},
                                                              )
                                                            : actions.includes('withdrawAccepted')
                                                              ? t(
                                                                    'material.parties.demand.withdrawAcceptedNamed',
                                                                    {type},
                                                                )
                                                              : t(
                                                                    'material.parties.demand.deleteNamed',
                                                                    {type},
                                                                )
                                                    }
                                                    disabled={busy}
                                                    onClick={() =>
                                                        actions.includes('deleteOffer')
                                                            ? handleDelete(offer)
                                                            : handleWithdraw(
                                                                  offer,
                                                                  actions.includes(
                                                                      'withdrawAccepted',
                                                                  ),
                                                              )
                                                    }
                                                    sx={{cursor: 'pointer'}}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    )}
                                </Stack>
                            )
                        })}
                    </Stack>
                </Paper>
            )}
            {worksAsProvider && provider.managedByOrganizer && (
                <RepresentedItems eventId={eventId} providerId={providerId} />
            )}
            {actsForProvider && (
                <>
                    <MaterialOfferDialog
                        eventId={eventId}
                        providerId={providerId}
                        {...administration.dialog}
                    />
                    <MaterialOfferDecisionDialog
                        eventId={eventId}
                        providerId={providerId}
                        accept
                        {...accept.dialog}
                    />
                    <MaterialOfferDecisionDialog
                        eventId={eventId}
                        providerId={providerId}
                        accept={false}
                        {...decline.dialog}
                    />
                </>
            )}
            {managesEvent && (
                <MaterialDemandDialog
                    eventId={eventId}
                    providerId={providerId}
                    providerName={provider.name}
                    takenTypeIds={(offers ?? []).map(o => o.materialType)}
                    {...demand.dialog}
                />
            )}
        </Stack>
    )
}

export default MaterialSettingsPanel
