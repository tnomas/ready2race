import {AutocompleteOption} from '@utils/types.ts'
import {ErrorOption, FieldValues, useFieldArray, UseFormReturn} from 'react-hook-form-mui'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {Box, Button, Card, Divider, IconButton, Stack, Tooltip, Typography} from '@mui/material'
import {OrganizerCatalogNotice} from '@components/ui'
import {useAppActive} from '../../../pages/event/useAppActive.ts'
import DeleteIcon from '@mui/icons-material/Delete'
import {CompetitionForm} from './common.ts'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import {
    getNamedParticipants,
    getCompetitionCategories,
    getFees,
    getCompetitionSetupTemplateOverview,
    getPaceReferences,
    getMaterialTypes,
} from '@api/sdk.gen.ts'
import FormInputAutocomplete from '@components/form/input/FormInputAutocomplete.tsx'
import FormInputLabel from '@components/form/input/FormInputLabel.tsx'
import {FormInputCurrency} from '@components/form/input/FormInputCurrency.tsx'
import {useState} from 'react'
import FormInputSwitch from '@components/form/input/FormInputSwitch.tsx'
import {groupBy} from '@utils/helpers.ts'
import {FormInputCheckbox} from '@components/form/input/FormInputCheckbox.tsx'
import FormInputDateTime from '@components/form/input/FormInputDateTime.tsx'
import {catalogQuery} from '@utils/catalogQuery.ts'

type Props = {
    step?: 'basics' | 'crew' | 'options' | 'format' | 'review'
    templateSelected?: boolean
    formContext: UseFormReturn<CompetitionForm>
    hideCompetitionSetupTemplate?: boolean
    isChallengeEvent: boolean
    /** Aus einer Veranstaltung heraus: Kataloge mit `?event=` lesen (ADR-0117). */
    eventId?: string
}

export const CompetitionPropertiesFormInputs = (props: Props) => {
    const {t} = useTranslation()
    const materialActive = useAppActive('material')
    const feedback = useFeedback()
    const query = catalogQuery(props.eventId)

    const {data: namedParticipantsData, pending: namedParticipantsPending} = useFetch(
        signal => getNamedParticipants({signal, query}),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('event.competition.namedParticipant.namedParticipants'),
                        }),
                    )
                }
            },
        },
    )

    const namedParticipants: AutocompleteOption[] =
        namedParticipantsData?.data.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const {data: feesData, pending: feesPending} = useFetch(signal => getFees({signal, query}), {
        onResponse: ({error}) => {
            if (error) {
                feedback.error(
                    t('common.load.error.multiple.short', {
                        entity: t('event.competition.fee.fees'),
                    }),
                )
            }
        },
    })

    const fees: AutocompleteOption[] =
        feesData?.data.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const {data: materialTypesData, pending: materialTypesPending} = useFetch(
        signal => getMaterialTypes({signal, query: {limit: 200, ...query}}),
        {
            preCondition: () => materialActive,
            deps: [materialActive],
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('material.type.types'),
                        }),
                    )
                }
            },
        },
    )

    const materialTypeOptions: AutocompleteOption[] =
        materialTypesData?.data.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const {data: categoriesData, pending: categoriesPending} = useFetch(
        signal => getCompetitionCategories({signal, query}),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('event.competition.category.categories'),
                        }),
                    )
                }
            },
        },
    )
    const categories: AutocompleteOption[] =
        categoriesData?.data.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const {data: paceReferencesData, pending: paceReferencesPending} = useFetch(
        signal => getPaceReferences({signal, query}),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('configuration.paceReference.paceReferences'),
                        }),
                    )
                }
            },
        },
    )
    const paceReferences: AutocompleteOption[] =
        paceReferencesData?.data.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const {data: competitionSetupTemplatesData, pending: competitionSetupTemplatesPending} =
        useFetch(signal => getCompetitionSetupTemplateOverview({signal, query}), {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('event.competition.setup.template.templates'),
                        }),
                    )
                }
            },
            preCondition: () => props.hideCompetitionSetupTemplate !== true,
        })
    const setupTemplates: AutocompleteOption[] =
        competitionSetupTemplatesData?.map(dto => ({
            id: dto.id,
            label: dto.name,
        })) ?? []

    const [namedParticipantsError, setNamedParticipantsError] = useState<string | null>(null)

    const {
        fields: namedParticipantFields,
        append: appendNamedParticipant,
        remove: removeNamedParticipant,
    } = useFieldArray({
        control: props.formContext.control,
        name: 'namedParticipants',
        keyName: 'fieldId',
        rules: {
            validate: values => {
                if (values.length < 1) {
                    setNamedParticipantsError(
                        t('event.competition.namedParticipant.error.emptyList'),
                    )
                    return 'empty'
                }

                const duplicates = Array.from(groupBy(values, val => val.namedParticipant?.id))
                    .filter(([, items]) => items.length > 1)
                    .map(([, items]) => items[0].namedParticipant?.label)
                    .filter(label => label !== undefined)

                if (duplicates.length > 0) {
                    setNamedParticipantsError(
                        duplicates.length > 1
                            ? t('event.competition.namedParticipant.error.duplicates.multiple', {
                                  labels: duplicates.reduce((acc, val) => acc + val + ' '),
                              })
                            : t('event.competition.namedParticipant.error.duplicates.one', {
                                  label: duplicates[0],
                              }) +
                                  ' ' +
                                  t('event.competition.namedParticipant.error.duplicates.message'),
                    )
                    return 'duplicates'
                }

                setNamedParticipantsError(null)
                return undefined
            },
        },
    })

    const validateCounts = (vals: FieldValues, index: number): string | undefined => {
        if (
            vals['namedParticipants'][index]['countMales'] +
                vals['namedParticipants'][index]['countFemales'] +
                vals['namedParticipants'][index]['countNonBinary'] +
                vals['namedParticipants'][index]['countMixed'] <
            1
        ) {
            const noCountError: ErrorOption = {
                type: 'validate',
                message: t('event.competition.namedParticipant.error.noCount'),
            }
            props.formContext.setError(
                `namedParticipants[${index}].countMales` as `namedParticipants.${number}.countMales`,
                noCountError,
            )
            props.formContext.setError(
                `namedParticipants[${index}].countFemales` as `namedParticipants.${number}.countFemales`,
                noCountError,
            )
            props.formContext.setError(
                `namedParticipants[${index}].countNonBinary` as `namedParticipants.${number}.countNonBinary`,
                noCountError,
            )
            props.formContext.setError(
                `namedParticipants[${index}].countMixed` as `namedParticipants.${number}.countMixed`,
                noCountError,
            )
            return t('event.competition.namedParticipant.error.noCount')
        } else {
            props.formContext.clearErrors([
                `namedParticipants[${index}].countMales` as `namedParticipants.${number}.countMales`,
                `namedParticipants[${index}].countFemales` as `namedParticipants.${number}.countFemales`,
                `namedParticipants[${index}].countNonBinary` as `namedParticipants.${number}.countNonBinary`,
                `namedParticipants[${index}].countMixed` as `namedParticipants.${number}.countMixed`,
            ])
            return undefined
        }
    }

    const [feesError, setFeesError] = useState<string | null>(null)

    const {
        fields: feeFields,
        append: appendFee,
        remove: removeFee,
    } = useFieldArray({
        control: props.formContext.control,
        name: 'fees',
        keyName: 'fieldId',
        rules: {
            validate: values => {
                const duplicates = Array.from(groupBy(values, val => val.fee?.id))
                    .filter(([, items]) => items.length > 1)
                    .map(([, items]) => items[0].fee?.label)
                    .filter(label => label !== undefined)

                if (duplicates.length > 0) {
                    setFeesError(
                        duplicates.length > 1
                            ? t('event.competition.fee.error.duplicates.multiple', {
                                  labels: duplicates.reduce((acc, val) => acc + val + ' '),
                              })
                            : t('event.competition.fee.error.duplicates.one', {
                                  label: duplicates[0],
                              }) +
                                  ' ' +
                                  t('event.competition.fee.error.duplicates.message'),
                    )
                    return 'duplicates'
                }

                setFeesError(null)
                return undefined
            },
        },
    })

    const [materialTypesError, setMaterialTypesError] = useState<string | null>(null)

    const {
        fields: materialTypeFields,
        append: appendMaterialType,
        remove: removeMaterialType,
    } = useFieldArray({
        control: props.formContext.control,
        name: 'materialTypes',
        keyName: 'fieldId',
        rules: {
            validate: values => {
                const duplicates = Array.from(groupBy(values, val => val.materialType?.id))
                    .filter(([, items]) => items.length > 1)
                    .map(([, items]) => items[0].materialType?.label)
                    .filter(label => label !== undefined)

                if (duplicates.length > 0) {
                    setMaterialTypesError(
                        duplicates.length > 1
                            ? t('material.demand.error.duplicates.multiple', {
                                  labels: duplicates.reduce((acc, val) => acc + val + ' '),
                              })
                            : t('material.demand.error.duplicates.one', {
                                  label: duplicates[0],
                              }) +
                                  ' ' +
                                  t('material.demand.error.duplicates.message'),
                    )
                    return 'duplicates'
                }

                setMaterialTypesError(null)
                return undefined
            },
        },
    })

    const {step} = props
    const section = (name: Props['step'], content: React.ReactNode) =>
        step ? (
            <Stack spacing={2} sx={{display: step === name ? 'flex' : 'none'}}>
                {content}
            </Stack>
        ) : (
            content
        )
    return (
        <>
            {section(
                'basics',
                <>
                    <FormInputText
                        name="identifier"
                        placeholder={step ? '12' : undefined}
                        label={
                            step
                                ? t('event.competition.setup.wizard.identifier')
                                : t('event.competition.identifier')
                        }
                        required
                    />
                    <FormInputText
                        name="name"
                        placeholder={step ? t('event.competition.setup.wizard.example') : undefined}
                        label={t('event.competition.name')}
                        required
                    />
                    <FormInputText name="shortName" label={t('event.competition.shortName')} />
                    <FormInputText name="description" label={t('event.competition.description')} />
                    <FormInputAutocomplete
                        name="competitionCategory"
                        options={categories}
                        label={t('event.competition.category.category')}
                        loading={categoriesPending}
                        autocompleteProps={{
                            getOptionKey: field => field.id,
                        }}
                    />
                    <FormInputNumber
                        name={'distanceMeters'}
                        label={t('event.competition.distanceMeters')}
                        min={1}
                        integer
                    />
                </>,
            )}
            {section(
                'format',
                <>
                    {step &&
                        props.templateSelected &&
                        !competitionSetupTemplatesPending &&
                        !setupTemplates.length && (
                            <Typography color="text.secondary">
                                {t('event.competition.setup.wizard.noTemplate')}
                            </Typography>
                        )}
                    {props.hideCompetitionSetupTemplate !== true &&
                        (!step || props.templateSelected) && (
                            <FormInputAutocomplete
                                name="setupTemplate"
                                required={!!step}
                                options={setupTemplates}
                                label={t('event.competition.setup.template.template')}
                                loading={competitionSetupTemplatesPending}
                                autocompleteProps={{
                                    getOptionKey: field => field.id,
                                }}
                            />
                        )}
                </>,
            )}
            {section(
                'options',
                <>
                    <FormInputSwitch
                        name={'checkInOutRequired'}
                        label={
                            step
                                ? t('event.competition.setup.wizard.checkIn')
                                : t('event.competition.checkInOutRequired')
                        }
                    />
                    <FormInputAutocomplete
                        name="paceReference"
                        options={paceReferences}
                        label={t('event.competition.paceReference')}
                        loading={paceReferencesPending}
                        autocompleteProps={{
                            getOptionKey: field => field.id,
                        }}
                    />
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('event.competition.paceHint')}
                    </Typography>
                    <FormInputCheckbox
                        name={'lateRegistrationAllowed'}
                        label={t('event.competition.lateRegistrationAllowed')}
                    />
                    <FormInputCheckbox
                        name={'ratingCategoryRequired'}
                        label={t('event.competition.ratingCategoryRequired')}
                    />
                    {props.isChallengeEvent && (
                        <Card sx={{p: 2, display: 'flex', flexDirection: 'column', gap: 2}}>
                            <Typography variant={'subtitle2'}>
                                {t('event.competition.challenge.configs')}
                            </Typography>
                            <FormInputCheckbox
                                name={'challengeConfirmationImage'}
                                label={t(
                                    'event.competition.challenge.resultConfirmationImageRequired',
                                )}
                                horizontal
                                reverse
                            />
                            <Box sx={{display: 'flex', gap: 2}}>
                                <FormInputDateTime
                                    name={'challengeStartAt'}
                                    required
                                    label={t('event.competition.challenge.start')}
                                />
                                <FormInputDateTime
                                    name={'challengeEndAt'}
                                    required
                                    label={t('event.competition.challenge.end')}
                                />
                            </Box>
                        </Card>
                    )}
                </>,
            )}
            {!step && <Divider />}
            {section(
                'crew',
                <>
                    {step && namedParticipantsData?.data.length === 0 && (
                        <Typography color="error">
                            {t('event.competition.setup.wizard.noRoles')}
                        </Typography>
                    )}
                    <FormInputLabel
                        label={
                            step
                                ? t('event.competition.setup.wizard.crew')
                                : t('event.competition.namedParticipant.namedParticipants')
                        }
                        required>
                        {namedParticipantsError && (
                            <Typography color={'error'}>{namedParticipantsError}</Typography>
                        )}
                        <Stack spacing={2}>
                            {namedParticipantFields.map((field, index) => (
                                <Stack
                                    direction="row"
                                    spacing={2}
                                    alignItems={'center'}
                                    key={field.fieldId}>
                                    <Card
                                        sx={{
                                            p: 2,
                                            flex: 1,
                                        }}>
                                        <Stack spacing={4}>
                                            <FormInputAutocomplete
                                                name={
                                                    'namedParticipants[' +
                                                    index +
                                                    '].namedParticipant'
                                                }
                                                options={namedParticipants}
                                                label={t('event.competition.namedParticipant.role')}
                                                loading={namedParticipantsPending}
                                                required
                                            />
                                            <Stack
                                                direction="row"
                                                spacing={2}
                                                sx={{alignItems: 'end'}}>
                                                <FormInputNumber
                                                    name={
                                                        'namedParticipants[' +
                                                        index +
                                                        '].countMales'
                                                    }
                                                    label={t('event.competition.count.males')}
                                                    min={0}
                                                    integer={true}
                                                    required
                                                    sx={{flex: 1}}
                                                    rules={{
                                                        validate: (_, vals) =>
                                                            validateCounts(vals, index),
                                                    }}
                                                />
                                                <FormInputNumber
                                                    name={
                                                        'namedParticipants[' +
                                                        index +
                                                        '].countFemales'
                                                    }
                                                    label={t('event.competition.count.females')}
                                                    min={0}
                                                    integer={true}
                                                    required
                                                    sx={{flex: 1}}
                                                    rules={{
                                                        validate: (_, vals) =>
                                                            validateCounts(vals, index),
                                                    }}
                                                />
                                            </Stack>
                                            <Stack
                                                direction="row"
                                                spacing={2}
                                                sx={{alignItems: 'end'}}>
                                                <FormInputNumber
                                                    name={
                                                        'namedParticipants[' +
                                                        index +
                                                        '].countNonBinary'
                                                    }
                                                    label={t('event.competition.count.nonBinary')}
                                                    min={0}
                                                    integer={true}
                                                    required
                                                    sx={{flex: 1}}
                                                    rules={{
                                                        validate: (_, vals) =>
                                                            validateCounts(vals, index),
                                                    }}
                                                />
                                                <FormInputNumber
                                                    name={
                                                        'namedParticipants[' +
                                                        index +
                                                        '].countMixed'
                                                    }
                                                    label={t('event.competition.count.mixed')}
                                                    min={0}
                                                    integer={true}
                                                    required
                                                    sx={{flex: 1}}
                                                    rules={{
                                                        validate: (_, vals) =>
                                                            validateCounts(vals, index),
                                                    }}
                                                />
                                            </Stack>
                                        </Stack>
                                    </Card>
                                    <Tooltip title={t('common.delete')}>
                                        <IconButton
                                            onClick={() => {
                                                removeNamedParticipant(index)
                                            }}>
                                            <DeleteIcon />
                                        </IconButton>
                                    </Tooltip>
                                </Stack>
                            ))}
                        </Stack>
                    </FormInputLabel>
                    <Box sx={{minWidth: 200, margin: 'auto'}}>
                        <Button
                            onClick={() => {
                                appendNamedParticipant({
                                    namedParticipant: null,
                                    countMales: '0',
                                    countFemales: '0',
                                    countNonBinary: '0',
                                    countMixed: '0',
                                })
                            }}
                            sx={{width: 1}}>
                            {step
                                ? t('event.competition.setup.wizard.addRole')
                                : t('event.competition.namedParticipant.add')}
                        </Button>
                    </Box>
                </>,
            )}
            {!step && <Divider />}
            {section(
                'options',
                <>
                    <FormInputLabel label={t('event.competition.fee.fees')}>
                        {feesError && <Typography color={'error'}>{feesError}</Typography>}
                        {feesData?.data.length === 0 && (
                            <OrganizerCatalogNotice catalog={'fee'} empty />
                        )}
                        <Stack spacing={2}>
                            {feeFields.map((field, index) => (
                                <Stack
                                    direction="row"
                                    spacing={2}
                                    alignItems={'center'}
                                    key={field.fieldId}>
                                    <Card
                                        sx={{
                                            p: 2,
                                            flex: 1,
                                        }}>
                                        <Stack spacing={4}>
                                            <FormInputAutocomplete
                                                name={'fees[' + index + '].fee'}
                                                options={fees}
                                                label={t('event.competition.fee.type')}
                                                loading={feesPending}
                                                required
                                            />
                                            <FormInputSwitch
                                                name={'fees[' + index + '].required'}
                                                label={t('event.competition.fee.required.required')}
                                                horizontal
                                                reverse
                                            />
                                            <FormInputCurrency
                                                name={'fees[' + index + '].amount'}
                                                label={t('event.competition.fee.amount')}
                                                required
                                            />
                                            <FormInputCurrency
                                                name={'fees[' + index + '].lateAmount'}
                                                label={t('event.competition.fee.lateAmount')}
                                            />
                                        </Stack>
                                    </Card>
                                    <Tooltip title={t('common.delete')}>
                                        <IconButton
                                            onClick={() => {
                                                removeFee(index)
                                            }}>
                                            <DeleteIcon />
                                        </IconButton>
                                    </Tooltip>
                                </Stack>
                            ))}
                        </Stack>
                    </FormInputLabel>
                    <Box sx={{minWidth: 200, margin: 'auto'}}>
                        <Button
                            onClick={() => {
                                appendFee({
                                    fee: null,
                                    required: false,
                                    amount: '0',
                                    lateAmount: '',
                                })
                            }}
                            sx={{width: 1}}>
                            {t('event.competition.fee.add')}
                        </Button>
                    </Box>
                    {/* Bedarf an Leihmaterial nur mit Materialvermietung; Werte bleiben im Formular (ADR-0125). */}
                    {materialActive && (
                        <>
                            <Divider />
                            <FormInputLabel label={t('event.competition.material.demand')}>
                                {materialTypesError && (
                                    <Typography color={'error'}>{materialTypesError}</Typography>
                                )}
                                <Stack spacing={2}>
                                    {materialTypeFields.map((field, index) => (
                                        <Stack
                                            direction="row"
                                            spacing={2}
                                            alignItems={'center'}
                                            key={field.fieldId}>
                                            <Card
                                                sx={{
                                                    p: 2,
                                                    flex: 1,
                                                }}>
                                                <Stack direction="row" spacing={2}>
                                                    <Box sx={{flex: 2}}>
                                                        <FormInputAutocomplete
                                                            name={
                                                                'materialTypes[' +
                                                                index +
                                                                '].materialType'
                                                            }
                                                            options={materialTypeOptions}
                                                            label={t('material.type.type')}
                                                            loading={materialTypesPending}
                                                            required
                                                        />
                                                    </Box>
                                                    <FormInputNumber
                                                        name={'materialTypes[' + index + '].count'}
                                                        label={t('material.demand.count')}
                                                        min={1}
                                                        integer
                                                        required
                                                        sx={{flex: 1}}
                                                    />
                                                </Stack>
                                            </Card>
                                            <Tooltip title={t('common.delete')}>
                                                <IconButton
                                                    onClick={() => {
                                                        removeMaterialType(index)
                                                    }}>
                                                    <DeleteIcon />
                                                </IconButton>
                                            </Tooltip>
                                        </Stack>
                                    ))}
                                </Stack>
                            </FormInputLabel>
                            <Box sx={{minWidth: 200, margin: 'auto'}}>
                                <Button
                                    onClick={() => {
                                        appendMaterialType({
                                            materialType: null,
                                            count: '1',
                                        })
                                    }}
                                    sx={{width: 1}}>
                                    {t('material.demand.add')}
                                </Button>
                            </Box>
                        </>
                    )}
                </>,
            )}
        </>
    )
}
