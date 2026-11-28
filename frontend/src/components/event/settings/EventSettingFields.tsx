import {ReactNode, useCallback, useState} from 'react'
import {MenuItem, Stack, Switch, TextField} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {format, parseISO} from 'date-fns'
import {getEvent} from '@api/sdk.gen.ts'
import {ApiError, EventDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {ErrorState, LoadingState, SettingRow, SettingStatus} from '@components/ui'
import {useAppSettings} from '@components/appbar/appSettingsContext.ts'
import {isRequestNetworkError, networkError} from '@utils/request.ts'
import {
    applyEventSettingsPatch,
    EventSettingsResult,
    writeEventSettings,
} from './eventSettingsWrite.ts'
import {CommitFieldKind, CommitTextField} from './CommitTextField.tsx'
import {EventSettingsPatch} from './eventSettingsSections.ts'
import {
    EditableContext,
    EventSettingsContext,
    useEventSettings,
    useSettingsEditable,
} from './eventSettingsContext.ts'

/**
 * Die Einstellungen der Veranstaltung als Zeilen (ADR-0116, Spec 4.5). Jede Zeile speichert für
 * sich über die eine Schreibstelle (`writeEventSettings`): Schalter und Auswahl beim Wählen, Text,
 * Zahl und Datum beim Verlassen des Felds oder mit Enter, Esc verwirft. Ob eine Zeile ein
 * Bedienelement zeigt, entscheidet der Abschnitt (`SettingsEditable`), nicht die Zeile.
 */

/** Ob die Zeilen darunter ein Bedienelement zeigen (Recht des Abschnitts). */
export const SettingsEditable = ({
    editable,
    children,
}: {
    editable: boolean
    children: ReactNode
}) => <EditableContext.Provider value={editable}>{children}</EditableContext.Provider>

/** Lädt die Veranstaltung frisch und stellt Lesen und Schreiben für die Zeilen bereit. */
export const EventSettingsProvider = ({
    eventId,
    children,
}: {
    eventId: string
    children: ReactNode
}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {notifyChanged} = useAppSettings()
    const [event, setEvent] = useState<EventDto | null>(null)
    const [status, setStatus] = useState<Record<string, SettingStatus>>({})
    const [errors, setErrors] = useState<Record<string, string | undefined>>({})

    const {error, reload} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
        onResponse: ({data}) => {
            if (data) setEvent(data)
        },
    })

    // Der Grund steht an der Zeile, bis das nächste Schreiben gelingt (Spec 4.5).
    const reasonOf = useCallback(
        (error: unknown): string => {
            if (isRequestNetworkError(error)) return t('common.error.network')
            // Fehlerrumpf des Servers (`ApiError`): der Status steckt in `status.value`.
            const api = error as Partial<ApiError> | undefined
            if (api?.status?.value === 403) return t('settings.error.forbidden')
            if (api?.message) return t('settings.error.rejected', {reason: api.message})
            return t('settings.error.save')
        },
        [t],
    )

    const save = useCallback(
        async (key: string, patch: EventSettingsPatch) => {
            setStatus(s => ({...s, [key]: 'saving'}))
            let result: EventSettingsResult
            try {
                result = await writeEventSettings(eventId, patch)
            } catch (e) {
                result = {ok: false, section: 'setup', error: networkError(e), written: []}
            }
            if (result.ok) {
                setEvent(e => (e ? applyEventSettingsPatch(e, patch) : e))
                setStatus(s => ({...s, [key]: 'saved'}))
                setErrors(s => ({...s, [key]: undefined}))
                notifyChanged()
                return true
            }
            // Was vor dem Fehler gespeichert wurde, gilt auf dem Server – auch hier zeigen.
            if (result.written.length > 0) {
                setEvent(e => (e ? applyEventSettingsPatch(e, patch, result.written) : e))
            }
            const reason = reasonOf(result.error)
            setStatus(s => ({...s, [key]: 'error'}))
            setErrors(s => ({...s, [key]: reason}))
            feedback.error(reason)
            return false
        },
        [eventId, feedback, notifyChanged, reasonOf],
    )

    if (!event) {
        return error ? (
            <ErrorState message={t('settings.error.load')} onRetry={reload} />
        ) : (
            <LoadingState />
        )
    }
    return (
        <EventSettingsContext.Provider
            value={{
                event,
                save,
                statusOf: key => status[key] ?? 'idle',
                errorOf: key => errors[key],
            }}>
            {children}
        </EventSettingsContext.Provider>
    )
}

type BooleanField = {
    [K in keyof EventSettingsPatch]-?: NonNullable<EventSettingsPatch[K]> extends boolean
        ? K
        : never
}[keyof EventSettingsPatch]
type StringField = {
    [K in keyof EventSettingsPatch]-?: NonNullable<EventSettingsPatch[K]> extends string ? K : never
}[keyof EventSettingsPatch]

type RowText = {
    label: string
    effect: string
    affects?: readonly string[]
    more?: ReactNode
    inherited?: ReactNode
}

export const EventSwitchSetting = ({field, ...text}: RowText & {field: BooleanField}) => {
    const {t} = useTranslation()
    const {event, save, statusOf, errorOf} = useEventSettings()
    const editable = useSettingsEditable()
    const value = Boolean(event[field])
    return (
        <SettingRow
            {...text}
            status={statusOf(field)}
            errorText={errorOf(field)}
            value={value ? t('settings.value.on') : t('settings.value.off')}
            control={
                editable ? (
                    <Switch
                        checked={value}
                        disabled={statusOf(field) === 'saving'}
                        onChange={(_, checked) => void save(field, {[field]: checked})}
                        inputProps={{'aria-label': text.label}}
                    />
                ) : undefined
            }
        />
    )
}

export const EventSelectSetting = <F extends StringField>({
    field,
    options,
    ...text
}: RowText & {field: F; options: {value: string; label: string}[]}) => {
    const {event, save, statusOf, errorOf} = useEventSettings()
    const editable = useSettingsEditable()
    const value = (event[field] as string | undefined) ?? options[0]?.value ?? ''
    const label = options.find(o => o.value === value)?.label ?? value
    return (
        <SettingRow
            {...text}
            stacked
            status={statusOf(field)}
            errorText={errorOf(field)}
            value={label}
            control={
                editable ? (
                    <TextField
                        select
                        size={'small'}
                        value={value}
                        disabled={statusOf(field) === 'saving'}
                        onChange={e => void save(field, {[field]: e.target.value})}
                        slotProps={{htmlInput: {'aria-label': text.label}}}
                        sx={{minWidth: {xs: '100%', sm: 320}, maxWidth: '100%'}}>
                        {options.map(o => (
                            <MenuItem key={o.value} value={o.value}>
                                {o.label}
                            </MenuItem>
                        ))}
                    </TextField>
                ) : undefined
            }
        />
    )
}

/** Wandelt zwischen dem Wert am Objekt und dem Eingabefeld (`date` bzw. `datetime-local`). */
const toInput = (value: string | undefined, kind: CommitFieldKind): string =>
    !value
        ? ''
        : kind === 'datetime'
          ? value.slice(0, 16)
          : kind === 'date'
            ? value.slice(0, 10)
            : value
const fromInput = (value: string, kind: CommitFieldKind): string | undefined =>
    value === '' ? undefined : kind === 'datetime' && value.length === 16 ? `${value}:00` : value

type InputKind = Exclude<CommitFieldKind, 'number'>

/** Der gespeicherte Wert als Text (Lesesicht, „zuletzt gespeichert"). */
const useShownValue = () => {
    const {t} = useTranslation()
    const {event} = useEventSettings()
    return (field: StringField, kind: InputKind, emptyLabel?: string): string => {
        const raw = event[field] as string | undefined
        if (!raw) return emptyLabel ?? t('settings.value.empty')
        if (kind === 'date') return format(parseISO(raw), t('format.date'))
        if (kind === 'datetime') return format(parseISO(raw), t('format.datetime'))
        return raw
    }
}

/** Der Fehlertext einer Zeile: Grund und zuletzt gespeicherter Wert (nichts wird still zurückgesetzt). */
const useErrorText = () => {
    const {t} = useTranslation()
    const {errorOf} = useEventSettings()
    return (field: StringField, shown: string, label?: string): string | undefined => {
        const reason = errorOf(field)
        if (!reason) return undefined
        const text = `${reason} ${t('settings.row.lastSaved', {value: shown})}`
        return label ? `${label}: ${text}` : text
    }
}

/** Ein Feld der Veranstaltung mit dem einen Speicherverhalten (`CommitTextField`). */
const EventCommitField = ({
    field,
    kind,
    label,
    ariaLabel,
    emptyLabel,
    required = false,
    multiline = false,
    sx,
}: {
    field: StringField
    kind: InputKind
    label?: string
    ariaLabel: string
    emptyLabel?: string
    required?: boolean
    multiline?: boolean
    sx?: Parameters<typeof CommitTextField>[0]['sx']
}) => {
    const {event, save, statusOf} = useEventSettings()
    return (
        <CommitTextField
            stored={toInput(event[field] as string | undefined, kind)}
            onCommit={value => void save(field, {[field]: fromInput(value, kind)})}
            status={statusOf(field)}
            kind={kind}
            label={label}
            ariaLabel={ariaLabel}
            placeholder={emptyLabel}
            required={required}
            multiline={multiline}
            sx={sx}
        />
    )
}

/**
 * Text- und Datumsfelder: geändert wird im Feld, gespeichert beim Verlassen oder mit Enter, Esc
 * verwirft (Spec 4.5). Leeren ist erlaubt (dann gilt die Vorgabe), außer bei [required].
 */
export const EventInputSetting = ({
    field,
    kind = 'text',
    emptyLabel,
    required = false,
    multiline = false,
    ...text
}: RowText & {
    field: StringField
    kind?: InputKind
    emptyLabel?: string
    /** Leeren ist nicht erlaubt (Name). */
    required?: boolean
    /** Mehrzeilig: Enter bricht um, gespeichert wird beim Verlassen. */
    multiline?: boolean
}) => {
    const {t} = useTranslation()
    const {event, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const shownValue = useShownValue()
    const errorText = useErrorText()
    const shown = shownValue(field, kind, emptyLabel)

    return (
        <SettingRow
            {...text}
            stacked
            status={statusOf(field)}
            errorText={errorText(field, shown)}
            value={shown}
            // Ohne Wert gilt die Vorgabe; Datumsfelder zeigen keinen Platzhalter, deshalb hier.
            inherited={
                text.inherited ??
                (editable && !event[field] && emptyLabel && kind !== 'text'
                    ? t('settings.row.whenEmpty', {value: emptyLabel})
                    : undefined)
            }
            control={
                editable ? (
                    <EventCommitField
                        field={field}
                        kind={kind}
                        ariaLabel={text.label}
                        emptyLabel={emptyLabel}
                        required={required}
                        multiline={multiline}
                        sx={{
                            width: {xs: '100%', sm: multiline ? 480 : 300},
                            maxWidth: '100%',
                        }}
                    />
                ) : undefined
            }
        />
    )
}

/** Ein Feld einer Gruppe (`EventInputsSetting`). */
export type GroupedInput = {
    field: StringField
    kind: InputKind
    label: string
    emptyLabel?: string
}

const STATUS_RANK: Record<SettingStatus, number> = {idle: 0, saved: 1, saving: 2, error: 3}

/**
 * Zusammengehörige Felder als eine Zeile (Spec 4.3: Meldezeitraum, Zahlungsziele): die Felder
 * nebeneinander, darunter ein Satz – fest oder aus den Werten abgeleitet. Jedes Feld speichert für
 * sich; die Zeile zeigt den schlimmsten Zustand ihrer Felder.
 */
export const EventInputsSetting = ({
    inputs,
    ...text
}: RowText & {
    inputs: readonly GroupedInput[]
}) => {
    const {statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const shownValue = useShownValue()
    const errorText = useErrorText()
    const status = inputs
        .map(i => statusOf(i.field))
        .reduce<SettingStatus>((a, b) => (STATUS_RANK[b] > STATUS_RANK[a] ? b : a), 'idle')
    const errors = inputs
        .map(i => errorText(i.field, shownValue(i.field, i.kind, i.emptyLabel), i.label))
        .filter((e): e is string => !!e)

    return (
        <SettingRow
            {...text}
            stacked
            status={status}
            errorText={errors.length > 0 ? errors.join(' ') : undefined}
            value={
                <Stack component={'span'} spacing={0.25}>
                    {inputs.map(i => (
                        <span key={i.field}>
                            {i.label}: {shownValue(i.field, i.kind, i.emptyLabel)}
                        </span>
                    ))}
                </Stack>
            }
            control={
                editable ? (
                    <Stack direction={'row'} flexWrap={'wrap'} gap={1} sx={{pt: 0.75}}>
                        {inputs.map(i => (
                            <EventCommitField
                                key={i.field}
                                field={i.field}
                                kind={i.kind}
                                label={i.label}
                                ariaLabel={i.label}
                                emptyLabel={i.emptyLabel}
                                sx={{
                                    flex: {xs: '1 1 100%', sm: '1 1 200px'},
                                    minWidth: 0,
                                    maxWidth: {sm: 240},
                                }}
                            />
                        ))}
                    </Stack>
                ) : undefined
            }
        />
    )
}
