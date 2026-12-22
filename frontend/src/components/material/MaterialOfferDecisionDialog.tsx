import {useCallback} from 'react'
import {Stack, Typography} from '@mui/material'
import {useForm} from 'react-hook-form-mui'
import {useTranslation} from 'react-i18next'
import {BaseEntityDialogProps} from '@utils/types.ts'
import {MaterialOfferDto} from '@api/types.gen.ts'
import {decideMaterialOffer} from '@api/sdk.gen.ts'
import EntityDialog from '@components/EntityDialog.tsx'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import {useFeedback} from '@utils/hooks.ts'
import {materialErrorKey} from './materialErrors.ts'
import {AMOUNT_PATTERN, parseAmount} from './materialBillingLogic.ts'

type DecisionForm = {
    plannedCount?: number
    priceText: string
    pricePerDay: string
    changeoverMinutes?: number
    note: string
}

type Props = BaseEntityDialogProps<MaterialOfferDto> & {
    eventId: string
    providerId: string
    /** Zusage (mit Anzahl, Preis, Wechselzeit) oder Ablehnung (nur Notiz). */
    accept: boolean
}

/**
 * Der Anbieter beantwortet einen Bedarf des Ausrichters (ADR-0142). Die Zusage ist mit dem Wunsch
 * vorbelegt und nimmt die Zahlen des Anbieters; die Ablehnung nimmt nur einen Satz dazu.
 */
const MaterialOfferDecisionDialog = ({eventId, providerId, accept, ...props}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const entity = props.entity
    const wished = entity?.requestedCount ?? entity?.plannedCount ?? 0

    const formContext = useForm<DecisionForm>()
    const onOpen = useCallback(() => {
        formContext.reset({
            plannedCount: entity?.requestedCount ?? entity?.plannedCount,
            priceText: entity?.priceText ?? '',
            pricePerDay: '',
            changeoverMinutes: entity?.changeoverMinutes ?? 30,
            note: '',
        })
    }, [entity])

    const showKnownError = (error: unknown): boolean => {
        const key = materialErrorKey(error)
        feedback.error(key ? t(key) : t('material.parties.decision.error'))
        return true
    }

    return (
        <EntityDialog
            {...props}
            entityName={t('material.parties.decision.entity')}
            formContext={formContext}
            onOpen={onOpen}
            confirmDiscard={false}
            title={
                accept
                    ? t('material.parties.decision.acceptTitle', {
                          type: entity?.materialTypeName ?? '',
                      })
                    : t('material.parties.decision.declineTitle', {
                          type: entity?.materialTypeName ?? '',
                      })
            }
            saveLabel={
                accept
                    ? t('material.parties.decision.accept')
                    : t('material.parties.decision.decline')
            }
            editAction={(form, offer) =>
                decideMaterialOffer({
                    path: {eventId, providerId, offerId: offer.id},
                    body: accept
                        ? {
                              accept: true,
                              plannedCount: Number(form.plannedCount),
                              priceText: takeIfNotEmpty(form.priceText),
                              pricePerDay: parseAmount(form.pricePerDay),
                              changeoverMinutes: Number(form.changeoverMinutes),
                              note: takeIfNotEmpty(form.note),
                          }
                        : {accept: false, note: takeIfNotEmpty(form.note)},
                })
            }
            onEditError={showKnownError}>
            <Stack spacing={4}>
                <Stack spacing={0.5}>
                    <Typography>
                        {t('material.parties.decision.wished', {count: wished})}
                    </Typography>
                    {entity?.organizerNote && (
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('material.parties.offer.organizerNote', {
                                note: entity.organizerNote,
                            })}
                        </Typography>
                    )}
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {accept
                            ? t('material.parties.decision.acceptHint')
                            : t('material.parties.decision.declineHint')}
                    </Typography>
                </Stack>
                {accept && (
                    <>
                        <FormInputNumber
                            name="plannedCount"
                            label={t('material.parties.decision.count')}
                            min={0}
                            integer
                            required
                        />
                        <FormInputText name="priceText" label={t('material.offer.priceText')} />
                        <FormInputText
                                    name="pricePerDay"
                                    label={t('material.offer.pricePerDay')}
                                    helperText={t('material.offer.pricePerDayHint')}
                                    rules={{
                                        pattern: {
                                            value: AMOUNT_PATTERN,
                                            message: t('material.offer.pricePerDayInvalid'),
                                        },
                                    }}
                        />
                        <FormInputNumber
                            name="changeoverMinutes"
                            label={t('material.offer.changeoverMinutes')}
                            min={0}
                            integer
                            required
                        />
                    </>
                )}
                <FormInputText name="note" label={t('material.parties.decision.note')} />
            </Stack>
        </EntityDialog>
    )
}

export default MaterialOfferDecisionDialog
