import {ReactNode, useCallback, useEffect, useState} from 'react'
import {Button, MenuItem, Stack, Switch, TextField} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {format, parseISO} from 'date-fns'
import {getEvent} from '@api/sdk.gen.ts'
import {ApiError, EventDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {ErrorState, LoadingState, SettingRow, SettingStatus} from '@components/ui'
import {useAppSettings, useSettingsDraft} from '@components/appbar/appSettingsContext.ts'
import {applyEventSettingsPatch, writeEventSettings} from './eventSettingsWrite.ts'
import {EventSettingsPatch} from './eventSettingsSections.ts'
import {
    EditableContext,
    EventSettingsContext,
    useEventSettings,
    useSettingsEditable,
} from './eventSettingsContext.ts'

/**
 * Die Einstellungen der Veranstaltung als Zeilen (ADR-0116). Jede Zeile speichert für sich über
 * die eine Schreibstelle (`writeEventSettings`): Schalter und Auswahl beim Wählen, Text und Datum
 * mit „Übernehmen" bzw. Enter. Ob eine Zeile ein Bedienelement zeigt, entscheidet der Abschnitt
 * (`SettingsEditable`), nicht die Zeile.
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

    const {error, reload} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
        onResponse: ({data}) => {
            if (data) setEvent(data)
        },
    })

    const save = useCallback(
        async (key: string, patch: EventSettingsPatch) => {
            setStatus(s => ({...s, [key]: 'saving'}))
            const result = await writeEventSettings(eventId, patch)
            if (result.ok) {
                setEvent(e => (e ? applyEventSettingsPatch(e, patch) : e))
                setStatus(s => ({...s, [key]: 'saved'}))
                notifyChanged()
                return true
            }
            // Was vor dem Fehler gespeichert wurde, gilt auf dem Server – auch hier zeigen.
            if (result.written.length > 0) {
                setEvent(e => (e ? applyEventSettingsPatch(e, patch, result.written) : e))
            }
            setStatus(s => ({...s, [key]: 'error'}))
            // Fehlerrumpf des Servers (`ApiError`): der Status steckt in `status.value`.
            const httpStatus = (result.error as Partial<ApiError> | undefined)?.status?.value
            feedback.error(
                httpStatus === 403 ? t('settings.error.forbidden') : t('settings.error.save'),
            )
            return false
        },
        [eventId, feedback, notifyChanged, t],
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
            value={{event, save, statusOf: key => status[key] ?? 'idle'}}>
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
    const {event, save, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const value = Boolean(event[field])
    return (
        <SettingRow
            {...text}
            status={statusOf(field)}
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
    const {event, save, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const value = (event[field] as string | undefined) ?? options[0]?.value ?? ''
    const label = options.find(o => o.value === value)?.label ?? value
    return (
        <SettingRow
            {...text}
            stacked
            status={statusOf(field)}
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
const toInput = (value: string | undefined, kind: InputKind): string =>
    !value
        ? ''
        : kind === 'datetime'
          ? value.slice(0, 16)
          : kind === 'date'
            ? value.slice(0, 10)
            : value
const fromInput = (value: string, kind: InputKind): string | undefined =>
    value === '' ? undefined : kind === 'datetime' && value.length === 16 ? `${value}:00` : value

type InputKind = 'text' | 'date' | 'datetime'

/**
 * Text- und Datumsfelder: geändert wird im Feld, gespeichert erst mit „Übernehmen" oder Enter —
 * ein Speichern je Tastendruck wäre keine Hilfe. Leeren ist erlaubt (dann gilt die Vorgabe).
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
    /** Mehrzeilig: Enter bricht um, gespeichert wird nur mit „Übernehmen". */
    multiline?: boolean
}) => {
    const {t} = useTranslation()
    const {event, save, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const stored = toInput(event[field] as string | undefined, kind)
    const [draft, setDraft] = useState(stored)
    useEffect(() => setDraft(stored), [stored])
    const dirty = draft !== stored
    useSettingsDraft(dirty)

    const shown = (() => {
        const raw = event[field] as string | undefined
        if (!raw) return emptyLabel ?? t('settings.value.empty')
        if (kind === 'date') return format(parseISO(raw), t('format.date'))
        if (kind === 'datetime') return format(parseISO(raw), t('format.datetime'))
        return raw
    })()

    const invalid = required && draft.trim() === ''
    const commit = () => {
        if (dirty && !invalid) void save(field, {[field]: fromInput(draft.trim(), kind)})
    }

    return (
        <SettingRow
            {...text}
            stacked
            status={statusOf(field)}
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
                    <Stack direction={'row'} spacing={1} alignItems={'center'}>
                        <TextField
                            size={'small'}
                            type={kind === 'datetime' ? 'datetime-local' : kind}
                            value={draft}
                            placeholder={emptyLabel}
                            multiline={multiline}
                            minRows={multiline ? 2 : undefined}
                            error={invalid}
                            helperText={invalid ? t('settings.row.required') : undefined}
                            onChange={e => setDraft(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && !multiline) commit()
                                if (e.key === 'Escape') setDraft(stored)
                            }}
                            slotProps={{
                                htmlInput: {'aria-label': text.label},
                                inputLabel: {shrink: true},
                            }}
                            sx={{
                                minWidth: {xs: 0, sm: multiline ? 420 : 260},
                                flex: {xs: 1, sm: 'none'},
                            }}
                        />
                        {dirty && (
                            <Button
                                variant={'contained'}
                                size={'small'}
                                onClick={commit}
                                disabled={statusOf(field) === 'saving' || invalid}
                                sx={{minHeight: 40, cursor: 'pointer'}}>
                                {t('settings.row.apply')}
                            </Button>
                        )}
                    </Stack>
                ) : undefined
            }
        />
    )
}
