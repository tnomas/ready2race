import {createContext, useContext} from 'react'
import {EventDto} from '@api/types.gen.ts'
import type {SettingStatus} from '@components/ui'
import {EventSettingsPatch} from './eventSettingsWrite.ts'

/** Lesen und Schreiben der Veranstaltung für die Zeilen der Einstellungen (ADR-0116). */
type Scope = {
    event: EventDto
    save: (key: string, patch: EventSettingsPatch) => Promise<boolean>
    statusOf: (key: string) => SettingStatus
    /** Grund des letzten fehlgeschlagenen Schreibens; bleibt, bis das nächste gelingt. */
    errorOf: (key: string) => string | undefined
}

export const EventSettingsContext = createContext<Scope | null>(null)
export const EditableContext = createContext(false)

export const useEventSettings = (): Scope => {
    const scope = useContext(EventSettingsContext)
    if (!scope) throw new Error('useEventSettings außerhalb von EventSettingsProvider')
    return scope
}

/** Ob die Zeilen darunter ein Bedienelement zeigen (Recht des Abschnitts). */
export const useSettingsEditable = () => useContext(EditableContext)
