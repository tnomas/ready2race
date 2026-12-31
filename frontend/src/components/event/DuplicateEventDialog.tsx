import BaseDialog from '@components/BaseDialog'
import {TextLink} from '@components/ui'
import {useState, useCallback, useRef} from 'react'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    Collapse,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    FormHelperText,
    Radio,
    RadioGroup,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {duplicateEvent} from '@api/sdk.gen.ts'
import {EventCopyPart, EventDto} from '@api/types.gen.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useFeedback} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext'
import {updateStaffGlobal} from '@authorization/privileges.ts'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'
import {
    applyPurpose,
    canDuplicate,
    COPY_PARTS,
    copiesRegistrations,
    defaultPurpose,
    DuplicateDates,
    duplicateEventRequest,
    DuplicateEventForm,
    DuplicatePurpose,
    effectiveParts,
    partBlock,
    previewDates,
    PreviewKey,
    sameWeekdayNextYear,
    suggestedName,
    todayIso,
    upcomingEdition,
    togglePart,
    yearsToCheck,
} from './duplicateEventLogic.ts'

const PURPOSES: DuplicatePurpose[] = ['nextYear', 'rehearsal', 'custom']

const PURPOSE_TEXT = {
    nextYear: {
        label: 'duplicateEvent.purpose.nextYear.label',
        hint: 'duplicateEvent.purpose.nextYear.hint',
    },
    rehearsal: {
        label: 'duplicateEvent.purpose.rehearsal.label',
        hint: 'duplicateEvent.purpose.rehearsal.hint',
    },
    custom: {
        label: 'duplicateEvent.purpose.custom.label',
        hint: 'duplicateEvent.purpose.custom.hint',
    },
} as const satisfies Record<DuplicatePurpose, unknown>

const PART_TEXT = {
    DAYS: {label: 'duplicateEvent.part.DAYS.label', hint: 'duplicateEvent.part.DAYS.hint'},
    COMPETITIONS: {
        label: 'duplicateEvent.part.COMPETITIONS.label',
        hint: 'duplicateEvent.part.COMPETITIONS.hint',
    },
    SCHEDULE: {
        label: 'duplicateEvent.part.SCHEDULE.label',
        hint: 'duplicateEvent.part.SCHEDULE.hint',
    },
    TIMING: {label: 'duplicateEvent.part.TIMING.label', hint: 'duplicateEvent.part.TIMING.hint'},
    BOARDS: {label: 'duplicateEvent.part.BOARDS.label', hint: 'duplicateEvent.part.BOARDS.hint'},
    STREAM: {label: 'duplicateEvent.part.STREAM.label', hint: 'duplicateEvent.part.STREAM.hint'},
    TASKS: {label: 'duplicateEvent.part.TASKS.label', hint: 'duplicateEvent.part.TASKS.hint'},
    SHIFTS: {label: 'duplicateEvent.part.SHIFTS.label', hint: 'duplicateEvent.part.SHIFTS.hint'},
    MATERIAL: {
        label: 'duplicateEvent.part.MATERIAL.label',
        hint: 'duplicateEvent.part.MATERIAL.hint',
    },
    DOCUMENTS: {
        label: 'duplicateEvent.part.DOCUMENTS.label',
        hint: 'duplicateEvent.part.DOCUMENTS.hint',
    },
    TEAM: {label: 'duplicateEvent.part.TEAM.label', hint: 'duplicateEvent.part.TEAM.hint'},
} as const satisfies Record<EventCopyPart, unknown>

const PREVIEW_TEXT = {
    firstDay: 'duplicateEvent.preview.firstDay',
    lastDay: 'duplicateEvent.preview.lastDay',
    registrationFrom: 'duplicateEvent.preview.registrationFrom',
    registrationTo: 'duplicateEvent.preview.registrationTo',
    lateRegistrationTo: 'duplicateEvent.preview.lateRegistrationTo',
    paymentDueBy: 'duplicateEvent.preview.paymentDueBy',
    latePaymentDueBy: 'duplicateEvent.preview.latePaymentDueBy',
} as const satisfies Record<PreviewKey, unknown>

const BLOCK_TEXT = {
    dates: 'duplicateEvent.blocked.dates',
    team: 'duplicateEvent.blocked.team',
} as const

/** Ein Tag (`YYYY-MM-DD`) mit Wochentag, in der Sprache der Oberfläche. */
const dayWithWeekday = (day: string, locale: string): string =>
    new Date(`${day}T00:00:00`).toLocaleDateString(locale, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })

/**
 * „Veranstaltung duplizieren“ (ADR-0135, ADR-0141): erst die Frage, wofür die Kopie ist, dann Name
 * und Termine; was im Einzelnen mitkommt, lässt sich aufklappen. Der Server kopiert; danach öffnet
 * sich die Startseite der Kopie.
 */
export const DuplicateEventDialog = ({
    source,
    onClose,
}: {
    source: EventDto
    onClose: () => void
}) => {
    const {t, i18n} = useTranslation()
    const navigate = useNavigate()
    const feedback = useFeedback()
    const user = useUser()
    const context = {mayAssignTeam: user.checkPrivilege(updateStaffGlobal)}
    const labels = {
        copy: (name: string) => t('duplicateEvent.copyName', {name}),
        test: (name: string) => t('duplicateEvent.testName', {name}),
    }

    const [purpose, setPurpose] = useState<DuplicatePurpose>(() => defaultPurpose(source))
    // Eigene Eingaben bleiben beim Wechsel zum Vorschlag im Dialog erhalten.
    const [draft, setDraft] = useState<DuplicateEventForm>(() => ({
        ...applyPurpose(purpose, source, context),
        name: '',
    }))
    const [automatic, setAutomatic] = useState(true)
    const suggestion = suggestedName(source, draft, labels)
    const form = automatic ? {...draft, name: suggestion} : draft
    const [details, setDetails] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<'network' | 'team' | 'copy' | null>(null)

    const summary = useRef<HTMLDivElement>(null)
    const focusError = useCallback((node: HTMLElement | null) => node?.focus(), [])
    const change = (patch: Partial<DuplicateEventForm>) => setDraft(old => ({...old, ...patch}))

    const choosePurpose = (next: DuplicatePurpose) => {
        setPurpose(next)
        change(applyPurpose(next, source, context))
        if (next === 'custom') setDetails(true)
    }

    const submit = async () => {
        setError(null)
        const request = duplicateEventRequest(form, context)
        const {data, error} = await runRequest(setBusy, () =>
            duplicateEvent({path: {eventId: source.id}, body: request}),
        )
        if (isRequestNetworkError(error)) setError('network')
        else if (error || data === undefined) {
            // Nur bei Berechtigungs- oder Rollenkonflikten eine Änderung am Team anbieten.
            setError(
                request.parts?.includes('TEAM') &&
                    (error?.status.value === 403 || error?.status.value === 409)
                    ? 'team'
                    : 'copy',
            )
        } else {
            onClose()
            feedback.success(t('duplicateEvent.success', {name: form.name.trim()}))
            // Auf die Startseite der Kopie: Dort steht, was sie mitgebracht hat und was noch fehlt.
            void navigate({to: '/event/$eventId', params: {eventId: data}})
        }
    }

    const sourceDays = formatEventDateRange(
        source.firstEventDay,
        source.lastEventDay,
        i18n.language,
    )
    const nextYearDay = source.firstEventDay ? sameWeekdayNextYear(source.firstEventDay) : null
    const today = todayIso()
    const upcoming = source.firstEventDay ? upcomingEdition(source.firstEventDay, today) : null
    const quickDays: {label: string; day: string}[] = source.firstEventDay
        ? [
              ...(upcoming
                  ? [
                        {
                            label: t('duplicateEvent.quick.upcoming', {
                                date: dayWithWeekday(upcoming, i18n.language),
                            }),
                            day: upcoming,
                        },
                    ]
                  : []),
              ...(nextYearDay
                  ? [
                        {
                            label: t('duplicateEvent.quick.nextYear', {
                                date: dayWithWeekday(nextYearDay, i18n.language),
                            }),
                            day: nextYearDay,
                        },
                    ]
                  : []),
              {label: t('duplicateEvent.quick.today'), day: today},
              {label: t('duplicateEvent.quick.same'), day: source.firstEventDay},
          ]
        : []

    const preview = previewDates(source, form, context)
    const checkYears = yearsToCheck(source, form)
    const chosen = effectiveParts(form, context)
    const withRegistrations = copiesRegistrations(form, context)
    const included = [
        t('duplicateEvent.always'),
        ...chosen.map(part => t(PART_TEXT[part].label)),
        ...(withRegistrations ? [t('duplicateEvent.registrations')] : []),
    ]
    const excluded = [
        ...COPY_PARTS.filter(part => !chosen.includes(part)).map(part => t(PART_TEXT[part].label)),
        ...(withRegistrations ? [] : [t('duplicateEvent.registrations')]),
        t('duplicateEvent.never'),
    ]

    return (
        <BaseDialog
            noTopRightClose
            open
            fullWidth
            maxWidth="sm"
            onClose={() => {
                if (!busy) onClose()
            }}
            aria-labelledby="duplicate-event-title">
            <DialogTitle id="duplicate-event-title" sx={{px: {xs: 2, sm: 3}, py: {xs: 1.5, sm: 2}}}>
                {t('duplicateEvent.title')}
            </DialogTitle>
            <DialogContent dividers sx={{px: {xs: 2, sm: 3}}}>
                <Stack spacing={2} sx={{overflowWrap: 'anywhere'}}>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{overflowWrap: 'anywhere'}}>
                        {t('duplicateEvent.intro', {name: source.name})}{' '}
                        <TextLink
                            to="/help/$topic"
                            params={{topic: form.test ? 'test-event' : 'reuse-event'}}
                            target="_blank"
                            rel="noopener noreferrer"
                            variant="body2">
                            {t('duplicateEvent.guide')}
                        </TextLink>
                    </Typography>

                    <div>
                        <Typography variant="subtitle2" id="duplicate-event-purpose">
                            {t('duplicateEvent.purposeTitle')}
                        </Typography>
                        <RadioGroup
                            aria-labelledby="duplicate-event-purpose"
                            aria-describedby="duplicate-purpose-description"
                            sx={{
                                display: 'grid',
                                gridTemplateColumns:
                                    'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))',
                                gap: 0.75,
                                mt: 0.75,
                            }}
                            value={purpose}
                            onChange={(_, value) => choosePurpose(value as DuplicatePurpose)}>
                            {PURPOSES.map(option => (
                                <FormControlLabel
                                    key={option}
                                    value={option}
                                    sx={{
                                        m: 0,
                                        pr: 1,
                                        minHeight: 44,
                                        minWidth: 0,
                                        border: 1,
                                        borderRadius: 1,
                                        borderColor:
                                            purpose === option ? 'primary.main' : 'divider',
                                        bgcolor:
                                            purpose === option
                                                ? 'action.selected'
                                                : 'background.paper',
                                        '&:hover': {bgcolor: 'action.hover'},
                                    }}
                                    control={<Radio size="small" />}
                                    label={
                                        <Typography
                                            component="span"
                                            variant="body2"
                                            fontWeight={purpose === option ? 600 : 400}>
                                            {t(PURPOSE_TEXT[option].label)}
                                        </Typography>
                                    }
                                />
                            ))}
                        </RadioGroup>
                        <Typography
                            id="duplicate-purpose-description"
                            role="status"
                            variant="body2"
                            color="text.secondary"
                            sx={{mt: 1}}>
                            {t(PURPOSE_TEXT[purpose].hint)}
                        </Typography>
                    </div>

                    <Box>
                        <TextField
                            label={t('duplicateEvent.name')}
                            value={form.name}
                            required
                            fullWidth
                            onChange={e => {
                                setAutomatic(false)
                                change({name: e.target.value})
                            }}
                        />
                        {(!automatic || draft.name.trim()) && (
                            <Button
                                type="button"
                                disabled={busy}
                                onClick={() => setAutomatic(value => !value)}
                                sx={{
                                    minHeight: 44,
                                    maxWidth: '100%',
                                    textAlign: 'left',
                                    justifyContent: 'flex-start',
                                    whiteSpace: 'normal',
                                    overflowWrap: 'anywhere',
                                    textTransform: 'none',
                                }}>
                                {automatic
                                    ? t('duplicateEvent.restoreName', {name: draft.name})
                                    : t('duplicateEvent.useSuggestion', {name: suggestion})}
                            </Button>
                        )}
                    </Box>

                    <div>
                        <Typography variant="subtitle2" id="duplicate-event-dates">
                            {t('duplicateEvent.datesTitle')}
                        </Typography>
                        <RadioGroup
                            aria-labelledby="duplicate-event-dates"
                            sx={{
                                display: 'grid',
                                gridTemplateColumns:
                                    'repeat(auto-fit, minmax(min(100%, 15rem), 1fr))',
                            }}
                            value={form.dates}
                            onChange={(_, value) => change({dates: value as DuplicateDates})}>
                            <FormControlLabel
                                value="SHIFT"
                                sx={{m: 0, minHeight: 44}}
                                control={<Radio />}
                                label={t('duplicateEvent.dates.shift')}
                            />
                            <FormControlLabel
                                value="NONE"
                                sx={{m: 0, minHeight: 44}}
                                control={<Radio />}
                                label={t('duplicateEvent.dates.none')}
                            />
                        </RadioGroup>
                        {form.dates === 'NONE' && (
                            <FormHelperText sx={{ml: 0}}>
                                {t('duplicateEvent.dates.noneHint')}
                            </FormHelperText>
                        )}
                    </div>

                    {form.dates === 'SHIFT' && (
                        <Stack spacing={1.5}>
                            <TextField
                                label={t('duplicateEvent.firstDay')}
                                type="date"
                                value={form.firstDay}
                                disabled={!source.firstEventDay}
                                fullWidth
                                slotProps={{inputLabel: {shrink: true}}}
                                helperText={
                                    source.firstEventDay && !form.firstDay
                                        ? t('duplicateEvent.keepDates')
                                        : sourceDays
                                          ? t('duplicateEvent.firstDayHint', {date: sourceDays})
                                          : t('duplicateEvent.firstDayNone')
                                }
                                onChange={e => change({firstDay: e.target.value})}
                            />
                            {quickDays.length > 0 && (
                                <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 1}}>
                                    {quickDays.map(quick => (
                                        <Chip
                                            key={quick.label}
                                            aria-pressed={form.firstDay === quick.day}
                                            label={quick.label}
                                            sx={{
                                                minHeight: 44,
                                                height: 'auto',
                                                maxWidth: '100%',
                                                '& .MuiChip-label': {
                                                    whiteSpace: 'normal',
                                                    overflowWrap: 'anywhere',
                                                },
                                            }}
                                            clickable
                                            color={
                                                form.firstDay === quick.day ? 'primary' : 'default'
                                            }
                                            variant={
                                                form.firstDay === quick.day ? 'filled' : 'outlined'
                                            }
                                            onClick={() => change({firstDay: quick.day})}
                                        />
                                    ))}
                                </Box>
                            )}
                            {preview.length > 0 && (
                                <div>
                                    <Typography variant="subtitle2">
                                        {t('duplicateEvent.previewTitle')}
                                    </Typography>
                                    <Box
                                        component="dl"
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns: {
                                                xs: 'minmax(0,1fr)',
                                                sm: 'auto minmax(0,1fr)',
                                            },
                                            '& dd:not(:last-child)': {mb: {xs: 1, sm: 0}},
                                            columnGap: 2,
                                            rowGap: 0.25,
                                            m: 0,
                                            mt: 0.5,
                                        }}>
                                        {preview.map(entry => (
                                            <Box key={entry.key} sx={{display: 'contents'}}>
                                                <Typography
                                                    component="dt"
                                                    variant="body2"
                                                    color="text.secondary">
                                                    {t(PREVIEW_TEXT[entry.key])}
                                                </Typography>
                                                <Typography
                                                    component="dd"
                                                    variant="body2"
                                                    sx={{m: 0}}
                                                    color={
                                                        entry.past ? 'warning.main' : 'text.primary'
                                                    }>
                                                    {dayWithWeekday(entry.day, i18n.language)}
                                                    {entry.past &&
                                                        ` – ${t('duplicateEvent.previewPast')}`}
                                                </Typography>
                                            </Box>
                                        ))}
                                    </Box>
                                </div>
                            )}
                            {/* Wer das Datum der Quelle stehen lässt, bekommt eine Kopie in der Vergangenheit:
                                Meldezeitraum und Zeitplan liegen dann schon hinter ihm. */}
                            {preview.some(entry => entry.past) && (
                                <Alert severity={'warning'}>{t('duplicateEvent.pastDay')}</Alert>
                            )}
                        </Stack>
                    )}

                    {checkYears.length > 0 && (
                        <Alert severity="info">
                            {t('duplicateEvent.descriptionYears', {years: checkYears.join(', ')})}
                        </Alert>
                    )}
                    {form.test && <Alert severity="info">{t('testEvent.createHint')}</Alert>}

                    <div>
                        <Button
                            size="small"
                            aria-expanded={details}
                            aria-controls="duplicate-event-details"
                            endIcon={details ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                            onClick={() => setDetails(open => !open)}
                            sx={{ml: -0.5, minHeight: 44, textAlign: 'left'}}>
                            {t('duplicateEvent.detailsToggle')}
                        </Button>
                        <Collapse in={details} id="duplicate-event-details">
                            <Stack spacing={0.5} sx={{pt: 1}}>
                                <FormControlLabel
                                    sx={{m: 0, minHeight: 44}}
                                    control={
                                        <Switch
                                            checked={form.test}
                                            onChange={(_, test) => change({test})}
                                        />
                                    }
                                    label={t('duplicateEvent.asTest')}
                                />
                                <PartRow
                                    label={t('duplicateEvent.withRegistrations')}
                                    hint={t(
                                        !form.test
                                            ? 'duplicateEvent.withRegistrationsHint'
                                            : chosen.includes('COMPETITIONS')
                                              ? 'duplicateEvent.withRegistrationsTestHint'
                                              : 'duplicateEvent.registrationsNeedCompetitions',
                                    )}
                                    checked={withRegistrations}
                                    disabled={!form.test || !chosen.includes('COMPETITIONS')}
                                    onChange={withRegistrations => change({withRegistrations})}
                                />
                                {COPY_PARTS.map(part => {
                                    const block = partBlock(part, form.dates, context)
                                    return (
                                        <PartRow
                                            key={part}
                                            label={t(PART_TEXT[part].label)}
                                            hint={t(
                                                block ? BLOCK_TEXT[block] : PART_TEXT[part].hint,
                                            )}
                                            checked={chosen.includes(part)}
                                            disabled={block !== null}
                                            onChange={on =>
                                                change({parts: togglePart(form.parts, part, on)})
                                            }
                                        />
                                    )
                                })}
                            </Stack>
                        </Collapse>
                    </div>

                    <Box
                        ref={summary}
                        tabIndex={-1}
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: {xs: '1fr', sm: '1fr 1fr'},
                            gap: {xs: 1, sm: 2},
                        }}>
                        <div>
                            <Typography variant="subtitle2">
                                {t('duplicateEvent.includedTitle')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {included.join(', ')}
                            </Typography>
                        </div>
                        <div>
                            <Typography variant="subtitle2">
                                {t('duplicateEvent.excludedTitle')}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {excluded.join(', ')}
                            </Typography>
                        </div>
                    </Box>
                    {error && (
                        <Alert
                            severity="error"
                            tabIndex={-1}
                            ref={focusError}
                            sx={{'& .MuiAlert-message': {minWidth: 0}}}>
                            {error === 'network'
                                ? t('common.error.network')
                                : error === 'team' && chosen.includes('TEAM')
                                  ? t('duplicateEvent.errorTeam')
                                  : t('duplicateEvent.error')}
                            {error === 'team' && chosen.includes('TEAM') && (
                                <Box>
                                    <Button
                                        type="button"
                                        color="inherit"
                                        variant="outlined"
                                        disabled={busy}
                                        sx={{
                                            mt: 1,
                                            minHeight: 44,
                                            maxWidth: '100%',
                                            whiteSpace: 'normal',
                                        }}
                                        onClick={() => {
                                            change({parts: togglePart(form.parts, 'TEAM', false)})
                                            setError(null)
                                            summary.current?.focus()
                                        }}>
                                        {t('duplicateEvent.removeTeam')}
                                    </Button>
                                </Box>
                            )}
                        </Alert>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions
                disableSpacing
                sx={{
                    flexWrap: 'wrap',
                    pb: {xs: 'max(12px, env(safe-area-inset-bottom))', sm: 1.5},
                    gap: 1,
                    '& button': {
                        minHeight: 44,
                        flex: {xs: '1 1 auto', sm: '0 1 auto'},
                        overflowWrap: 'anywhere',
                    },
                }}>
                <Button onClick={onClose} disabled={busy}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant="contained"
                    disabled={busy || !canDuplicate(form)}
                    onClick={() => void submit()}>
                    {t('duplicateEvent.submit')}
                </Button>
            </DialogActions>
        </BaseDialog>
    )
}

/** Eine Zeile der Einzelwahl: Haken, Bezeichnung und ein Satz, der auch den Grund einer Sperre nennt. */
const PartRow = ({
    label,
    hint,
    checked,
    disabled,
    onChange,
}: {
    label: string
    hint: string
    checked: boolean
    disabled: boolean
    onChange: (checked: boolean) => void
}) => (
    <FormControlLabel
        sx={{alignItems: 'flex-start', m: 0, py: 0.25}}
        disabled={disabled}
        control={
            <Checkbox
                checked={checked}
                onChange={(_, value) => onChange(value)}
                sx={{mt: -0.75, ml: -1}}
            />
        }
        label={
            <>
                <Typography>{label}</Typography>
                <Typography variant="body2" color="text.secondary">
                    {hint}
                </Typography>
            </>
        }
    />
)
