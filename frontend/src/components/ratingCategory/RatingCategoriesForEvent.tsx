import {useState} from 'react'
import {
    Box,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    List,
    ListItem,
    ListItemText,
    MenuItem,
    Stack,
    Typography,
} from '@mui/material'
import {
    Add as AddIcon,
    ArrowDownward as ArrowDownwardIcon,
    ArrowUpward as ArrowUpwardIcon,
    Delete as DeleteIcon,
} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks'
import {
    assignRatingCategoriesToEvent,
    getRatingCategories,
    getRatingCategoriesForEvent,
    removeRatingCategoryFromEvent,
    updateRatingCategoryOrderForEvent,
} from '@api/sdk.gen'
import {RatingCategoryToEventDto} from '@api/types.gen'
import Throbber from '@components/Throbber'
import {EmptyState, OrganizerCatalogNotice} from '@components/ui'
import {eventRoute} from '@routes'
import BaseDialog from '@components/BaseDialog'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {SubmitButton} from '@components/form/SubmitButton'
import FormInputNumber from '@components/form/input/FormInputNumber'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext'
import {FormInputText} from '@components/form/input/FormInputText'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateCompetitionGlobal} from '@authorization/privileges.ts'

type RatingCategoryForm = {
    ratingCategoryId: string
    yearFrom?: number | null
    yearTo?: number | null
}

/** `embedded`: als Inhalt einer Einstellung (ADR-0116), ohne eigene Überschrift. */
const RatingCategoriesForEvent = ({embedded = false}: {embedded?: boolean}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    // Zuweisen, Reihenfolge und Entfernen verlangen das Recht der Planung (Review A4, N2); wer
    // die Planung nur liest, sieht die Liste ohne tote Knöpfe.
    const canEdit = useUser().checkPrivilege(updateCompetitionGlobal)

    const {eventId} = eventRoute.useParams()

    const [submitting, setSubmitting] = useState(false)

    const [dialogOpen, setDialogOpen] = useState(false)
    const [reloadKey, setReloadKey] = useState(0)
    const reload = () => setReloadKey(prev => prev + 1)

    const formContext = useForm<RatingCategoryForm>({
        defaultValues: {
            ratingCategoryId: '',
            yearFrom: null,
            yearTo: null,
        },
    })

    const {data: assignedCategories, pending: loadingAssigned} = useFetch(
        signal => getRatingCategoriesForEvent({signal, path: {eventId}}),
        {
            deps: [eventId, reloadKey],
        },
    )

    const {data: allCategories, pending: loadingAll} = useFetch(signal =>
        getRatingCategories({signal}),
    )

    const handleAdd = async (formData: RatingCategoryForm) => {
        if (!formData.ratingCategoryId) {
            return
        }
        const {error} = await runRequest(setSubmitting, () =>
            assignRatingCategoriesToEvent({
                path: {eventId},
                body: {
                    ratingCategories: [
                        {
                            ratingCategory: formData.ratingCategoryId,
                            yearFrom: formData.yearFrom ?? undefined,
                            yearTo: formData.yearTo ?? undefined,
                        },
                    ],
                },
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('event.ratingCategory.add.error'))
        } else {
            feedback.success(t('event.ratingCategory.add.success'))
            setDialogOpen(false)
            formContext.reset()
            reload()
        }
    }

    const handleRemove = async (category: RatingCategoryToEventDto) => {
        confirmAction(
            async () => {
                const {error} = await runRequest(setSubmitting, () =>
                    removeRatingCategoryFromEvent({
                        path: {eventId, ratingCategoryId: category.ratingCategory.id},
                    }),
                )

                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    feedback.error(t('event.ratingCategory.delete.error'))
                } else {
                    feedback.success(t('event.ratingCategory.delete.success'))
                    reload()
                }
            },
            {
                title: t('event.ratingCategory.delete.confirm.title'),
            },
        )
    }

    /**
     * Verschiebt eine Kategorie um eine Stelle. Geschickt wird immer die vollstaendige
     * Reihenfolge - so kann eine zweite offene Konfigurationsseite keine halbvertauschte
     * Reihenfolge hinterlassen.
     */
    const handleMove = async (index: number, direction: -1 | 1) => {
        if (!assignedCategories) return

        const order = assignedCategories.map(it => it.ratingCategory.id)
        const target = index + direction
        if (target < 0 || target >= order.length) return
        ;[order[index], order[target]] = [order[target], order[index]]

        const {error} = await runRequest(setSubmitting, () =>
            updateRatingCategoryOrderForEvent({
                path: {eventId},
                body: {ratingCategories: order},
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('common.error.unexpected'))
        } else {
            reload()
        }
    }

    const availableCategories =
        allCategories?.data.filter(
            cat => !assignedCategories?.some(assigned => assigned.ratingCategory.id === cat.id),
        ) ?? []

    if (loadingAssigned || loadingAll) {
        return <Throbber />
    }

    const isEmpty = !assignedCategories || assignedCategories.length === 0

    const assignButton = (
        <Button
            variant={'outlined'}
            startIcon={<AddIcon />}
            onClick={() => setDialogOpen(true)}
            disabled={availableCategories.length === 0}
            sx={{cursor: 'pointer'}}>
            {/* „zuweisen", nicht „anlegen": die Kategorien selbst entstehen in der
                Konfiguration, hier wird eine bestehende an die Veranstaltung gehängt. */}
            {t('event.ratingCategory.add.title')}
        </Button>
    )

    return (
        <>
            <Box>
                {!embedded && (
                    <Typography variant={'h2'}>{t('event.ratingCategory.title')}</Typography>
                )}
                {/* Solange nichts zugewiesen ist, steht der Knopf im Leerzustand darunter. */}
                {canEdit && !isEmpty && (
                    <Box
                        display={'flex'}
                        justifyContent={embedded ? 'flex-start' : 'flex-end'}
                        mb={1}
                        pt={embedded ? 0 : 1}>
                        {assignButton}
                    </Box>
                )}
                {canEdit && allCategories?.data.length === 0 && (
                    <OrganizerCatalogNotice catalog={'ratingCategory'} empty />
                )}
                {canEdit && assignedCategories && assignedCategories.length > 1 && (
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('event.ratingCategory.order.hint')}
                    </Typography>
                )}
                {isEmpty ? (
                    <EmptyState
                        dense
                        title={t('event.ratingCategory.noEntries')}
                        action={
                            canEdit && availableCategories.length > 0 ? assignButton : undefined
                        }
                    />
                ) : (
                    <List sx={{maxWidth: 500}}>
                        {assignedCategories?.map((category, index) => (
                            <ListItem
                                key={category.ratingCategory.id}
                                secondaryAction={
                                    canEdit && (
                                        <Stack direction={'row'}>
                                            <IconButton
                                                edge="end"
                                                title={t('event.ratingCategory.order.moveUp')}
                                                aria-label={t('event.ratingCategory.order.moveUp')}
                                                disabled={submitting || index === 0}
                                                onClick={() => handleMove(index, -1)}>
                                                <ArrowUpwardIcon />
                                            </IconButton>
                                            <IconButton
                                                edge="end"
                                                title={t('event.ratingCategory.order.moveDown')}
                                                aria-label={t(
                                                    'event.ratingCategory.order.moveDown',
                                                )}
                                                disabled={
                                                    submitting ||
                                                    index === assignedCategories.length - 1
                                                }
                                                onClick={() => handleMove(index, 1)}>
                                                <ArrowDownwardIcon />
                                            </IconButton>
                                            <IconButton
                                                edge="end"
                                                onClick={() => handleRemove(category)}
                                                aria-label={t('common.remove')}
                                                className="cursor-pointer">
                                                <DeleteIcon />
                                            </IconButton>
                                        </Stack>
                                    )
                                }>
                                <ListItemText
                                    primary={category.ratingCategory.name}
                                    secondary={
                                        category.yearFrom || category.yearTo
                                            ? `${t('event.ratingCategory.yearFrom')}: ${category.yearFrom ?? '–'} | ${t('event.ratingCategory.yearTo')}: ${category.yearTo ?? '–'}`
                                            : undefined
                                    }
                                />
                            </ListItem>
                        ))}
                    </List>
                )}
            </Box>

            <BaseDialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm">
                <DialogTitle>{t('event.ratingCategory.add.title')}</DialogTitle>
                <FormContainer formContext={formContext} onSuccess={handleAdd}>
                    <DialogContent>
                        <Stack spacing={3}>
                            <FormInputText
                                name="ratingCategoryId"
                                label={t('configuration.ratingCategory.ratingCategory')}
                                select
                                required>
                                {availableCategories.map(cat => (
                                    <MenuItem key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </MenuItem>
                                ))}
                            </FormInputText>
                            <Typography variant={'h6'}>
                                {t('event.ratingCategory.ageRestriction')}
                            </Typography>
                            <FormInputNumber
                                name="yearFrom"
                                label={`${t('event.ratingCategory.yearFrom')} (${t('event.ratingCategory.year')})`}
                            />
                            <FormInputNumber
                                name="yearTo"
                                label={`${t('event.ratingCategory.yearTo')} (${t('event.ratingCategory.year')})`}
                            />
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setDialogOpen(false)} className="cursor-pointer">
                            {t('common.cancel')}
                        </Button>
                        <SubmitButton submitting={submitting}>{t('common.add')}</SubmitButton>
                    </DialogActions>
                </FormContainer>
            </BaseDialog>
        </>
    )
}

export default RatingCategoriesForEvent
