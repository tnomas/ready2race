import {createContext} from 'react'

export const modes = ['light', 'dark', 'system'] as const
export type DisplayMode = (typeof modes)[number]
export const displayKey = 'ready2race.admin.display'
export const initialMode = (): DisplayMode => {
    try {
        return modes.find(mode => mode === localStorage.getItem(displayKey)) ?? 'light'
    } catch {
        return 'light'
    }
}
export const DisplayContext = createContext<{
    mode: DisplayMode
    select: (mode: DisplayMode) => void
} | null>(null)
