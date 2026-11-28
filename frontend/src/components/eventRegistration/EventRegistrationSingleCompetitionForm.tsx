import {CheckboxButtonGroup, useFormContext, useWatch} from 'react-hook-form-mui'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    FormControlLabel,
    Paper,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material'
import * as React from 'react'
import {Fragment, ReactNode, useCallback, useEffect, useMemo, useState} from 'react'
import {
    CheckBox,
    CheckBoxOutlineBlank,
    FilterAlt,
    IndeterminateCheckBox,
    Person,
} from '@mui/icons-material'
import {EventRegistrationCompetitionDto, RatingCategoryToEventDto} from '../../api'
import {Trans, useTranslation} from 'react-i18next'
import {v4 as uuid} from 'uuid'
import {
    EventRegistrationFormData,
    EventRegistrationParticipantFormData,
} from '../../pages/eventRegistration/EventRegistrationCreatePage.tsx'
import {useEventRegistration} from '@contexts/eventRegistration/EventRegistrationContext.ts'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'
import {EventRegistrationMaterialSection} from '@components/eventRegistration/EventRegistrationMaterialSection.tsx'
import {RegistrationParticipantSearch} from '@components/eventRegistration/RegistrationParticipantSearch.tsx'
import {participantMatchesQuery} from './eventRegistrationLogic.ts'
import {useFormatMoney} from '@utils/money.ts'

/**
 * Check if a rating category's age restriction is valid for a participant
 */
const isRatingCategoryValidForParticipant = (
    ratingCategory: RatingCategoryToEventDto,
    participant: EventRegistrationParticipantFormData,
): boolean => {
    // If no age restriction, category is valid for everyone
    if (!ratingCategory.yearFrom && !ratingCategory.yearTo) {
        return true
    }

    // If participant has no year, we can't validate - assume invalid
    if (!participant.year) {
        return false
    }

    const meetsMinAge = !ratingCategory.yearFrom || participant.year >= ratingCategory.yearFrom
    const meetsMaxAge = !ratingCategory.yearTo || participant.year <= ratingCategory.yearTo

    return meetsMinAge && meetsMaxAge
}

const EventSingleCompetitionField = (props: {
    option: EventRegistrationCompetitionDto
    participantIndex: number
    locked: boolean
    isLate: boolean
}) => {
    const {t} = useTranslation()
    const formatMoney = useFormatMoney()
    const {ratingCategories} = useEventRegistration()

    const formContext = useFormContext<EventRegistrationFormData>()

    const [active, setActive] = useState(false)
    const [competitionIndex, setCompetitionIndex] = useState<number | undefined>(undefined)

    const singleCompetitions = useWatch({
        control: formContext.control,
        name: `participants.${props.participantIndex}.competitionsSingle`,
    })

    // Bereits bestehende Materialanfragen dieser Einzelmeldung (aus dem Template).
    const existingMaterialRequests =
        competitionIndex !== undefined
            ? singleCompetitions?.[competitionIndex]?.materialRequests
            : undefined

    // Watch the current participant to get their birth year
    const participant = useWatch({
        control: formContext.control,
        name: `participants.${props.participantIndex}`,
    })

    useEffect(() => {
        const index = singleCompetitions?.findIndex(r => r.competitionId === props.option.id) ?? -1
        setCompetitionIndex(index !== -1 ? index : undefined)
        setActive(index !== -1)
    }, [singleCompetitions])

    const onChange = (checked: boolean) => {
        if (checked) {
            // Determine the rating category to use
            let selectedRatingCategory = props.option.ratingCategoryRequired ? '' : 'none'

            // If rating category is required, check if there's exactly one valid option
            if (props.option.ratingCategoryRequired) {
                const validRatingCategories = ratingCategories.filter(rc =>
                    isRatingCategoryValidForParticipant(rc, participant),
                )

                // Auto-select if there's exactly one valid rating category
                if (validRatingCategories.length === 1) {
                    selectedRatingCategory = validRatingCategories[0].ratingCategory.id
                }
            }

            formContext.setValue(`participants.${props.participantIndex}.competitionsSingle`, [
                ...(singleCompetitions ?? []),
                {
                    id: uuid(),
                    competitionId: props.option.id,
                    locked: false,
                    isLate: props.isLate,
                    optionalFees: [],
                    materialOfferIds: [],
                    ratingCategory: selectedRatingCategory,
                },
            ])
        } else {
            formContext.setValue(
                `participants.${props.participantIndex}.competitionsSingle`,
                singleCompetitions?.filter(c => c.competitionId != props.option.id),
            )
        }
    }

    // Get the actual fee objects for selected optional fees
    const selectedOptionalFees = useMemo(() => {
        if (competitionIndex === undefined || !props.option.fees) return []
        const competition = singleCompetitions?.[competitionIndex]
        if (!competition?.optionalFees || competition.optionalFees.length === 0) return []
        return props.option.fees.filter(
            f => !f.required && competition.optionalFees?.includes(f.id),
        )
    }, [competitionIndex, singleCompetitions, props.option.fees])

    // Filter rating categories based on age restrictions
    const ratingCategoryOptions = useMemo(() => {
        const baseOptions = props.option.ratingCategoryRequired
            ? []
            : [
                  {
                      id: 'none',
                      label: t('common.form.select.none'),
                  },
              ]

        const filteredRatingCategories = ratingCategories.filter(rc =>
            isRatingCategoryValidForParticipant(rc, participant),
        )

        return [
            ...baseOptions,
            ...filteredRatingCategories.map(rc => ({
                id: rc.ratingCategory.id,
                label: rc.ratingCategory.name,
            })),
        ]
    }, [props.option.ratingCategoryRequired, ratingCategories, participant, t])

    return (
        <Stack
            direction={{xs: 'column', sm: 'row'}}
            sx={{alignItems: {xs: 'flex-start', sm: 'center'}, gap: {xs: 1, sm: 0}}}>
            <FormControlLabel
                control={<Checkbox />}
                disabled={props.locked || (props.isLate && !props.option.lateRegistrationAllowed)}
                checked={active}
                onChange={(_, checked) => onChange(checked)}
                sx={{cursor: 'pointer'}}
                label={
                    <Stack direction={'row'} alignItems={'center'} spacing={1} flexWrap={'wrap'}>
                        <Typography>{props.option.name}</Typography>
                        {props.option.competitionCategory && (
                            <Chip
                                variant={'outlined'}
                                label={props.option.competitionCategory}
                                size={'small'}
                            />
                        )}
                    </Stack>
                }
            />

            {props.locked && (
                <Typography variant={'caption'} color={'text.secondary'} sx={{ml: {xs: 4, sm: 1}}}>
                    {t('event.registration.lockedHint')}
                </Typography>
            )}
            {!props.locked && !active && props.isLate && !props.option.lateRegistrationAllowed && (
                <Typography variant={'caption'} color={'text.secondary'} sx={{ml: {xs: 4, sm: 1}}}>
                    {t('event.registration.noLateRegistration')}
                </Typography>
            )}
            {active && (props.option.fees?.length ?? 0) > 0 && (
                <Box sx={{display: 'flex', gap: 4, flexWrap: 'wrap'}}>
                    {/* Fee Display */}
                    <Stack spacing={0.5} sx={{ml: {xs: 0, sm: 4}, mt: 0.5, pl: {xs: 1, sm: 0}}}>
                        {props.option.fees
                            ?.filter(f => f.required)
                            .map(fee => (
                                <Fragment key={fee.id}>
                                    <Typography variant="body2" color="text.secondary">
                                        {fee.label}: <strong>{formatMoney(fee.amount)}</strong>
                                    </Typography>
                                    {props.option.lateRegistrationAllowed && fee.lateAmount && (
                                        <Typography variant="caption" sx={{ml: 1}}>
                                            (
                                            <Trans
                                                i18nKey={'event.competition.fee.asLate'}
                                                values={{
                                                    amount: formatMoney(fee.lateAmount),
                                                }}
                                            />
                                            )
                                        </Typography>
                                    )}
                                </Fragment>
                            ))}
                        {selectedOptionalFees.length > 0 &&
                            selectedOptionalFees.map(fee => (
                                <Fragment key={fee.id}>
                                    <Typography variant="body2" color="text.secondary">
                                        + {fee.label}: <strong>{formatMoney(fee.amount)}</strong>
                                    </Typography>
                                    {props.option.lateRegistrationAllowed && fee.lateAmount && (
                                        <Typography variant="caption" sx={{ml: 1}}>
                                            (
                                            <Trans
                                                i18nKey={'event.competition.fee.asLate'}
                                                values={{
                                                    amount: formatMoney(fee.lateAmount),
                                                }}
                                            />
                                            )
                                        </Typography>
                                    )}
                                </Fragment>
                            ))}
                    </Stack>
                    <CheckboxButtonGroup
                        // Nur `true` oder nichts: Ein boolesches `disabled` lässt useController bei
                        // jedem Rendern den Feldzustand neu melden (react-hook-form, register →
                        // _updateDisabledField); das setzte den Zustand der Meldeseite mitten im
                        // Rendern dieses Felds („Cannot update a component while rendering …“).
                        disabled={props.locked || undefined}
                        name={`participants.${props.participantIndex}.competitionsSingle.${competitionIndex}.optionalFees`}
                        options={props.option.fees?.filter(f => !f.required) ?? []}
                        row
                    />
                </Box>
            )}
            {active &&
                props.option.materialDemands.length > 0 &&
                competitionIndex !== undefined && (
                    <Box sx={{ml: {xs: 0, sm: 2}, my: 1, width: {xs: '100%', sm: 'auto'}}}>
                        <EventRegistrationMaterialSection
                            demands={props.option.materialDemands}
                            name={`participants.${props.participantIndex}.competitionsSingle.${competitionIndex}.materialOfferIds`}
                            existingRequests={existingMaterialRequests}
                            locked={props.locked}
                        />
                    </Box>
                )}
            {active && ratingCategories.length > 0 && (
                <Box sx={{ml: {xs: 0, sm: 2}, my: 1, width: {xs: '100%', sm: 'auto'}}}>
                    <Typography variant={'subtitle2'}>
                        {t('event.competition.registration.ratingCategory')}
                    </Typography>
                    <FormInputSelect
                        name={`participants.${props.participantIndex}.competitionsSingle.${competitionIndex}.ratingCategory`}
                        options={ratingCategoryOptions}
                        required
                        variant={'standard'}
                        disabled={props.locked || undefined}
                    />
                </Box>
            )}
        </Stack>
    )
}

export const EventRegistrationSingleCompetitionForm = () => {
    const ALL_CATEGORIES = 'show_all_categories'

    const {t} = useTranslation()
    const [category, setCategory] = React.useState<string>(ALL_CATEGORIES)
    const [query, setQuery] = React.useState('')
    const [onlyRegistered, setOnlyRegistered] = React.useState(false)
    const formContext = useFormContext<EventRegistrationFormData>()
    const {info, ratingCategories} = useEventRegistration()

    const competitionsSingle: Map<string, Array<EventRegistrationCompetitionDto>> = useMemo(() => {
        return new Map([
            [
                'M',
                info?.competitionsSingle?.filter(
                    c =>
                        c.namedParticipant?.[0].countMales === 1 ||
                        c.namedParticipant?.[0].countMixed === 1 ||
                        c.namedParticipant?.[0].countNonBinary === 1,
                ) ?? [],
            ],
            [
                'F',
                info?.competitionsSingle?.filter(
                    c =>
                        c.namedParticipant?.[0].countFemales === 1 ||
                        c.namedParticipant?.[0].countMixed === 1 ||
                        c.namedParticipant?.[0].countNonBinary === 1,
                ) ?? [],
            ],
            ['D', info?.competitionsSingle ?? []],
        ])
    }, [info?.competitionsSingle])

    const participantList = useWatch({
        control: formContext.control,
        name: `participants`,
    })

    const handleChange = (_: unknown, newCategory: string | null) => {
        if (newCategory !== null) {
            setCategory(newCategory)
        }
    }

    const getToggleButtons = useCallback(() => {
        const allCategories = new Set(
            Array.from(competitionsSingle.values()).flatMap(competitions =>
                competitions.map(c => c.competitionCategory),
            ),
        )
        if (allCategories.size > 1) {
            return (
                <Alert icon={<FilterAlt />} color={'info'} sx={{mb: 2}}>
                    <Stack direction={{xs: 'column', sm: 'row'}} spacing={1} alignItems={'center'}>
                        <Typography>{t('event.competition.category.category')}</Typography>
                        <ToggleButtonGroup
                            size={'small'}
                            value={category}
                            exclusive
                            onChange={handleChange}
                            sx={{
                                flexWrap: 'wrap',
                                gap: 0.5,
                                '& .MuiToggleButton-root': {
                                    minWidth: {xs: '70px', sm: 'auto'},
                                },
                            }}>
                            <ToggleButton value={ALL_CATEGORIES}>{t('common.all')}</ToggleButton>
                            {Array.from(allCategories)
                                .filter(cat => cat !== undefined)
                                .map(cat => (
                                    <ToggleButton key={cat} value={cat}>
                                        {cat}
                                    </ToggleButton>
                                ))}
                        </ToggleButtonGroup>
                    </Stack>
                </Alert>
            )
        }
    }, [competitionsSingle, category])

    // Calculate selection state for "Select All" button
    const selectionState = useMemo(() => {
        let totalSelectableCompetitions = 0
        let totalSelectedCompetitions = 0

        participantList.forEach(participant => {
            const availableCompetitions = competitionsSingle.get(participant.gender ?? 'O') ?? []

            availableCompetitions.forEach(competition => {
                const isLocked =
                    participant.competitionsSingle?.find(c => c.competitionId === competition.id)
                        ?.locked === true
                const isDisabled =
                    isLocked || (info?.state === 'LATE' && !competition.lateRegistrationAllowed)

                if (!isDisabled) {
                    totalSelectableCompetitions++
                    const isSelected =
                        participant.competitionsSingle?.some(
                            c => c.competitionId === competition.id,
                        ) ?? false
                    if (isSelected) {
                        totalSelectedCompetitions++
                    }
                }
            })
        })

        if (totalSelectedCompetitions === 0) {
            return 'none'
        } else if (totalSelectedCompetitions === totalSelectableCompetitions) {
            return 'all'
        } else {
            return 'partial'
        }
    }, [participantList, competitionsSingle, info?.state])

    const handleSelectAll = useCallback(() => {
        const shouldSelect = selectionState !== 'all'

        participantList.forEach((participant, participantIndex) => {
            const availableCompetitions = competitionsSingle.get(participant.gender ?? 'O') ?? []

            if (shouldSelect) {
                // Select all non-locked, non-disabled competitions
                const competitionsToAdd = availableCompetitions
                    .filter(competition => {
                        const isLocked =
                            participant.competitionsSingle?.find(
                                c => c.competitionId === competition.id,
                            )?.locked === true
                        const isDisabled =
                            isLocked ||
                            (info?.state === 'LATE' && !competition.lateRegistrationAllowed)
                        const isAlreadySelected =
                            participant.competitionsSingle?.some(
                                c => c.competitionId === competition.id,
                            ) ?? false

                        return !isDisabled && !isAlreadySelected
                    })
                    .map(competition => {
                        // Determine the rating category to use
                        let selectedRatingCategory = competition.ratingCategoryRequired
                            ? ''
                            : 'none'

                        // If rating category is required, check if there's exactly one valid option
                        if (competition.ratingCategoryRequired) {
                            const validRatingCategories = ratingCategories.filter(rc =>
                                isRatingCategoryValidForParticipant(rc, participant),
                            )

                            // Auto-select if there's exactly one valid rating category
                            if (validRatingCategories.length === 1) {
                                selectedRatingCategory = validRatingCategories[0].ratingCategory.id
                            }
                        }

                        return {
                            id: uuid(),
                            competitionId: competition.id,
                            locked: false,
                            isLate: info?.state === 'LATE',
                            optionalFees: [],
                            materialOfferIds: [],
                            ratingCategory: selectedRatingCategory,
                        }
                    })

                if (competitionsToAdd.length > 0) {
                    formContext.setValue(`participants.${participantIndex}.competitionsSingle`, [
                        ...(participant.competitionsSingle ?? []),
                        ...competitionsToAdd,
                    ])
                }
            } else {
                // Deselect all non-locked competitions
                const filteredCompetitions =
                    participant.competitionsSingle?.filter(c => c.locked === true) ?? []
                formContext.setValue(
                    `participants.${participantIndex}.competitionsSingle`,
                    filteredCompetitions,
                )
            }
        })
    }, [
        selectionState,
        participantList,
        competitionsSingle,
        info?.state,
        formContext,
        ratingCategories,
    ])

    const getSelectAllButton = () => {
        let icon: ReactNode
        let label = ''

        switch (selectionState) {
            case 'all':
                icon = <CheckBox />
                label = t('event.registration.deselectAllSingles')
                break
            case 'partial':
                icon = <IndeterminateCheckBox />
                label = t('event.registration.selectAllSingles')
                break
            case 'none':
            default:
                icon = <CheckBoxOutlineBlank />
                label = t('event.registration.selectAllSingles')
                break
        }

        return (
            <Button
                variant="outlined"
                startIcon={icon}
                onClick={handleSelectAll}
                sx={{cursor: 'pointer', minHeight: '44px', width: {xs: '100%', sm: 'auto'}}}>
                {label}
            </Button>
        )
    }

    // Ausgeblendete Personen bleiben im Formular (Prüfung, Gebühren), nur die Anzeige filtert.
    const visible = participantList.map(
        p =>
            participantMatchesQuery(p, query) &&
            (!onlyRegistered || (p.competitionsSingle?.length ?? 0) > 0),
    )
    const shown = visible.filter(Boolean).length

    return (
        <Stack spacing={2}>
            {getToggleButtons()}
            {participantList.length > 0 && (
                <Stack
                    direction={{xs: 'column', md: 'row'}}
                    spacing={1}
                    justifyContent={'space-between'}
                    alignItems={{xs: 'stretch', md: 'center'}}>
                    <RegistrationParticipantSearch
                        query={query}
                        onQueryChange={setQuery}
                        shown={shown}
                        total={participantList.length}
                        onlyRegistered={onlyRegistered}
                        onOnlyRegisteredChange={setOnlyRegistered}
                    />
                    <Box>{getSelectAllButton()}</Box>
                </Stack>
            )}
            {participantList.length === 0 && (
                <Alert severity={'info'}>{t('event.registration.steps.single.empty')}</Alert>
            )}
            {participantList.length > 0 && shown === 0 && (
                <Alert severity={'info'}>{t('event.registration.search.noMatch')}</Alert>
            )}
            {participantList.map((participant, index) => (
                <Paper sx={{p: {xs: 1, sm: 2}}} key={participant.id} hidden={!visible[index]}>
                    <Stack direction="row" spacing={1}>
                        <Stack spacing={1} flex={1}>
                            <Stack
                                direction="row"
                                alignItems={'center'}
                                spacing={1}
                                flexWrap={'wrap'}
                                useFlexGap>
                                <Person />
                                <Typography fontWeight={600}>
                                    {`${participant.firstname} ${participant.lastname}`}
                                </Typography>
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {participant.gender} · {participant.year}
                                </Typography>
                                {(participant.competitionsSingle?.length ?? 0) > 0 && (
                                    <Chip
                                        size={'small'}
                                        color={'primary'}
                                        variant={'outlined'}
                                        label={t('event.registration.selectedCount', {
                                            count: participant.competitionsSingle?.length ?? 0,
                                        })}
                                    />
                                )}
                            </Stack>
                            <Stack flex={1}>
                                {competitionsSingle.get(participant.gender ?? 'O')?.map(option => (
                                    <Box
                                        key={option.id}
                                        // We just hide the input, so fields are still validated
                                        hidden={
                                            category !== ALL_CATEGORIES &&
                                            option.competitionCategory !== category
                                        }>
                                        <EventSingleCompetitionField
                                            participantIndex={index}
                                            option={option}
                                            locked={
                                                participant.competitionsSingle?.find(
                                                    c => c.competitionId === option.id,
                                                )?.locked === true
                                            }
                                            isLate={info?.state === 'LATE'}
                                        />
                                    </Box>
                                ))}
                            </Stack>
                        </Stack>
                        <Typography
                            alignSelf={'end'}
                            variant={'overline'}
                            color={'grey'}
                            sx={{display: {xs: 'none', sm: 'block'}}}>
                            #{index + 1}
                        </Typography>
                    </Stack>
                </Paper>
            ))}
        </Stack>
    )
}
