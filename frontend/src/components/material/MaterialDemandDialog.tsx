import {useCallback} from 'react'
import {Stack, Typography} from '@mui/material'
import {useForm} from 'react-hook-form-mui'
import {useTranslation} from 'react-i18next'
import {AutocompleteOption, BaseEntityDialogProps} from '@utils/types.ts'
import {MaterialOfferDemandRequest, MaterialOfferDto} from '@api/types.gen.ts'
import {addMaterialDemand, getMaterialTypes, updateMaterialDemand} from '@api/sdk.gen.ts'
import EntityDialog from '@components/EntityDialog.tsx'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import FormInputAutocomplete from '@components/form/input/FormInputAutocomplete.tsx'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {materialErrorKey} from './materialErrors.ts'
import MaterialTypeQuickAdd from './MaterialTypeQuickAdd.tsx'

type DemandForm = {
    materialType: AutocompleteOption
    count?: number
    note: string
}

type Props = BaseEntityDialogProps<MaterialOfferDto> & {
    eventId: string
    providerId: string
    providerName: string
    /** Materialarten, für die es bei diesem Anbieter schon eine Zeile gibt (je Art nur eine). */
    takenTypeIds: readonly string[]
}

/**
 * Der Ausrichter meldet einem Anbieter Bedarf (ADR-0142): Materialart, gewünschte Anzahl, ein Satz
 * dazu. Mit einer bestehenden Zeile ändert der Dialog den wartenden Bedarf bzw. stellt einen
 * abgelehnten neu; die Materialart steht dann fest.
 */
const MaterialDemandDialog = ({
    eventId,
    providerId,
    providerName,
    takenTypeIds,
    ...props
}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const entity = props.entity
    const askAgain = entity?.status === 'DECLINED'

    const {
        data: types,
        pending,
        reload: reloadTypes,
    } = useFetch(signal => getMaterialTypes({signal, query: {limit: 200, event: eventId}}), {
        preCondition: () => props.dialogIsOpen,
        deps: [props.dialogIsOpen, eventId],
    })
    const typeOptions: AutocompleteOption[] =
        types?.data
            .filter(dto => dto.id === entity?.materialType || !takenTypeIds.includes(dto.id))
            .map(dto => ({id: dto.id, label: dto.name})) ?? []

    const toRequest = (form: DemandForm): MaterialOfferDemandRequest => ({
        materialType: form.materialType?.id ?? '',
        count: Number(form.count),
        note: takeIfNotEmpty(form.note),
    })

    const showKnownError = (error: unknown): boolean => {
        const key = materialErrorKey(error)
        if (key) feedback.error(t(key))
        return key !== null
    }

    const formContext = useForm<DemandForm>()
    const onOpen = useCallback(() => {
        formContext.reset(
            entity
                ? {
                      materialType: {id: entity.materialType, label: entity.materialTypeName},
                      count: entity.requestedCount ?? entity.plannedCount,
                      note: entity.organizerNote ?? '',
                  }
                : {materialType: null, count: 1, note: ''},
        )
    }, [entity])

    return (
        <EntityDialog
            {...props}
            formContext={formContext}
            onOpen={onOpen}
            title={
                entity
                    ? askAgain
                        ? t('material.parties.demand.askAgainTitle', {
                              type: entity.materialTypeName,
                          })
                        : t('material.parties.demand.editTitle', {type: entity.materialTypeName})
                    : t('material.parties.demand.addTitle', {provider: providerName})
            }
            saveLabel={
                entity && !askAgain
                    ? undefined
                    : askAgain
                      ? t('material.parties.demand.askAgain')
                      : t('material.parties.demand.send')
            }
            addAction={form =>
                addMaterialDemand({path: {eventId, providerId}, body: toRequest(form)})
            }
            editAction={(form, offer) =>
                updateMaterialDemand({
                    path: {eventId, providerId, offerId: offer.id},
                    body: toRequest(form),
                })
            }
            onAddError={showKnownError}
            onEditError={showKnownError}>
            <Stack spacing={4}>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('material.parties.demand.hint')}
                </Typography>
                <FormInputAutocomplete
                    name={'materialType'}
                    options={typeOptions}
                    label={t('material.offer.type')}
                    autocompleteProps={{
                        getOptionKey: option => option.id,
                        disabled: entity !== undefined,
                    }}
                    loading={pending}
                    required
                />
                {entity === undefined && (
                    <MaterialTypeQuickAdd
                        types={types?.data ?? []}
                        eventId={eventId}
                        onCreated={reloadTypes}
                        onPicked={type => formContext.setValue('materialType', type)}
                    />
                )}
                <FormInputNumber
                    name="count"
                    label={t('material.parties.demand.count')}
                    min={1}
                    integer
                    required
                />
                <FormInputText name="note" label={t('material.parties.demand.note')} />
            </Stack>
        </EntityDialog>
    )
}

export default MaterialDemandDialog
