import {DisplayContext, displayKey, DisplayMode, initialMode} from './displayMode.ts'
import {useMediaQuery} from '@mui/material'
import {PropsWithChildren, useContext, useMemo, useState} from 'react'
import {ThemeProvider, useTheme} from '@mui/material/styles'
import {adminTheme} from './adminTheme.ts'
import {DarkContext, OuterThemeContext} from './outerThemeContext.ts'

/**
 * Legt die Designsprache (`adminTheme`, Dichte `desk`) über das Mandanten-Theme: `RootLayout` und
 * `ResultsLayout`. Steg, Posten und Helfer-App nehmen dieselbe Sprache in der Dichte `touch`
 * (`WorkplaceThemeScope`, `TouchThemeScope`); Regie, Sprecher, Boards, Stream-Szenen und Demo
 * bleiben beim Mandanten-Theme (ADR-0134). Ändert sich das Mandanten-Theme (theme.json, Sprache),
 * wird neu abgeleitet.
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
                <DarkContext.Provider value={dark}>
                    <ThemeProvider theme={theme}>{children}</ThemeProvider>
                </DarkContext.Provider>
            </DisplayContext.Provider>
        </OuterThemeContext.Provider>
    )
}

/**
 * Arbeitsflächen am Steg und an den Posten unterhalb von `RootLayout` (Schiedsrichter-Dashboard,
 * Leitstand, Zeitnahme-Posten, Startanzeige): dieselbe Designsprache in der Dichte `touch`.
 * Folgt der Hell/Dunkel-Wahl der Verwaltung, bietet sie aber nicht selbst an. Außerhalb eines
 * AdminThemeScope ohne Wirkung.
 */
export const WorkplaceThemeScope = ({children}: PropsWithChildren) => {
    const outer = useContext(OuterThemeContext)
    const dark = useContext(DarkContext)
    const theme = useMemo(() => (outer ? adminTheme(outer, dark, 'touch') : null), [outer, dark])
    return theme ? (
        <DisplayContext.Provider value={null}>
            <ThemeProvider theme={theme}>{children}</ThemeProvider>
        </DisplayContext.Provider>
    ) : (
        <>{children}</>
    )
}

/**
 * Die Designsprache in der Dichte `touch` direkt über dem Mandanten-Theme, für Oberflächen
 * außerhalb von `RootLayout`: die Helfer-App samt ihren Zeitnahme-Seiten. Immer hell – das Handy
 * am Steg steht in der Sonne.
 */
export const TouchThemeScope = ({children}: PropsWithChildren) => {
    const outer = useTheme()
    const theme = useMemo(() => adminTheme(outer, false, 'touch'), [outer])
    return (
        <OuterThemeContext.Provider value={outer}>
            <ThemeProvider theme={theme}>{children}</ThemeProvider>
        </OuterThemeContext.Provider>
    )
}

/**
 * Ausweg für die auf ihre Nutzer zugeschnittene Regie unterhalb von `RootLayout` (Auswahl der
 * Routen dort): stellt wieder das unveränderte Mandanten-Theme her. Außerhalb eines
 * AdminThemeScope ohne Wirkung.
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
