import {useState} from 'react'
import {Button, Divider, IconButton, Paper, Stack, Tooltip, Typography} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import {useTranslation} from 'react-i18next'
import {deleteMaterialItem, getMaterialOverview} from '@api/sdk.gen.ts'
import {MaterialItemDto, MaterialOverviewItemDto} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {ErrorState} from '@components/ui'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import MaterialItemDialog from './MaterialItemDialog.tsx'
import {useMaterialDeleteError} from './useMaterialDeleteError.ts'

type Props = {
    eventId: string
    providerId: string
}

/**
 * Die Stücke eines Anbieters, den der Ausrichter vertritt (ADR-0142): Ohne Stück ließe sich nichts
 * zuteilen, und eine Flotte pflegt noch niemand. Anlegen und löschen; alles Weitere (Notiz,
 * Ausmustern, Schäden) macht der Anbieter in seiner Flotte, sobald er sie übernommen hat.
 */
const RepresentedItems = ({eventId, providerId}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [busy, setBusy] = useState(false)
    const administration = useEntityAdministration<MaterialItemDto>(t('material.item.item'))
    const onDeleteError = useMaterialDeleteError(t('material.item.item'))
    const {data, error, reload} = useFetch(
        signal => getMaterialOverview({signal, path: {eventId, providerId}}),
        {deps: [eventId, providerId, administration.table.lastRequested]},
    )

    const nameOf = (item: MaterialOverviewItemDto) =>
        item.number != null
            ? t('material.parties.items.named', {number: item.number, label: item.label})
            : item.label

    const handleDelete = (item: MaterialOverviewItemDto) =>
        confirmAction(
            async () => {
                const {error} = await runRequest(setBusy, () =>
                    deleteMaterialItem({
                        path: {providerId, itemId: item.id},
                        query: {event: eventId},
                    }),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    onDeleteError(error)
                } else {
                    feedback.success(t('entity.delete.success', {entity: t('material.item.item')}))
                    reload()
                }
            },
            {
                title: t('material.parties.items.deleteTitle', {item: nameOf(item)}),
                content: t('material.parties.items.deleteConfirm'),
                okText: t('common.delete'),
                destructive: true,
            },
        )

    return (
        <Stack spacing={1} alignItems={'flex-start'}>
            <Typography variant={'subtitle2'} color={'text.secondary'}>
                {t('material.parties.items.title')}
            </Typography>
            <Typography variant={'body2'} color={'text.secondary'}>
                {t('material.parties.items.hint')}
            </Typography>
            {error && !data ? (
                <ErrorState
                    dense
                    message={t('common.load.error.multiple.short', {
                        entity: t('material.parties.items.title'),
                    })}
                    onRetry={reload}
                />
            ) : (
                (data?.items.length ?? 0) > 0 && (
                    <Paper variant={'outlined'} sx={{alignSelf: 'stretch'}}>
                        <Stack divider={<Divider flexItem />}>
                            {data?.items.map(item => (
                                <Stack
                                    key={item.id}
                                    direction={'row'}
                                    alignItems={'center'}
                                    gap={1}
                                    sx={{px: {xs: 1.5, sm: 2}, py: 0.5}}>
                                    <Typography sx={{flex: 1, overflowWrap: 'anywhere'}}>
                                        {nameOf(item)}
                                        <Typography
                                            component={'span'}
                                            variant={'body2'}
                                            color={'text.secondary'}>
                                            {` · ${item.materialTypeName}`}
                                        </Typography>
                                    </Typography>
                                    <Tooltip title={t('common.delete')}>
                                        <span>
                                            <IconButton
                                                aria-label={t(
                                                    'material.parties.items.deleteNamed',
                                                    {
                                                        item: nameOf(item),
                                                    },
                                                )}
                                                disabled={busy}
                                                onClick={() => handleDelete(item)}
                                                sx={{cursor: 'pointer'}}>
                                                <DeleteIcon />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                </Stack>
                            ))}
                        </Stack>
                    </Paper>
                )
            )}
            <Button
                variant={'outlined'}
                startIcon={<AddIcon />}
                onClick={() => administration.table.openDialog()}
                sx={{cursor: 'pointer'}}>
                {t('material.parties.items.add')}
            </Button>
            <MaterialItemDialog
                providerId={providerId}
                eventId={eventId}
                {...administration.dialog}
            />
        </Stack>
    )
}

export default RepresentedItems
