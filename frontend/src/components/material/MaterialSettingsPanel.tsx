import {useEffect, useState} from 'react'
import {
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
import {deleteMaterialOffer, getMaterialOffers, setMaterialRequestsClosed} from '@api/sdk.gen.ts'
import {EventMaterialProviderDto, MaterialOfferDto} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {EmptyState, ErrorState, LoadingState, SettingRow, SettingStatus} from '@components/ui'
import {useSettingText} from '@components/event/settings/useSettingText.ts'
import MaterialOfferDialog from '@components/material/MaterialOfferDialog.tsx'
import {useMaterialDeleteError} from './useMaterialDeleteError.ts'
import {offerSentence} from './materialPartiesLogic.ts'
import {useSentence} from './useSentence.ts'

type Props = {
    eventId: string
    provider: EventMaterialProviderDto
    /** Schreibt das Konto für diesen Anbieter (Angebote, Vergabe)? Sonst reine Lesesicht. */
    actsForProvider: boolean
    /** Den Namen des Anbieters als Zwischenzeile zeigen (Sicht des Ausrichters). */
    showName: boolean
    /** Lädt die Anbieter der Veranstaltung neu (Zustand der Vergabe). */
    reload: () => void
}

/**
 * „Bedarf und Angebote“ eines Anbieters an der Veranstaltung (ADR-0142): die Vergabe (offen oder
 * geschlossen) und seine Angebote als Zeilen mit Zustand in Worten. Der Anbieter legt an, ändert
 * und löscht; der Ausrichter liest. Der Schalter schaltet sofort und springt bei Fehler zurück.
 */
const MaterialSettingsPanel = ({eventId, provider, actsForProvider, showName, reload}: Props) => {
    const {t} = useTranslation()
    const text = useSettingText()
    const feedback = useFeedback()
    const sentence = useSentence()
    const {confirmAction} = useConfirmation()
    const providerId = provider.materialProvider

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
    const {
        data: offers,
        pending,
        error,
        reload: reloadOffers,
    } = useFetch(signal => getMaterialOffers({signal, path: {eventId, providerId}}), {
        deps: [eventId, providerId, administration.table.lastRequested],
    })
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

    const sorted = [...(offers ?? [])].sort((a, b) =>
        a.materialTypeName.localeCompare(b.materialTypeName),
    )

    return (
        <Stack spacing={2}>
            {showName && (
                <Typography variant={'subtitle2'} color={'text.secondary'}>
                    {provider.name}
                </Typography>
            )}
            <SettingRow
                {...text('offers.requestsClosed')}
                inherited={
                    checked ? t('material.settings.closedNow') : t('material.settings.openNow')
                }
                status={status}
                value={checked ? t('settings.value.on') : t('settings.value.off')}
                control={
                    actsForProvider ? (
                        <Switch
                            checked={checked}
                            disabled={submitting}
                            onChange={(_, value) => void handleToggle(value)}
                            inputProps={{'aria-label': text('offers.requestsClosed').label}}
                        />
                    ) : undefined
                }
            />
            {actsForProvider && (
                <Box>
                    <Button
                        variant={'contained'}
                        startIcon={<AddIcon />}
                        onClick={() => administration.table.openDialog()}
                        sx={{cursor: 'pointer'}}>
                        {t('material.parties.offer.add')}
                    </Button>
                </Box>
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
                        actsForProvider
                            ? t('material.parties.offer.noneProvider')
                            : t('material.parties.offer.noneOrganizer')
                    }
                />
            ) : (
                <Paper variant={'outlined'}>
                    <Stack divider={<Divider flexItem />}>
                        {sorted.map(offer => (
                            <Stack
                                key={offer.id}
                                direction={'row'}
                                alignItems={'center'}
                                gap={1}
                                sx={{px: {xs: 1.5, sm: 2}, py: 1.25}}>
                                <Box sx={{flex: 1, minWidth: 0}}>
                                    <Typography fontWeight={600} sx={{overflowWrap: 'anywhere'}}>
                                        {offer.materialTypeName}
                                    </Typography>
                                    <Typography
                                        variant={'body2'}
                                        color={'text.secondary'}
                                        sx={{overflowWrap: 'anywhere'}}>
                                        {sentence.one(offerSentence(offer))}
                                    </Typography>
                                </Box>
                                {actsForProvider && (
                                    <>
                                        <Tooltip title={t('common.edit')}>
                                            <IconButton
                                                aria-label={t('material.parties.offer.editNamed', {
                                                    type: offer.materialTypeName,
                                                })}
                                                onClick={() =>
                                                    administration.table.openDialog(offer)
                                                }
                                                sx={{cursor: 'pointer'}}>
                                                <EditIcon />
                                            </IconButton>
                                        </Tooltip>
                                        <Tooltip title={t('common.delete')}>
                                            <span>
                                                <IconButton
                                                    aria-label={t(
                                                        'material.parties.offer.deleteNamed',
                                                        {type: offer.materialTypeName},
                                                    )}
                                                    disabled={busy}
                                                    onClick={() => handleDelete(offer)}
                                                    sx={{cursor: 'pointer'}}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </span>
                                        </Tooltip>
                                    </>
                                )}
                            </Stack>
                        ))}
                    </Stack>
                </Paper>
            )}
            {actsForProvider && (
                <MaterialOfferDialog
                    eventId={eventId}
                    providerId={providerId}
                    {...administration.dialog}
                />
            )}
        </Stack>
    )
}

export default MaterialSettingsPanel
