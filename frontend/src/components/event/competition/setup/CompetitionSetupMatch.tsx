import {useFieldArray} from 'react-hook-form-mui'
import {
    Box,
    Card,
    Divider,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import {
    CompetitionSetupMatchOrGroupProps,
    onTeamsChanged,
} from '@components/event/competition/setup/common.ts'
import CompetitionSetupParticipants from '@components/event/competition/setup/CompetitionSetupParticipants.tsx'
import {FormInputSeconds} from '@components/form/input/FormInputSeconds.tsx'
import {useTranslation} from 'react-i18next'
import {destinations} from './roundPreview'
import {formatPlaceOrdinal} from '@utils/placeOrdinal'
import {FormInputSelect} from '@components/form/input/FormInputSelect.tsx'

type Props = CompetitionSetupMatchOrGroupProps
const CompetitionSetupMatch = ({formContext, roundIndex, fieldInfo, ...props}: Props) => {
    const {t, i18n} = useTranslation()
    const {t: plan} = useTranslation(undefined, {keyPrefix: 'event.competition.setup.plan'})
    const rounds = formContext.watch('rounds')
    const current = rounds[roundIndex]
    const next = rounds[roundIndex + 1]
    const match = current.matches[fieldInfo.index]
    const targets = destinations(next?.matches ?? [])
    const paths = new Map<number, number[]>()
    props.outcomes.forEach((seed, i) => {
        const indices = targets.get(seed)
        if (indices?.length === 1) paths.set(indices[0], [...(paths.get(indices[0]) ?? []), i + 1])
    })
    const destination = (seed: number) => {
        const indices = targets.get(seed)
        if (!indices) return next?.matches.length ? plan('out') : plan('ranking')
        if (indices.length > 1) return plan('duplicate')
        const index = indices[0]
        const target = next.matches[index]
        const name = target.name?.trim() || plan('heatNumber', {number: target.executionOrder})
        return next.name && next.name !== name ? `${next.name} · ${name}` : name
    }
    const {fields: participantFields} = useFieldArray({
        control: formContext.control,
        name: `rounds.${roundIndex}.matches.${fieldInfo.index}.participants`,
    })

    const watchParticipants = formContext.watch(
        `rounds.${roundIndex}.matches.${fieldInfo.index}.participants`,
    )

    const controlledParticipantFields = participantFields.map((field, index) => ({
        ...field,
        ...watchParticipants?.[index],
    }))

    const executionOrderOptions = formContext
        .getValues(`rounds.${roundIndex}.matches`)
        .map((_, index) => ({
            id: index + 1,
            label: index + 1,
        }))

    const watchTeams = formContext.watch(`rounds.${roundIndex}.matches.${fieldInfo.index}.teams`)

    return (
        <Card
            variant="outlined"
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                minWidth: 0,
                boxShadow: 'none',
                p: 2,
                boxSizing: 'border-box',
            }}>
            <Typography fontWeight={700} sx={{overflowWrap: 'anywhere'}}>
                {match?.name?.trim() || plan('heatNumber', {number: match?.executionOrder})}
            </Typography>
            {watchTeams === '1' && !current.required && (
                <Typography variant="body2" color="text.secondary">
                    {plan('bye')}
                </Typography>
            )}
            {watchParticipants.length > 0 && (
                <>
                    <Box>
                        <Typography variant="body2" color="text.secondary">
                            {t('event.competition.setup.match.participants')}
                        </Typography>
                        <CompetitionSetupParticipants
                            fieldInfo={fieldInfo}
                            roundIndex={roundIndex}
                            controlledParticipantFields={controlledParticipantFields}
                            useDefaultSeeding={props.useDefaultSeeding}
                            updatePlaces={props.participantFunctions.updatePlaces}
                        />
                    </Box>
                    <Divider />
                </>
            )}
            <FormInputText
                name={`rounds.${roundIndex}.matches.${fieldInfo.index}.name`}
                label={t('event.competition.setup.match.name')}
            />
            <FormInputSelect
                slotProps={{select: {readOnly: current.updatable === false}}}
                name={`rounds.${roundIndex}.matches.${fieldInfo.index}.executionOrder`}
                label={t('event.competition.setup.match.executionOrder')}
                options={executionOrderOptions}
                required
                transform={{
                    output: value => Number(value.target.value),
                }}
            />
            {props.useStartTimeOffsets && (
                <FormInputSeconds
                    name={`rounds.${roundIndex}.matches.${fieldInfo.index}.startTimeOffset`}
                    label={t('event.competition.setup.startTimeOffset.startTimeOffset')}
                    transform={{
                        output: value =>
                            value.target.value !== '' ? Number(value.target.value) : undefined,
                    }}
                />
            )}
            <FormInputText
                name={`rounds.${roundIndex}.matches.${fieldInfo.index}.teams`}
                label={t('event.competition.setup.match.teams.teams')}
                onChange={v => {
                    onTeamsChanged(
                        roundIndex,
                        Number(v.target.value),
                        props.useDefaultSeeding,
                        props.participantFunctions,
                        props.teamCounts,
                        () => {
                            // Only CUSTOM requires defined team counts - other options stay selected
                            if (
                                formContext.getValues(`rounds.${roundIndex}.placesOption`) ===
                                'CUSTOM'
                            ) {
                                formContext.setValue(
                                    `rounds.${roundIndex}.placesOption`,
                                    'ASCENDING',
                                )
                            }
                        },
                    )
                }}
                rules={{
                    min: {
                        value: 1,
                        message: t('common.form.number.invalid.minOrUndefined', {min: 1}),
                    },
                }}
                placeholder={t('event.competition.setup.match.teams.unlimited')}
            />
            {watchTeams === '' && <Typography variant="body2">{plan('unlimited')}</Typography>}
            {paths.size > 0 && (
                <Box component="figure" sx={{m: 0, mb: 1}}>
                    <Typography component="figcaption" variant="caption" color="text.secondary">
                        {t('prepCheck.path')}
                    </Typography>
                    {[...paths].map(([index, places]) => (
                        <Box
                            key={index}
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(0,1fr) 32px minmax(0,1.4fr)',
                                alignItems: 'center',
                                my: 0.75,
                                overflowWrap: 'anywhere',
                                fontSize: '0.875rem',
                            }}>
                            <Box sx={{bgcolor: 'canvas', p: 1, borderRadius: 1}}>
                                {places
                                    .map(p =>
                                        i18n.language.startsWith('en')
                                            ? formatPlaceOrdinal(p)
                                            : p + '.',
                                    )
                                    .join(' · ')}
                            </Box>
                            <Box
                                component="svg"
                                viewBox="0 0 32 20"
                                sx={{width: 32, color: 'primaryText'}}
                                aria-hidden="true">
                                <path
                                    d="M0 10 H29 M22 4 L29 10 L22 16"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    fill="none"
                                />
                            </Box>
                            <Box
                                sx={{
                                    p: 1,
                                    border: 1,
                                    borderColor: 'primary.main',
                                    borderRadius: 1,
                                    fontWeight: 600,
                                }}>
                                {destination(props.outcomes[places[0] - 1])}
                            </Box>
                        </Box>
                    ))}
                </Box>
            )}
            {props.outcomes.length > 0 && (
                <TableContainer sx={{maxHeight: 224}}>
                    <Table
                        size="small"
                        stickyHeader
                        sx={{'& .MuiTableCell-root': {px: 0.75, overflowWrap: 'anywhere'}}}>
                        <TableHead>
                            <TableRow>
                                <TableCell>{plan('finish')}</TableCell>
                                <TableCell>
                                    {t('event.competition.setup.match.outcome.outcome')}
                                </TableCell>
                                <TableCell>{plan('then')}</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {props.outcomes.map((seed, i) => (
                                <TableRow key={seed}>
                                    <TableCell>
                                        {i18n.language.startsWith('en')
                                            ? formatPlaceOrdinal(i + 1)
                                            : `${i + 1}.`}
                                    </TableCell>
                                    <TableCell>#{seed}</TableCell>
                                    <TableCell sx={{fontWeight: targets.has(seed) ? 700 : 400}}>
                                        {destination(seed)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Card>
    )
}

export default CompetitionSetupMatch
