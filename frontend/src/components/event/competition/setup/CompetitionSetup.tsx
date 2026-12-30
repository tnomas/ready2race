import {ProgressionPreview} from './ProgressionPreview'
import {Box, Button, Stack, Typography} from '@mui/material'
import {useFieldArray, UseFormReturn} from 'react-hook-form-mui'
import CompetitionSetupRound from '@components/event/competition/setup/CompetitionSetupRound.tsx'
import {RefObject, useRef, useState, Fragment} from 'react'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import CompetitionSetupTreeHelper from '@components/event/competition/setup/CompetitionSetupTreeHelper.tsx'
import {
    CompetitionSetupForm,
    FormSetupRound,
    getBracketSeedings,
    mapCompetitionSetupTemplateDtoToForm,
} from '@components/event/competition/setup/common.ts'
import CompetitionSetupContainersWrapper from '@components/event/competition/setup/CompetitionSetupContainersWrapper.tsx'
import AddRoundButton from './AddRoundButton'
import {ErrorState} from '@components/ui'
import {useFetch} from '@utils/hooks.ts'
import {getCompetitionSetupTemplates} from '@api/sdk.gen.ts'
import {catalogQuery} from '@utils/catalogQuery.ts'
import {useTranslation} from 'react-i18next'
import {CompetitionSetupTemplateDto} from '@api/types.gen.ts'
import SelectionMenu from '@components/SelectionMenu.tsx'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'

type Props = {
    formContext: UseFormReturn<CompetitionSetupForm>
    handleFormSubmission: boolean
    handleSubmit?: (formData: CompetitionSetupForm) => Promise<void> // if needsContainersWrapper === true
    submitting?: boolean // if needsContainersWrapper === true
    treeHelperPortalContainer?: RefObject<HTMLDivElement> // needsContainersWrapper === false
    /** Aus einer Veranstaltung heraus: Ablauf-Vorlagen mit `?event=` lesen (ADR-0117). */
    eventId?: string
}
const CompetitionSetup = ({formContext, ...props}: Props) => {
    const {t} = useTranslation()

    const {t: plan} = useTranslation(undefined, {keyPrefix: 'event.competition.setup.plan'})
    const confirmation = useConfirmation()

    const {
        fields: roundFields,
        insert: insertRound,
        remove: removeRound,
    } = useFieldArray({
        control: formContext.control,
        name: 'rounds',
    })

    const goToRound = (index: number) => {
        const id = roundFields[index]?.id
        if (!id) return
        const section = document.getElementById(id)
        section?.focus({preventScroll: true})
        section?.scrollIntoView({block: 'start'})
    }
    const formWatch = formContext.watch('rounds')

    // Rounds that have already been created during execution are locked. They always form the leading block,
    // so the index of the last locked round marks where new rounds may be inserted (only after it).
    const lastLockedRoundIndex =
        formWatch?.reduce((acc, round, index) => (round.updatable === false ? index : acc), -1) ??
        -1
    const hasLockedRounds = lastLockedRoundIndex >= 0

    // The bracket consists of the non-qualification, non-group rounds (in order). Their per-match team
    // capacities drive the best-case seed matchup preview and the participant-count cap in the naming editor.
    const bracketRoundIndices =
        formWatch
            ?.map((round, index) => ({round, index}))
            .filter(({round}) => !round.isQualification && !round.isGroupRound)
            .map(({index}) => index) ?? []
    const bracketCapacities = bracketRoundIndices.map(index =>
        (formWatch?.[index]?.matches ?? []).map(m => Number(m.teams)),
    )
    const bracketSeedings = getBracketSeedings(bracketCapacities)

    const [allowRoundUpdates, setAllowRoundUpdates] = useState(true)

    // Returns the Team Count for the specified round (not always THIS round)
    // IgnoredIndex can be provided to keep one match or group out of the calculation
    // Returns 0 when the Team Count is unknown (Undefined team field(s)) or an error occurred
    function getTeamCountForRound(
        roundIndex: number,
        isGroupRound: boolean,
        ignoredIndex?: number,
    ) {
        if (formWatch[roundIndex] === undefined || roundIndex > formWatch.length - 1) {
            return 0
        }
        const arrayLength = isGroupRound
            ? formWatch[roundIndex].groups.length
            : formWatch[roundIndex].matches.length

        if (arrayLength < 1) {
            return 0
        }

        // If ignoredIndex is provided, the team value of that match/group will not be added
        const teams = isGroupRound
            ? (ignoredIndex === undefined
                  ? formWatch[roundIndex].groups
                  : formWatch[roundIndex].groups.filter((_, index) => index !== ignoredIndex)
              ).map(g => g.teams)
            : (ignoredIndex === undefined
                  ? formWatch[roundIndex].matches
                  : formWatch[roundIndex].matches.filter((_, index) => index !== ignoredIndex)
              ).map(m => m.teams)

        if (teams.length < 1) {
            return 0
        }

        if (teams.find(v => v === '') !== undefined) {
            return 0
        }

        return (
            teams
                .map(v => Number(v))
                .reduce((acc, val) => {
                    if (val === undefined) {
                        return acc
                    } else if (acc === undefined) {
                        return val
                    } else {
                        return +acc + +val
                    }
                }) ?? 0
        )
    }

    // This allows the Tournament Tree Generator Form to exist outside the CompetitionSetup Form while being rendered inside
    const ownTreeHelperPortalContainer = useRef<HTMLDivElement>(null)

    const {
        data: templatesData,
        error: templateError,
        reload: reloadTemplates,
        pending: loadingTemplates,
    } = useFetch(
        signal => getCompetitionSetupTemplates({signal, query: catalogQuery(props.eventId)}),
        {
            timeoutMs: 30_000,
            clearOnLoad: true,
            retryOnReconnect: true,
            deps: [props.eventId],
        },
    )

    const watchTemplateFields = formContext.watch(['name', 'description'])

    const resetForm = (rounds: Array<FormSetupRound>, setupTemplateId?: string) => {
        formContext.reset({
            name: watchTemplateFields[0],
            description: watchTemplateFields[1],
            rounds: rounds,
            setupTemplateId: setupTemplateId,
        })
        setAllowRoundUpdates(false)
    }

    // Eine vorhandene Rundenstruktur ersetzt die Vorlage erst nach Rückfrage (R-7): Ein
    // Fehlgriff im Menü warf sonst die von Hand gebaute Struktur weg.
    const handleSelectTemplate = async (template?: CompetitionSetupTemplateDto) => {
        if (!template) return
        const apply = () => resetForm(mapCompetitionSetupTemplateDtoToForm(template).rounds)
        if ((formWatch?.length ?? 0) === 0) {
            apply()
            return
        }
        confirmation.confirmAction(apply, {
            title: t('event.competition.setup.template.replace.title'),
            content: t('event.competition.setup.template.replace.content', {
                template: template.name,
            }),
            okText: t('event.competition.setup.template.replace.ok'),
            destructive: true,
        })
    }

    return (
        <CompetitionSetupContainersWrapper
            formContext={formContext}
            handleFormSubmission={props.handleFormSubmission}
            handleSubmit={props.handleSubmit}
            treeHelperPortalContainer={ownTreeHelperPortalContainer}>
            <Stack
                spacing={{xs: 1.5, sm: 2}}
                sx={{mb: {xs: 1.5, sm: 2}, minWidth: 0, overflowWrap: 'anywhere'}}>
                <Typography variant="body2" color="text.secondary" sx={{maxWidth: '78ch'}}>
                    {formWatch?.length ? plan('intro') : plan('empty')}
                </Typography>
                {roundFields.length > 0 && (
                    <Box
                        component="nav"
                        aria-label={plan('overview')}
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 10rem),1fr))',
                            gap: 1,
                        }}>
                        {roundFields.map(({id}, index) => {
                            const item = formWatch[index]
                            const capacity = getTeamCountForRound(index, item?.isGroupRound)
                            return (
                                <Button
                                    key={id}
                                    onClick={() => goToRound(index)}
                                    sx={{
                                        textAlign: 'left',
                                        justifyContent: 'start',
                                        minHeight: 44,
                                        minWidth: 0,
                                        gap: {xs: 1, sm: 1.5},
                                        p: {xs: 1, sm: 1.5},
                                        bgcolor: 'action.hover',
                                        borderBottom: 3,
                                        borderColor: 'primary.main',
                                        textTransform: 'none',
                                    }}>
                                    <Box
                                        component="span"
                                        sx={{fontSize: '1.5rem', fontWeight: 700}}>
                                        {index + 1}
                                    </Box>
                                    <Box
                                        component="span"
                                        sx={{overflowWrap: 'anywhere', color: 'text.primary'}}>
                                        {item?.name || plan('untitled')}
                                        <Typography
                                            component="span"
                                            display="block"
                                            variant="body2"
                                            color="text.secondary">
                                            {plan('matches', {count: item?.matches.length ?? 0})}
                                            {capacity > 0 &&
                                                ' · ' + plan('slots', {count: capacity})}
                                        </Typography>
                                    </Box>
                                </Button>
                            )
                        })}
                    </Box>
                )}
                {formWatch?.length > 1 && <ProgressionPreview rounds={formWatch} go={goToRound} />}
                {!hasLockedRounds && templateError && !loadingTemplates && (
                    <ErrorState
                        dense
                        onRetry={reloadTemplates}
                        message={t('common.load.error.multiple.short', {
                            entity: t('event.competition.setup.template.templates'),
                        })}
                    />
                )}
                <Box
                    sx={{
                        display: {xs: 'grid', sm: 'flex'},
                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))',
                        alignItems: 'stretch',
                        flexWrap: 'wrap',
                        gap: 1,
                        '& .MuiButton-root': {
                            maxWidth: '100%',
                            minHeight: 44,
                            whiteSpace: 'normal',
                            overflowWrap: 'anywhere',
                        },
                        '& > .MuiButton-root': {width: {xs: '100%', sm: 'auto'}},
                    }}>
                    {!hasLockedRounds && !!formWatch?.length && (
                        <Button
                            color="error"
                            onClick={() =>
                                confirmation.confirmAction(() => resetForm([]), {
                                    title: plan('clearTitle'),
                                    content: plan('clearText'),
                                    okText: t('event.competition.setup.reset'),
                                    destructive: true,
                                })
                            }>
                            {t('event.competition.setup.reset')}
                        </Button>
                    )}
                    {!hasLockedRounds && !!templatesData?.data.length && (
                        <SelectionMenu
                            buttonContent={t('event.competition.setup.template.select')}
                            onSelectItem={id =>
                                handleSelectTemplate(templatesData?.data.find(dto => dto.id === id))
                            }
                            keyLabel={'competition-setup-template-selection'}
                            items={templatesData?.data.map(template => ({
                                id: template.id,
                                label: template.name,
                            }))}
                        />
                    )}
                    {!hasLockedRounds && (
                        <CompetitionSetupTreeHelper
                            resetSetupForm={(formDataRounds: Array<FormSetupRound>) => {
                                resetForm(formDataRounds)
                            }}
                            currentFormData={formWatch}
                            portalContainer={
                                props.treeHelperPortalContainer ?? ownTreeHelperPortalContainer
                            }
                        />
                    )}
                    <Box sx={{flexGrow: 1, display: {xs: 'none', sm: 'block'}}} />
                    {props.handleFormSubmission && (
                        <SubmitButton submitting={props.submitting ?? false}>
                            {t('event.competition.setup.save.save')}
                        </SubmitButton>
                    )}
                </Box>
            </Stack>
            <Stack spacing={1.5}>
                {lastLockedRoundIndex < 0 && <AddRoundButton index={0} insertRound={insertRound} />}
                <Stack spacing={1.5}>
                    {roundFields.map((roundField, roundIndex) => (
                        <Fragment key={roundField.id}>
                            <CompetitionSetupRound
                                round={{index: roundIndex, id: roundField.id}}
                                locked={formWatch[roundIndex]?.updatable === false}
                                formContext={formContext}
                                removeRound={removeRound}
                                teamCounts={{
                                    prevRound: getTeamCountForRound(
                                        roundIndex - 1,
                                        formWatch[roundIndex - 1]?.isGroupRound ?? false,
                                    ),
                                    thisRound: getTeamCountForRound(
                                        roundIndex,
                                        formWatch[roundIndex]?.isGroupRound ?? false,
                                    ),
                                    nextRound: getTeamCountForRound(
                                        roundIndex + 1,
                                        formWatch[roundIndex + 1]?.isGroupRound ?? false,
                                    ),
                                }}
                                getRoundTeamCountWithoutThis={(ignoredIndex, isGroupRound) =>
                                    getTeamCountForRound(roundIndex, isGroupRound, ignoredIndex)
                                }
                                allowRoundUpdates={{
                                    value: allowRoundUpdates,
                                    set: setAllowRoundUpdates,
                                }}
                                bracketMatchupSeedings={
                                    bracketRoundIndices.includes(roundIndex)
                                        ? bracketSeedings[bracketRoundIndices.indexOf(roundIndex)]
                                        : undefined
                                }
                            />
                            {roundIndex + 1 > lastLockedRoundIndex && (
                                <AddRoundButton index={roundIndex + 1} insertRound={insertRound} />
                            )}
                        </Fragment>
                    ))}
                </Stack>
            </Stack>
            {props.handleFormSubmission && !!roundFields.length && (
                <Box sx={{display: 'flex', justifyContent: 'end', mt: 2}}>
                    <SubmitButton submitting={props.submitting ?? false}>
                        {t('event.competition.setup.save.save')}
                    </SubmitButton>
                </Box>
            )}
        </CompetitionSetupContainersWrapper>
    )
}

export default CompetitionSetup
