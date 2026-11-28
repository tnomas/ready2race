import {useEffect} from 'react'
import {Outlet, useRouterState} from '@tanstack/react-router'
import {useThemeConfig} from './ThemeContext.ts'
import {isHelperAppPath, themeScopeOf} from './themeScopeLogic.ts'

/**
 * Wurzel des Routers: meldet dem ThemeProvider bei jedem Adresswechsel den Kontext der Seite
 * (Veranstaltung, Einstiegsseite eines Ausrichters oder keiner; ADR-0126).
 */
const ThemeScopeRoot = () => {
    const pathname = useRouterState({select: state => state.location.pathname})
    const {setScope} = useThemeConfig()
    useEffect(() => {
        // In der Helfer-App meldet ihre Sitzung die Veranstaltung (AppSessionProvider).
        if (!isHelperAppPath(pathname)) setScope(themeScopeOf(pathname))
    }, [pathname, setScope])
    return <Outlet />
}

export default ThemeScopeRoot
