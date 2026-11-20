import {createContext, useContext, useEffect, useId, useRef} from 'react'
import type {SettingsRequest} from '../../pages/event/appSettingsLogic.ts'

/**
 * Die Seitenfläche „Einstellungen der App" (ADR-0116) ist eine für den ganzen Rahmen: Zahnrad,
 * Band „Jetzt", „Vorgabe · abweichen" am Wettkampf und der Filter-Chip des Dashboards öffnen sie
 * über diesen Kontext. Nach jeder Änderung meldet sie sich (`changedAt`), damit Seiten, die
 * dieselben Daten zeigen, neu laden.
 */
export type AppSettingsContextValue = {
    /** Gibt es die Fläche hier? Außerhalb des Rahmens (Helfer-App) nicht. */
    available: boolean
    eventId: string | null
    request: SettingsRequest | null
    open: (request: SettingsRequest) => void
    close: () => void
    /** Zeitpunkt der letzten Änderung aus der Fläche (0 = noch keine). */
    changedAt: number
    notifyChanged: () => void
    /**
     * Wohin eine Seite ihre „Dieses Gerät"-Einstellungen rendert (Portal), wenn deren Zustand an
     * der Seite hängt (Schiedsrichter-Dashboard). `null`, solange die Fläche zu ist.
     */
    deviceTarget: HTMLElement | null
    /** Wie viele Seiten gerade „Dieses Gerät" beitragen. */
    registerDevice: () => () => void
    /**
     * Meldet einen nicht übernommenen Entwurf (Text-, Datums-, Zahlenfeld mit „Übernehmen"). Solange
     * einer offen ist, fragt die Fläche beim Schließen und beim Reiterwechsel nach (ADR-0118).
     */
    reportDraft: (id: string, dirty: boolean) => void
}

const noop = () => {}

export const AppSettingsContext = createContext<AppSettingsContextValue>({
    available: false,
    eventId: null,
    request: null,
    open: noop,
    close: noop,
    changedAt: 0,
    notifyChanged: noop,
    deviceTarget: null,
    registerDevice: () => noop,
    reportDraft: noop,
})

export const useAppSettings = () => useContext(AppSettingsContext)

/** Ruft [onChange] nach jeder Änderung aus der Seitenfläche (nicht beim ersten Rendern). */
export function useAppSettingsChanged(onChange: () => void) {
    const {changedAt} = useAppSettings()
    const callback = useRef(onChange)
    callback.current = onChange
    const seen = useRef(changedAt)
    useEffect(() => {
        if (changedAt === seen.current) return
        seen.current = changedAt
        callback.current()
    }, [changedAt])
}

/**
 * Hängt ein Feld mit Entwurf an die Rückfrage der Fläche: solange [dirty], verliert man den Entwurf
 * nicht still beim Schließen. Außerhalb der Fläche (Regie, Leitstand) wirkungslos.
 */
export function useSettingsDraft(dirty: boolean) {
    const {reportDraft} = useAppSettings()
    const id = useId()
    useEffect(() => {
        reportDraft(id, dirty)
        return () => reportDraft(id, false)
    }, [id, dirty, reportDraft])
}
