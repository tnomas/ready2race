import {DisplayContext, displayKey, DisplayMode, initialMode} from './displayMode.ts'
import {useMediaQuery} from '@mui/material'
import {PropsWithChildren, useContext, useMemo, useState} from 'react'
import {ThemeProvider, useTheme} from '@mui/material/styles'
import {adminTheme} from './adminTheme.ts'
import {OuterThemeContext} from './outerThemeContext.ts'

/**
 * Legt das Verwaltungs-Theme (`adminTheme`) über das Mandanten-Theme. Nur in `RootLayout` und
 * `ResultsLayout` – alles andere (Boards, Stream-Szenen, Sprecher, Demo, Helfer-App) bleibt
 * beim Mandanten-Theme. Ändert sich das Mandanten-Theme (theme.json, Sprache), wird neu abgeleitet.
 */
export const AdminThemeScope = ({
    children,
    adjustable,
}: PropsWithChildren<{adjustable?: boolean}>) => {
    const outer = useTheme()
    const [mode, setMode] = useState(initialMode)
    const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
    const dark = !!adjustable && (mode === 'dark' || (mode === 'system' && prefersDark))
    const theme = useMemo(() => adminTheme(outer, dark), [outer, dark])
    const select = (value: DisplayMode) => {
        setMode(value)
        try {
            localStorage.setItem(displayKey, value)
        } catch {
            // Ohne Gerätespeicher gilt die Wahl bis zum Neuladen.
        }
    }
    return (
        <OuterThemeContext.Provider value={outer}>
            <DisplayContext.Provider value={adjustable ? {mode, select} : null}>
                <ThemeProvider theme={theme}>{children}</ThemeProvider>
            </DisplayContext.Provider>
        </OuterThemeContext.Provider>
    )
}

/**
 * Ausweg für bereits gestaltete Vollbild-Arbeitsplätze unterhalb von `RootLayout` (Regie,
 * Leitstand, Zeitnahme-Posten, Startanzeige, Schiedsrichter-Dashboard; Auswahl der Routen in
 * `RootLayout`): stellt dort wieder das unveränderte
 * Mandanten-Theme her. Außerhalb eines AdminThemeScope ohne Wirkung.
 */
export const LegacyThemeScope = ({children}: PropsWithChildren) => {
    const outer = useContext(OuterThemeContext)
    return outer ? (
        <DisplayContext.Provider value={null}>
            <ThemeProvider theme={outer}>{children}</ThemeProvider>
        </DisplayContext.Provider>
    ) : (
        <>{children}</>
    )
}
