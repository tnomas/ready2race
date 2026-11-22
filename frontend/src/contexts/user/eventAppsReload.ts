import {createContext, useContext} from 'react'

/**
 * Lädt die aktivierten Apps der offenen Veranstaltung neu (ADR-0125), etwa nachdem „Veranstaltung
 * einrichten › Apps" gespeichert hat. Bereitgestellt von `EventUserScope`; außerhalb ein No-op.
 */
export const EventAppsReloadContext = createContext<() => void>(() => {})

export const useReloadEventApps = (): (() => void) => useContext(EventAppsReloadContext)
