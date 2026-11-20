import {ReactNode, useEffect, useState} from 'react'
import {catalogQuery} from '@utils/catalogQuery.ts'
import {
    Box,
    Button,
    IconButton,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import Add from '@mui/icons-material/Add'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import EditOutlined from '@mui/icons-material/EditOutlined'
import {Trans, useTranslation} from 'react-i18next'
import {
    deleteRaceClockerRace,
    getEventTimingConfig,
    getMatchResultImportConfigs,
    getRaceClockerRaces,
    getStartListConfigs,
} from '@api/sdk.gen.ts'
import {EventTimingConfigDto, RaceClockerRaceDto, TimingPrecision} from '@api/types.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {SettingRow, SettingSection, SettingStatus, TextLink} from '@components/ui'
import RaceClockerRaceDialog from '@components/event/timing/RaceClockerRaceDialog.tsx'
import {
    TimingConfigPatch,
    timingConfigErrorKey,
    writeTimingConfig,
} from '@components/event/timing/timingConfigWrite.ts'

type Props = {
    eventId: string
    /** System oder Rennen geändert: der Profilbaum wählt danach aus anderen Profilen. */
    onChanged: () => void
}

type SystemValue = 'NONE' | 'RACECLOCKER' | 'WEBSCORER' | 'INTERN'
const SYSTEMS: SystemValue[] = ['NONE', 'INTERN', 'RACECLOCKER', 'WEBSCORER']
const PRECISIONS: TimingPrecision[] = ['SEKUNDE', 'ZEHNTEL', 'HUNDERTSTEL', 'MILLISEKUNDE']
const SYSTEM_LABEL = {
    NONE: 'event.timing.systems.none',
    INTERN: 'event.timing.systems.intern',
    RACECLOCKER: 'event.timing.systems.raceclocker',
    WEBSCORER: 'event.timing.systems.webscorer',
} as const satisfies Record<SystemValue, string>

/**
 * Grundlagen der Zeitnahme (ADR-0118): was keinen Ort auf der Strecke hat — System, Genauigkeit,
 * manueller Stempel, RaceClocker-Rennen und Abruf, Dateiformate. Zeilen nach dem Muster der
 * Einstellungen; jede schreibt sofort über `writeTimingConfig` (frisch lesen, ein Feld ersetzen).
 */
const BasicsSetup = ({eventId, onChanged}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [config, setConfig] = useState<EventTimingConfigDto | null>(null)
    const [loadFailed, setLoadFailed] = useState(false)
    const [status, setStatus] = useState<Partial<Record<keyof TimingConfigPatch, SettingStatus>>>(
        {},
    )

    useFetch(signal => getEventTimingConfig({signal, path: {eventId}}), {
        deps: [eventId],
        onResponse: ({data, error}) => {
            if (data) setConfig(data)
            else if (error) setLoadFailed(true)
        },
        // Ein Server, der 200 ohne Rumpf schickt, wirft beim Lesen — auch das ist „nicht geladen".
        onPanic: () => setLoadFailed(true),
    })

    const save = async (field: keyof TimingConfigPatch, patch: TimingConfigPatch) => {
        setStatus(s => ({...s, [field]: 'saving'}))
        const result = await writeTimingConfig(eventId, patch)
        if (result.ok) {
            setConfig(result.config)
            setStatus(s => ({...s, [field]: 'saved'}))
            if (field === 'timingSystem') onChanged()
        } else {
            setStatus(s => ({...s, [field]: 'error'}))
            feedback.error(t(timingConfigErrorKey(result)))
        }
    }

    if (config === null) {
        return loadFailed ? (
            <Typography variant={'body2'} color={'error'} sx={{py: 4, textAlign: 'center'}}>
                {t('timing.setup.basics.loadError')}
            </Typography>
        ) : null
    }
    const system: SystemValue = config.timingSystem ?? 'NONE'
    const external = system === 'RACECLOCKER' || system === 'WEBSCORER'

    return (
        <Stack spacing={4} sx={{maxWidth: {xs: 880, lg: 1400}}}>
            <SettingSection
                wide
                title={t('timing.setup.basics.title')}
                description={t('timing.setup.basics.description')}
                advanced={
                    system === 'RACECLOCKER' && config.autoPull ? (
                        <>
                            <NumberRow
                                label={t('event.timing.autoPull.intervalActive')}
                                effect={t('timing.setup.basics.intervalActive')}
                                value={config.intervalActiveSeconds}
                                min={2}
                                status={status.intervalActiveSeconds}
                                onCommit={v =>
                                    save('intervalActiveSeconds', {intervalActiveSeconds: v})
                                }
                            />
                            <NumberRow
                                label={t('event.timing.autoPull.intervalUpcoming')}
                                effect={t('timing.setup.basics.intervalUpcoming')}
                                value={config.intervalUpcomingSeconds}
                                min={2}
                                status={status.intervalUpcomingSeconds}
                                onCommit={v =>
                                    save('intervalUpcomingSeconds', {intervalUpcomingSeconds: v})
                                }
                            />
                            <NumberRow
                                label={t('event.timing.autoPull.watchBefore')}
                                effect={t('timing.setup.basics.watchBefore')}
                                value={config.watchBeforeMinutes}
                                min={0}
                                status={status.watchBeforeMinutes}
                                onCommit={v => save('watchBeforeMinutes', {watchBeforeMinutes: v})}
                            />
                            <NumberRow
                                label={t('event.timing.autoPull.watchAfter')}
                                effect={t('timing.setup.basics.watchAfter')}
                                value={config.watchAfterMinutes}
                                min={0}
                                status={status.watchAfterMinutes}
                                onCommit={v => save('watchAfterMinutes', {watchAfterMinutes: v})}
                            />
                        </>
                    ) : undefined
                }>
                {/* Der Schalter, der den Rest bestimmt, steht oben (Design 7.2). */}
                <SettingRow
                    label={t('event.timing.system')}
                    effect={t('timing.setup.basics.system')}
                    affects={[
                        t('timing.setup.basics.affects.profiles'),
                        t('timing.setup.basics.affects.boards'),
                    ]}
                    status={status.timingSystem}
                    value={t(SYSTEM_LABEL[system])}
                    control={
                        <TextField
                            select
                            size={'small'}
                            value={system}
                            onChange={e => {
                                const next = e.target.value as SystemValue
                                void save('timingSystem', {
                                    timingSystem: next === 'NONE' ? null : next,
                                })
                            }}
                            slotProps={{htmlInput: {'aria-label': t('event.timing.system')}}}
                            sx={{minWidth: 220}}>
                            {SYSTEMS.map(s => (
                                <MenuItem key={s} value={s}>
                                    {t(SYSTEM_LABEL[s])}
                                </MenuItem>
                            ))}
                        </TextField>
                    }
                    more={
                        system === 'INTERN' ? (
                            <Trans i18nKey={'event.timing.internHint'} />
                        ) : system === 'RACECLOCKER' ? (
                            <Trans i18nKey={'event.timing.raceclockerHint'} />
                        ) : undefined
                    }
                />
                {system === 'INTERN' && (
                    <SettingRow
                        label={t('event.timing.precision.label')}
                        effect={t('timing.setup.basics.precision')}
                        affects={[
                            t('timing.setup.basics.affects.results'),
                            t('timing.setup.basics.affects.boards'),
                        ]}
                        status={status.timingPrecision}
                        value={t(`event.timing.precision.options.${config.timingPrecision}`)}
                        more={<Trans i18nKey={'event.timing.precision.hint'} />}
                        control={
                            <TextField
                                select
                                size={'small'}
                                value={config.timingPrecision}
                                onChange={e =>
                                    void save('timingPrecision', {
                                        timingPrecision: e.target.value as TimingPrecision,
                                    })
                                }
                                slotProps={{
                                    htmlInput: {'aria-label': t('event.timing.precision.label')},
                                }}
                                sx={{minWidth: 200}}>
                                {PRECISIONS.map(p => (
                                    <MenuItem key={p} value={p}>
                                        {t(`event.timing.precision.options.${p}`)}
                                    </MenuItem>
                                ))}
                            </TextField>
                        }
                    />
                )}
                {system === 'INTERN' && (
                    <SettingRow
                        label={t('event.timing.manualCapture.label')}
                        effect={t('timing.setup.basics.manualCapture')}
                        affects={[t('timing.setup.basics.affects.startBoard')]}
                        status={status.showManualCapture}
                        value={
                            config.showManualCapture
                                ? t('settings.value.on')
                                : t('settings.value.off')
                        }
                        more={<Trans i18nKey={'event.timing.manualCapture.hint'} />}
                        control={
                            <Switch
                                checked={config.showManualCapture}
                                onChange={(_, on) =>
                                    void save('showManualCapture', {showManualCapture: on})
                                }
                                inputProps={{'aria-label': t('event.timing.manualCapture.label')}}
                            />
                        }
                    />
                )}
                {system === 'RACECLOCKER' && <RacesRow eventId={eventId} onChanged={onChanged} />}
                {system === 'RACECLOCKER' && (
                    <SettingRow
                        label={t('event.timing.autoPull.enabled')}
                        effect={t('timing.setup.basics.autoPull')}
                        affects={[t('timing.setup.basics.affects.results')]}
                        status={status.autoPull}
                        value={config.autoPull ? t('settings.value.on') : t('settings.value.off')}
                        more={t('event.timing.autoPull.hint')}
                        control={
                            <Switch
                                checked={config.autoPull}
                                onChange={(_, on) => void save('autoPull', {autoPull: on})}
                                inputProps={{'aria-label': t('event.timing.autoPull.enabled')}}
                            />
                        }
                    />
                )}
                {external && (
                    <FormatRow
                        eventId={eventId}
                        kind={'startlist'}
                        value={config.startlistConfig ?? null}
                        status={status.startlistConfig}
                        onChange={v => void save('startlistConfig', {startlistConfig: v})}
                    />
                )}
                {external && (
                    <FormatRow
                        eventId={eventId}
                        kind={'resultImport'}
                        value={config.resultImportConfig ?? null}
                        status={status.resultImportConfig}
                        onChange={v => void save('resultImportConfig', {resultImportConfig: v})}
                    />
                )}
                {system === 'INTERN' && (
                    <SettingRow
                        label={t('event.timing.startDisplay.title')}
                        effect={t('timing.setup.basics.startDisplay')}
                        affects={[t('timing.setup.basics.affects.startDisplay')]}
                        value={
                            config.startDisplay
                                ? t('timing.setup.basics.startDisplayOwn')
                                : t('timing.setup.basics.startDisplayDefault')
                        }
                    />
                )}
            </SettingSection>
        </Stack>
    )
}

/** Dateiformat für Startlisten-Export bzw. Ergebnis-Import (Fremdsysteme). */
const FormatRow = ({
    eventId,
    kind,
    value,
    status,
    onChange,
}: {
    eventId: string
    kind: 'startlist' | 'resultImport'
    value: string | null
    status?: SettingStatus
    onChange: (value: string | null) => void
}) => {
    const {t} = useTranslation()
    const query = catalogQuery(eventId)
    const {data: startlists} = useFetch(signal => getStartListConfigs({signal, query}), {
        preCondition: () => kind === 'startlist',
        deps: [kind, eventId],
    })
    const {data: imports} = useFetch(signal => getMatchResultImportConfigs({signal, query}), {
        preCondition: () => kind === 'resultImport',
        deps: [kind, eventId],
    })
    const options = ((kind === 'startlist' ? startlists?.data : imports?.data) ?? []).map(o => ({
        id: o.id,
        name: o.name,
    }))
    const label = t(kind === 'startlist' ? 'event.timing.startlist' : 'event.timing.resultImport')
    return (
        <SettingRow
            label={label}
            effect={t(`timing.setup.basics.${kind}`)}
            affects={[t('timing.setup.basics.affects.files')]}
            status={status}
            value={options.find(o => o.id === value)?.name ?? t('settings.value.empty')}
            more={
                <>
                    {t('event.timing.formatsHint.1')}
                    <TextLink to={'/config'} search={{tab: 'lists-timing'}} hash={'startlists'}>
                        {t('event.timing.formatsHint.2')}
                    </TextLink>
                    {t('event.timing.formatsHint.3')}
                </>
            }
            control={
                <TextField
                    select
                    size={'small'}
                    value={value ?? ''}
                    onChange={e => onChange(e.target.value === '' ? null : e.target.value)}
                    slotProps={{htmlInput: {'aria-label': label}}}
                    sx={{minWidth: 220, maxWidth: '100%'}}>
                    <MenuItem value={''}>{t('settings.value.empty')}</MenuItem>
                    {options.map(o => (
                        <MenuItem key={o.id} value={o.id}>
                            {o.name}
                        </MenuItem>
                    ))}
                </TextField>
            }
        />
    )
}

/** Ganze Zahl mit Untergrenze; gespeichert mit Enter, beim Verlassen oder „Übernehmen". */
const NumberRow = ({
    label,
    effect,
    value,
    min,
    status,
    onCommit,
}: {
    label: string
    effect: string
    value: number
    min: number
    status?: SettingStatus
    onCommit: (value: number) => void
}) => {
    const {t} = useTranslation()
    const stored = String(value)
    const [draft, setDraft] = useState(stored)
    useEffect(() => setDraft(stored), [stored])
    const parsed = /^\d+$/.test(draft.trim()) ? Number(draft.trim()) : NaN
    const valid = Number.isInteger(parsed) && parsed >= min
    const dirty = draft !== stored
    const commit = () => {
        if (!dirty) return
        if (valid) onCommit(parsed)
        else setDraft(stored)
    }
    return (
        <SettingRow
            label={label}
            effect={effect}
            status={status}
            value={stored}
            control={
                <Stack direction={'row'} spacing={1} alignItems={'center'}>
                    <TextField
                        size={'small'}
                        type={'number'}
                        value={draft}
                        error={dirty && !valid}
                        onChange={e => setDraft(e.target.value)}
                        onBlur={commit}
                        onKeyDown={e => {
                            if (e.key === 'Enter') commit()
                            if (e.key === 'Escape') setDraft(stored)
                        }}
                        slotProps={{htmlInput: {min, 'aria-label': label}}}
                        sx={{width: 110}}
                    />
                    {dirty && valid && (
                        <Button
                            size={'small'}
                            variant={'contained'}
                            onClick={commit}
                            sx={{cursor: 'pointer'}}>
                            {t('settings.row.apply')}
                        </Button>
                    )}
                </Stack>
            }
        />
    )
}

/** Die RaceClocker-Rennen der Veranstaltung (eigene Endpunkte, kein Feld der Konfiguration). */
const RacesRow = ({eventId, onChanged}: {eventId: string; onChanged: () => void}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [reloaded, setReloaded] = useState(0)
    const [dialog, setDialog] = useState<{open: boolean; race?: RaceClockerRaceDto}>({open: false})
    const {data: races, pending} = useFetch(
        signal => getRaceClockerRaces({signal, path: {eventId}}),
        {deps: [eventId, reloaded]},
    )
    const reload = () => {
        setReloaded(Date.now())
        onChanged()
    }
    const remove = (race: RaceClockerRaceDto) =>
        confirmAction(
            async () => {
                const {error} = await deleteRaceClockerRace({path: {eventId, raceId: race.id}})
                if (error) {
                    feedback.error(
                        error.errorCode === 'RACECLOCKER_RACE_STILL_ASSIGNED'
                            ? t('event.timing.races.deleteBlocked', {name: race.name})
                            : t('common.error.unexpected'),
                    )
                } else {
                    feedback.success(t('event.timing.races.deleted'))
                    reload()
                }
            },
            {content: t('event.timing.races.deleteConfirm', {name: race.name}), destructive: true},
        )
    const list: ReactNode = (
        <Stack spacing={1} sx={{width: '100%'}}>
            {(races ?? []).length === 0 && !pending && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('event.timing.races.none')}
                </Typography>
            )}
            {(races ?? []).map(race => (
                <Stack key={race.id} direction={'row'} spacing={1} alignItems={'center'}>
                    <Box sx={{flexGrow: 1, minWidth: 0}}>
                        <Typography variant={'body2'}>
                            {race.name}
                            {race.capturesLaps && ` · ${t('event.timing.races.capturesLaps')}`}
                        </Typography>
                        <Typography
                            variant={'caption'}
                            color={'text.secondary'}
                            sx={{wordBreak: 'break-all'}}>
                            {race.resultsUrl}
                        </Typography>
                    </Box>
                    <IconButton
                        aria-label={t('event.timing.races.edit')}
                        onClick={() => setDialog({open: true, race})}
                        sx={{cursor: 'pointer'}}>
                        <EditOutlined fontSize={'small'} />
                    </IconButton>
                    <IconButton
                        aria-label={t('common.delete')}
                        onClick={() => remove(race)}
                        sx={{cursor: 'pointer'}}>
                        <DeleteOutline fontSize={'small'} />
                    </IconButton>
                </Stack>
            ))}
            <Box>
                <Button
                    startIcon={<Add />}
                    onClick={() => setDialog({open: true})}
                    sx={{cursor: 'pointer'}}>
                    {t('event.timing.races.add')}
                </Button>
            </Box>
            <RaceClockerRaceDialog
                eventId={eventId}
                entityName={t('event.timing.races.title')}
                dialogIsOpen={dialog.open}
                closeDialog={() => setDialog({open: false})}
                reloadData={reload}
                entity={dialog.race}
            />
        </Stack>
    )
    return (
        <SettingRow
            label={t('event.timing.races.title')}
            effect={t('timing.setup.basics.races')}
            affects={[t('timing.setup.basics.affects.profiles')]}
            more={t('event.timing.races.hint')}
            stacked>
            {list}
        </SettingRow>
    )
}

export default BasicsSetup
