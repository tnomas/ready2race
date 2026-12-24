import {useEffect, useState} from 'react'
import {
    Alert,
    Autocomplete,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {
    getMaterialProviderMergePreview,
    getMaterialProviders,
    mergeMaterialProvider,
} from '@api/sdk.gen.ts'
import {MaterialProviderDto} from '@api/types.gen.ts'
import BaseDialog from '@components/BaseDialog.tsx'
import {ErrorState, LoadingState} from '@components/ui'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {materialErrorKey} from './materialErrors.ts'
import {canMerge} from './providerClaimLogic.ts'

type Props = {
    /** Der Anbieter, der aufgeht; `null`: geschlossen. */
    source: MaterialProviderDto | null
    onClose: () => void
    onMerged: () => void
}

/**
 * Zwei Anbieter zusammenführen (Betreiber, ADR-0142): Der Dialog ist zugleich die Rückfrage. Er nennt,
 * was wandert, und was es verhindert, bevor der Knopf frei wird.
 */
const MaterialProviderMergeDialog = ({source, onClose, onMerged}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [target, setTarget] = useState<MaterialProviderDto | null>(null)
    const [submitting, setSubmitting] = useState(false)
    useEffect(() => setTarget(null), [source])

    const {data: providers, pending: providersPending} = useFetch(
        signal => getMaterialProviders({signal, query: {limit: 200}}),
        {preCondition: () => source !== null, deps: [source]},
    )
    const options = (providers?.data ?? []).filter(p => p.id !== source?.id)

    const {
        data: preview,
        error,
        reload,
    } = useFetch(
        signal =>
            getMaterialProviderMergePreview({
                signal,
                path: {providerId: source?.id ?? ''},
                query: {into: target?.id ?? ''},
            }),
        {preCondition: () => source !== null && target !== null, deps: [source, target]},
    )
    // Beim Wechsel des Ziels steht kurz noch die alte Vorschau: Sie gibt den Knopf nicht frei.
    const shown = target && preview && preview.targetName === target.name ? preview : null

    const merge = async () => {
        if (!source || !target) return
        const {error} = await runRequest(setSubmitting, () =>
            mergeMaterialProvider({path: {providerId: source.id}, body: {into: target.id}}),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t(materialErrorKey(error) ?? 'common.error.unexpected'))
            reload()
        } else {
            feedback.success(t('material.merge.done', {source: source.name, target: target.name}))
            onMerged()
            onClose()
        }
    }

    return (
        <BaseDialog open={source !== null} onClose={onClose} maxWidth={'sm'}>
            <DialogTitle>{t('material.merge.title', {source: source?.name ?? ''})}</DialogTitle>
            <DialogContent dividers>
                <Stack spacing={3}>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('material.merge.hint', {source: source?.name ?? ''})}
                    </Typography>
                    <Autocomplete
                        options={options}
                        loading={providersPending}
                        value={target}
                        onChange={(_, value) => setTarget(value)}
                        getOptionLabel={option => option.name}
                        getOptionKey={option => option.id}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        renderInput={params => (
                            <TextField {...params} label={t('material.merge.target')} />
                        )}
                    />
                    {target === null ? null : error ? (
                        <ErrorState
                            dense
                            message={t('material.merge.previewError')}
                            onRetry={reload}
                        />
                    ) : !shown ? (
                        <LoadingState variant={'inline'} />
                    ) : (
                        <>
                            <Stack spacing={0.5} data-material-merge-preview={target.id}>
                                <Typography fontWeight={600}>
                                    {t('material.merge.moves', {target: shown.targetName})}
                                </Typography>
                                <Typography variant={'body2'}>
                                    {[
                                        t('material.merge.items', {count: shown.items}),
                                        t('material.merge.accounts', {count: shown.accounts}),
                                        t('material.merge.events', {count: shown.events}),
                                        t('material.merge.offers', {count: shown.offers}),
                                        t('material.merge.requests', {count: shown.requests}),
                                        t('material.merge.types', {count: shown.materialTypes}),
                                    ].join(' · ')}
                                </Typography>
                                <Typography variant={'body2'}>
                                    {t('material.merge.contact', {source: shown.sourceName})}
                                </Typography>
                                {shown.openClaim && (
                                    <Typography variant={'body2'}>
                                        {t('material.merge.openClaim')}
                                    </Typography>
                                )}
                                {shown.confirmsTarget && (
                                    <Typography variant={'body2'}>
                                        {t('material.merge.confirmsTarget', {
                                            target: shown.targetName,
                                        })}
                                    </Typography>
                                )}
                            </Stack>
                            {shown.sharedEvents.length > 0 && (
                                <Alert severity={'error'}>
                                    {t('material.merge.sharedEvents', {
                                        events: shown.sharedEvents.join(', '),
                                    })}
                                </Alert>
                            )}
                            {shown.clashingItems.length > 0 && (
                                <Alert severity={'error'}>
                                    {t('material.merge.clashingItems', {
                                        items: shown.clashingItems.join(', '),
                                    })}
                                </Alert>
                            )}
                            {canMerge(shown) && (
                                <Alert severity={'warning'}>
                                    {t('material.merge.irreversible', {source: shown.sourceName})}
                                </Alert>
                            )}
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
                    color={'error'}
                    disabled={submitting || !shown || !canMerge(shown)}
                    onClick={() => void merge()}
                    sx={{cursor: 'pointer'}}>
                    {t('material.merge.action')}
                </Button>
            </DialogActions>
        </BaseDialog>
    )
}

export default MaterialProviderMergeDialog
