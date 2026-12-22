import {useRef, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Radio,
    RadioGroup,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {FormContainer, useForm} from 'react-hook-form-mui'
import {useNavigate} from '@tanstack/react-router'
import BaseDialog from '@components/BaseDialog'
import SelectionMenu from '@components/SelectionMenu'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext'
import {addCompetition, updateCompetitionSetup} from '@api/sdk.gen'
import type {CompetitionTemplateDto} from '@api/types.gen'
import {runRequest, isRequestNetworkError} from '@utils/request'
import {useFeedback} from '@utils/hooks'
import {useFormatMoney} from '@utils/money'
import {
    competitionFormDefaultValues,
    competitionLabelName,
    feeReviewLine,
    mapCompetitionFormToCompetitionPropertiesRequest,
    mapCompetitionPropertiesToCompetitionForm,
    type CompetitionForm,
} from './common'
import {CompetitionPropertiesFormInputs} from './CompetitionPropertiesFormInputs'
import {racePlan, type RaceFormat} from './setup/racePlan'
import {knockoutSize} from './setup/roundPreview'
import {mapFormToCompetitionSetupDto} from './setup/common'

const counts = [
    ['countMales', 'male'],
    ['countFemales', 'female'],
    ['countNonBinary', 'nonBinary'],
    ['countMixed', 'mixed'],
] as const
const steps = ['basics', 'crew', 'options', 'format', 'review'] as const
const fields: Record<(typeof steps)[number], (keyof CompetitionForm)[]> = {
    basics: [
        'identifier',
        'name',
        'shortName',
        'description',
        'competitionCategory',
        'distanceMeters',
    ],
    crew: ['namedParticipants'],
    options: ['fees', 'materialTypes', 'paceReference'],
    format: ['setupTemplate'],
    review: [],
}
const formats = ['final', 'qualifying', 'knockout', 'template', 'later'] as const

type Props = {
    eventId: string
    templates: CompetitionTemplateDto[]
    closeDialog: () => void
    reloadData: () => void
}

export default function CompetitionWizard({eventId, templates, closeDialog, reloadData}: Props) {
    const {t} = useTranslation()
    const {t: w} = useTranslation(undefined, {keyPrefix: 'event.competition.setup.wizard'})
    const form = useForm<CompetitionForm>({
        defaultValues: {
            ...competitionFormDefaultValues,
            namedParticipants: [
                {
                    namedParticipant: null,
                    countMales: '0',
                    countFemales: '0',
                    countNonBinary: '0',
                    countMixed: '0',
                },
            ],
        },
    })
    const data = form.watch()
    const {isDirty} = form.formState
    const confirm = useConfirmation()
    const feedback = useFeedback()
    const formatMoney = useFormatMoney()
    const navigate = useNavigate()
    const [index, setIndex] = useState(0)
    const step = steps[index]
    const [format, setFormat] = useState<RaceFormat>('later')
    const [finalists, setFinalists] = useState('6')
    const [teams, setTeams] = useState('8')
    const [third, setThird] = useState(false)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const sending = useRef(false)
    const [created, setCreated] = useState<string>()
    const content = useRef<HTMLDivElement>(null)
    const knockout = format === 'knockout'
    const size = Number(knockout ? teams : finalists)
    const rounds = racePlan(format, size, third, t)
    const byes = knockout ? knockoutSize(size)?.byes : 0
    const needsSize = knockout || format === 'qualifying'
    const invalid = needsSize && !rounds.length
    const changeStep = (i: number) => {
        setError('')
        setIndex(i)
        content.current?.scrollTo(0, 0)
        content.current?.focus()
    }
    const discard = () => {
        if (sending.current) return
        if (created) {
            reloadData()
            closeDialog()
            return
        }
        if (!isDirty && format === 'later' && !data.identifier && !data.name) {
            closeDialog()
            return
        }
        confirm.confirmAction(closeDialog, {
            title: t('entity.discard.title'),
            content: t('entity.discard.content'),
            okText: t('entity.discard.ok'),
            cancelText: t('entity.discard.keep'),
            destructive: true,
        })
    }
    const save = async () => {
        let competitionId = created
        if (!competitionId) {
            const body = mapCompetitionFormToCompetitionPropertiesRequest(
                {...data, setupTemplate: format === 'template' ? data.setupTemplate : null},
                false,
            )
            const result = await runRequest(undefined, () =>
                addCompetition({path: {eventId}, body}),
            )
            if (!result.data || result.error) {
                setError(
                    isRequestNetworkError(result.error) ? t('common.error.network') : w('failed'),
                )
                return
            }
            competitionId = result.data
            setCreated(competitionId)
        }
        if (rounds.length) {
            const path = {eventId, competitionId}
            const result = await runRequest(undefined, () =>
                updateCompetitionSetup({path, body: mapFormToCompetitionSetupDto({rounds})}),
            )
            if (result.error !== undefined) {
                setError(w('partial'))
                return
            }
        }
        reloadData()
        closeDialog()
        feedback.success(t('entity.add.success', {entity: t('event.competition.competition')}))
        void navigate({
            to: '/event/$eventId/competition/$competitionId',
            params: {eventId, competitionId},
            search: {tab: 'setup'},
        })
    }
    const advance = async () => {
        if (sending.current) return
        sending.current = true
        setBusy(true)
        setError('')
        try {
            if (step === 'review') {
                await save()
                return
            }
            if (step === 'format' && invalid) return
            if (step === 'format' && format === 'template' && !data.setupTemplate) {
                setError(w('needTemplate'))
                return
            }
            if (
                (step === 'format' && format !== 'template') ||
                (await form.trigger(fields[step], {shouldFocus: true}))
            )
                changeStep(index + 1)
        } finally {
            sending.current = false
            setBusy(false)
        }
    }
    const template = async (id: string) => {
        const selected = templates.find(item => item.id === id)
        if (!selected) return
        const apply = () => {
            form.reset(
                mapCompetitionPropertiesToCompetitionForm(
                    selected.properties,
                    t('decimal.point'),
                    selected.setupTemplate,
                ),
            )
            setFormat(selected.setupTemplate ? 'template' : 'later')
        }
        if (isDirty || data.name)
            confirm.confirmAction(apply, {title: w('replace'), content: w('replaceHint')})
        else apply()
    }
    const preview = rounds.length > 0 && (
        <Box sx={{bgcolor: 'action.hover', borderRadius: 1, p: 2}} aria-live="polite">
            {rounds.map((round, i) => (
                <Box key={i} sx={{display: 'flex', gap: 1, alignItems: 'baseline', py: 0.5}}>
                    <Typography color="primary" fontWeight={700}>
                        {i + 1}.
                    </Typography>
                    <Typography fontWeight={600} sx={{flex: 1}}>
                        {round.name}
                    </Typography>
                    <Typography variant="body2">
                        {t('event.competition.setup.plan.matches', {count: round.matches.length})}
                    </Typography>
                </Box>
            ))}
            {!!byes && (
                <Typography variant="body2">
                    {t('event.competition.setup.plan.byes', {count: byes})}
                </Typography>
            )}
            {format === 'qualifying' && (
                <Typography variant="body2">{w('advance', {count: size})}</Typography>
            )}
            {knockout && third && (
                <Typography variant="body2">
                    {t('event.competition.setup.tournamentTree.includeMatchForThirdPlace')}
                </Typography>
            )}
        </Box>
    )
    return (
        <BaseDialog open onClose={discard} maxWidth="sm">
            <DialogTitle>{w('title')}</DialogTitle>
            <Box sx={{px: 3, pb: 2, display: 'flex', gap: 0.75}}>
                {steps.map((key, i) => (
                    <Button
                        key={key}
                        type="button"
                        disabled={busy || !!created || i >= index}
                        aria-current={i === index ? 'step' : undefined}
                        aria-label={w(key)}
                        onClick={() => changeStep(i)}
                        sx={{
                            minWidth: 0,
                            flex: 1,
                            p: 0.5,
                            borderRadius: 0,
                            borderBottom: 3,
                            borderColor: i <= index ? 'primary.main' : 'divider',
                            textTransform: 'none',
                            '&.Mui-disabled': {
                                color: i === index ? 'text.primary' : 'text.secondary',
                            },
                        }}>
                        <Box component="span" sx={{display: {xs: 'none', sm: 'inline'}}}>
                            {w(key)}
                        </Box>
                        <Box component="span" sx={{display: {xs: 'inline', sm: 'none'}}}>
                            {i + 1}
                        </Box>
                    </Button>
                ))}
            </Box>
            <FormContainer
                formContext={form}
                FormProps={{style: {display: 'contents'}}}
                handleSubmit={e => {
                    e.preventDefault()
                    void advance()
                }}>
                <DialogContent ref={content} tabIndex={-1} dividers sx={{outline: 'none'}}>
                    <Stack spacing={2}>
                        <Box aria-live="polite">
                            <Typography variant="h3">{w(`${step}Title`)}</Typography>
                            <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
                                {w(`${step}Hint`)}
                            </Typography>
                        </Box>
                        {error && <Alert severity="error">{error}</Alert>}
                        {step === 'basics' && (
                            <Typography variant="body2">
                                {w(templates.length ? 'reuseHint' : 'newHint')}
                            </Typography>
                        )}
                        {step === 'basics' && templates.length > 0 && (
                            <Box>
                                <SelectionMenu
                                    keyLabel="wizard-competition-template"
                                    buttonContent={t('event.competition.template.select')}
                                    items={templates.map(v => ({
                                        id: v.id,
                                        label: competitionLabelName(
                                            v.properties.identifier,
                                            v.properties.name,
                                        ),
                                    }))}
                                    onSelectItem={template}
                                />
                            </Box>
                        )}
                        {step === 'format' && (
                            <>
                                <RadioGroup
                                    value={format}
                                    onChange={e => {
                                        setError('')
                                        setFormat(e.target.value as RaceFormat)
                                    }}
                                    aria-label={w('format')}>
                                    {formats.map(key => (
                                        <FormControlLabel
                                            value={key}
                                            key={key}
                                            control={<Radio />}
                                            sx={{
                                                mx: 0,
                                                py: 0.75,
                                                pr: 1,
                                                borderLeft: 3,
                                                borderColor:
                                                    format === key ? 'primary.main' : 'transparent',
                                                bgcolor:
                                                    format === key ? 'action.selected' : undefined,
                                            }}
                                            label={
                                                <>
                                                    <Typography component="span" fontWeight={600}>
                                                        {w(key)}
                                                    </Typography>
                                                    <Typography
                                                        component="span"
                                                        display="block"
                                                        color="text.secondary"
                                                        variant="body2">
                                                        {w(`${key}Hint`)}
                                                    </Typography>
                                                </>
                                            }
                                        />
                                    ))}
                                </RadioGroup>
                                {needsSize && (
                                    <TextField
                                        label={knockout ? w('teams') : w('finalists')}
                                        type="number"
                                        value={knockout ? teams : finalists}
                                        onChange={e =>
                                            (knockout ? setTeams : setFinalists)(e.target.value)
                                        }
                                        error={invalid}
                                        helperText={
                                            invalid
                                                ? w('range', {min: knockout ? 3 : 2})
                                                : undefined
                                        }
                                    />
                                )}
                                {knockout && (
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={third}
                                                onChange={e => setThird(e.target.checked)}
                                            />
                                        }
                                        label={t(
                                            'event.competition.setup.tournamentTree.includeMatchForThirdPlace',
                                        )}
                                    />
                                )}
                                {preview}
                            </>
                        )}
                        <CompetitionPropertiesFormInputs
                            step={step}
                            templateSelected={format === 'template'}
                            formContext={form}
                            eventId={eventId}
                            isChallengeEvent={false}
                        />
                        {step === 'review' && (
                            <>
                                <Typography variant="h3">
                                    {competitionLabelName(data.identifier, data.name)}{' '}
                                    {data.distanceMeters && ` · ${data.distanceMeters} m`}
                                </Typography>
                                {data.namedParticipants.map((row, i) => (
                                    <Typography key={i}>
                                        {row.namedParticipant?.label} ·{' '}
                                        {counts
                                            .filter(([key]) => Number(row[key]) > 0)
                                            .map(
                                                ([key, gender]) =>
                                                    t(`event.competition.gender.${gender}`) +
                                                    ' × ' +
                                                    row[key],
                                            )
                                            .join(', ')}
                                    </Typography>
                                ))}
                                <Typography>
                                    {[
                                        data.checkInOutRequired && w('checkIn'),
                                        data.lateRegistrationAllowed &&
                                            t('event.competition.lateRegistrationAllowed'),
                                        data.ratingCategoryRequired &&
                                            t('event.competition.ratingCategoryRequired'),
                                        ...data.fees.map(f =>
                                            feeReviewLine(
                                                {
                                                    label: f.fee?.label,
                                                    amount: f.amount,
                                                    lateAmount: f.lateAmount,
                                                },
                                                formatMoney,
                                                amount =>
                                                    t('event.competition.fee.asLate', {amount}),
                                            ),
                                        ),
                                        ...data.materialTypes.map(
                                            m => m.count + ' × ' + m.materialType?.label,
                                        ),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ') || w('noOptions')}
                                </Typography>
                                <Typography fontWeight={600}>
                                    {format === 'template' ? data.setupTemplate?.label : w(format)}
                                </Typography>
                                {preview}
                            </>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions sx={{flexWrap: 'wrap', rowGap: 1}}>
                    <Button disabled={busy} onClick={discard}>
                        {created ? t('common.close') : t('common.cancel')}
                    </Button>
                    <Box sx={{flex: 1}} />
                    {index > 0 && !created && (
                        <Button disabled={busy} onClick={() => changeStep(index - 1)}>
                            {w('back')}
                        </Button>
                    )}
                    <Button
                        variant="contained"
                        type="submit"
                        disabled={busy || (step === 'format' && invalid)}>
                        {created ? w('retry') : step === 'review' ? w('create') : w('next')}
                    </Button>
                </DialogActions>
            </FormContainer>
        </BaseDialog>
    )
}
