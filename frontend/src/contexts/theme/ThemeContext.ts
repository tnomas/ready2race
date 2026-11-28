import {createContext, useContext} from 'react'
import type {ThemeConfigDto} from '../../api'
import type {ThemeScope} from './themeScopeLogic.ts'

export interface ThemeContextValue {
    /** Das wirksame Mandanten-Theme: das des Ausrichters im Kontext, sonst das der Installation (ADR-0126). */
    themeConfig: ThemeConfigDto | null
    /** Adresse des wirksamen Logos bzw. `null`. */
    logoUrl: string | null
    /** Das Theme der Installation (`static/theme.json`) – für dessen Verwaltung. */
    installationThemeConfig: ThemeConfigDto | null
    /** Ausrichter des wirksamen Themes, falls ein Kontext einen bestimmt. */
    organizerId: string | null
    /** Lädt das Theme der Installation und das des aktuellen Kontexts neu. */
    reloadTheme: () => Promise<void>
    /** Setzt den Kontext der Seite; der Router ruft das bei jedem Adresswechsel. */
    setScope: (scope: ThemeScope) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function useThemeConfig(): ThemeContextValue {
    const context = useContext(ThemeContext)
    if (!context) {
        throw new Error('useThemeConfig must be used within ThemeProvider')
    }
    return context
}

export default ThemeContext
