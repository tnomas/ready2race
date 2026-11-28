import {useEffect, useRef, useState} from 'react'
import {SxProps, TextField, Theme} from '@mui/material'
import {useTranslation} from 'react-i18next'
import type {SettingStatus} from '@components/ui'
import {commitDecision, CommitKey} from './inputCommitLogic.ts'

export type CommitFieldKind = 'text' | 'number' | 'date' | 'datetime'

type Props = {
    /** Der gespeicherte Wert im Format des Felds (`yyyy-MM-dd`, `yyyy-MM-ddTHH:mm`, Text). */
    stored: string
    /** Schreibt den (getrimmten) Entwurf. */
    onCommit: (value: string) => void
    /** Zustand des Schreibens an der Zeile: ein abgelehnter Wert wird beim Verlassen nicht erneut geschickt. */
    status?: SettingStatus
    kind?: CommitFieldKind
    /** Sichtbare Beschriftung (in Gruppen mit mehreren Feldern). */
    label?: string
    ariaLabel: string
    placeholder?: string
    /** Mehrzeilig: Enter bricht um, gespeichert wird beim Verlassen. */
    multiline?: boolean
    /** Leeren ist nicht erlaubt (Name). */
    required?: boolean
    disabled?: boolean
    min?: number
    max?: number
    sx?: SxProps<Theme>
}

/**
 * Ein Feld der Einstellungen mit dem einen Speicherverhalten (Spec 4.5): Verlassen oder Enter
 * schreibt einen geänderten Wert, Esc verwirft die Eingabe (und schließt dabei nicht die Fläche).
 * Hängt das Feld mit geändertem Entwurf aus (Fläche geschlossen, Abschnitt gewechselt), schreibt
 * es genau einmal – Browser melden das Verlassen beim Entfernen nicht verlässlich.
 *
 * Ein Wert, der gerade geschrieben wird oder abgelehnt wurde, geht beim Verlassen nicht noch
 * einmal hinaus; Enter versucht einen abgelehnten Wert erneut. Die Eingabe bleibt nach einer
 * Ablehnung stehen.
 */
export const CommitTextField = ({
    stored,
    onCommit,
    status = 'idle',
    kind = 'text',
    label,
    ariaLabel,
    placeholder,
    multiline = false,
    required = false,
    disabled = false,
    min,
    max,
    sx,
}: Props) => {
    const {t} = useTranslation()
    const [draft, setDraft] = useState(stored)
    useEffect(() => setDraft(stored), [stored])

    // Der zuletzt geschickte Entwurf; jede Eingabe löscht ihn.
    const submitted = useRef<string | null>(null)
    const latest = useRef({draft, stored, required, onCommit})
    latest.current = {draft, stored, required, onCommit}

    const invalid = required && draft.trim() === ''

    const attempt = (key: CommitKey, value: string) => {
        const decision = commitDecision(value, latest.current.stored, key)
        if (decision === 'reset') {
            latest.current.draft = latest.current.stored
            submitted.current = null
            setDraft(latest.current.stored)
            return
        }
        if (decision !== 'save') return
        if (latest.current.required && value.trim() === '') return
        const trimmed = value.trim()
        const repeat = submitted.current === trimmed
        if (repeat && (key !== 'enter' || status === 'saving')) return
        submitted.current = trimmed
        latest.current.onCommit(trimmed)
    }

    // Aushängen mit geändertem Entwurf: genau ein Schreiben.
    const attemptRef = useRef(attempt)
    attemptRef.current = attempt
    useEffect(() => () => attemptRef.current('blur', latest.current.draft), [])

    return (
        <TextField
            size={'small'}
            type={kind === 'datetime' ? 'datetime-local' : kind}
            label={label}
            value={draft}
            placeholder={placeholder}
            multiline={multiline}
            minRows={multiline ? 2 : undefined}
            disabled={disabled}
            error={invalid}
            helperText={invalid ? t('settings.row.required') : undefined}
            onChange={e => {
                submitted.current = null
                setDraft(e.target.value)
            }}
            onBlur={e => attempt('blur', e.target.value)}
            onKeyDown={e => {
                if (e.key === 'Enter' && !multiline) {
                    e.preventDefault()
                    attempt('enter', draft)
                }
                if (e.key === 'Escape') {
                    // Erst die Eingabe verwerfen; ein zweites Esc schließt dann die Fläche.
                    if (draft !== stored) e.stopPropagation()
                    attempt('escape', draft)
                }
            }}
            slotProps={{
                htmlInput: {'aria-label': ariaLabel, min, max},
                inputLabel: {shrink: true},
            }}
            sx={sx}
        />
    )
}
