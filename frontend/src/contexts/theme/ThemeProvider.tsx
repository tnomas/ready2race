import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import ThemeContext from './ThemeContext'
import type {ThemeConfigDto} from '../../api'
import {getEventTheme, getPublicOrganizer} from '@api/sdk.gen.ts'
import Config from '../../Config.ts'
import {
    effectiveTheme,
    initialThemeScope,
    OrganizerTheme,
    ThemeScope,
    themeScopeKey,
} from './themeScopeLogic.ts'
import {readRememberedEvent} from '@components/qrApp/appMemory.ts'

const firstScope = (): ThemeScope => {
    let remembered: string | null = null
    try {
        remembered = readRememberedEvent(localStorage)
    } catch {
        remembered = null
    }
    return initialThemeScope(window.location.pathname, remembered)
}

const DEFAULT_THEME: ThemeConfigDto = {
    primary: {
        main: '#4d9f85',
        light: '#ecfaf7',
    },
    textColor: {
        primary: '#1d1d1d',
        secondary: '#666666',
    },
    actionColors: {
        success: '#cbe694',
        warning: '#f5d9b0',
        error: '#da4d4d',
        info: '#6fb0d4',
    },
    backgroundColor: '#ffffff',
    customFont: {
        enabled: false,
        filename: null,
    },
    customLogo: {
        enabled: false,
        filename: null,
    },
}

/**
 * So lange wartet der erste Paint höchstens auf theme.json (und, wenn die Adresse einen Ausrichter
 * bestimmt, auf dessen Theme). Kommt beides schneller, rendert die App gleich in den richtigen
 * Farben; sonst mit dem, was da ist, und wechselt beim Eintreffen. Verhindert den Blitz in fremden
 * Farben vor dem Laden.
 */
const FIRST_PAINT_TIMEOUT_MS = 400

const injectFont = (fontUrl: string | null) => {
    document.getElementById('custom-font-style')?.remove()
    if (!fontUrl) return
    const styleElement = document.createElement('style')
    styleElement.id = 'custom-font-style'
    styleElement.textContent = `
      @font-face {
        font-family: 'CustomFont';
        src: url('${fontUrl}') format('woff2'),
             url('${fontUrl}') format('woff');
        font-weight: normal;
        font-style: normal;
      }
    `
    document.head.appendChild(styleElement)
}

/** Lädt das Theme eines Kontexts; `null` heißt: kein Ausrichter bestimmbar, es gilt die Installation. */
const loadOrganizerTheme = async (
    scope: NonNullable<ThemeScope>,
): Promise<OrganizerTheme | null> => {
    try {
        if (scope.kind === 'event') {
            const {data} = await getEventTheme({path: {eventId: scope.eventId}})
            return data ? {organizerId: data.organizerId, theme: data.theme} : null
        }
        const {data} = await getPublicOrganizer({path: {shortName: scope.shortName}})
        return data ? {organizerId: data.id, theme: data.theme} : null
    } catch {
        return null
    }
}

interface ThemeProviderProps {
    children: React.ReactNode
}

/**
 * Die eine Stelle, die das Mandanten-Theme anwendet (ADR-0126): das der Installation, oder das des
 * Ausrichters, wenn die Adresse einen bestimmt (Veranstaltung, Einstiegsseite). Ein neuer Kontext
 * wird erst angewendet, wenn sein Theme geladen ist; bis dahin bleibt das bisherige stehen.
 * Verwaltungs- und Renntag-Schichten (`AdminThemeScope`, `LegacyThemeScope`) liegen darüber.
 */
export function ThemeProvider({children}: ThemeProviderProps) {
    const [installation, setInstallation] = useState<ThemeConfigDto | null>(null)
    const [scope, setScopeState] = useState<ThemeScope>(firstScope)
    // Das angewendete Ausrichter-Theme samt Schlüssel seines Kontexts (undefined = noch nichts aufgelöst).
    const [applied, setApplied] = useState<
        {key: string | null; organizer: OrganizerTheme | null} | undefined
    >(() => (scope === null ? {key: null, organizer: null} : undefined))
    const [waitedLongEnough, setWaitedLongEnough] = useState(false)
    const cache = useRef(new Map<string, OrganizerTheme | null>())
    const currentKey = useRef<string | null>(themeScopeKey(scope))

    useEffect(() => {
        const timer = window.setTimeout(() => setWaitedLongEnough(true), FIRST_PAINT_TIMEOUT_MS)
        return () => window.clearTimeout(timer)
    }, [])

    const loadInstallation = useCallback(async () => {
        try {
            const response = await fetch(Config.themeUrl)
            if (!response.ok) {
                console.warn('Failed to load theme, using defaults')
                setInstallation(DEFAULT_THEME)
                return
            }
            setInstallation(await response.json())
        } catch (error) {
            console.error('Error loading theme:', error)
            setInstallation(DEFAULT_THEME)
        }
    }, [])

    const resolveScope = useCallback(async (next: ThemeScope, force: boolean) => {
        const key = themeScopeKey(next)
        currentKey.current = key
        if (next === null || key === null) {
            setApplied({key: null, organizer: null})
            return
        }
        if (!force && cache.current.has(key)) {
            setApplied({key, organizer: cache.current.get(key) ?? null})
            return
        }
        const organizer = await loadOrganizerTheme(next)
        cache.current.set(key, organizer)
        // Nur anwenden, wenn der Kontext inzwischen nicht gewechselt hat.
        if (currentKey.current === key) setApplied({key, organizer})
    }, [])

    useEffect(() => {
        void loadInstallation()
    }, [loadInstallation])

    useEffect(() => {
        void resolveScope(scope, false)
    }, [scope, resolveScope])

    const setScope = useCallback((next: ThemeScope) => {
        setScopeState(prev => (themeScopeKey(prev) === themeScopeKey(next) ? prev : next))
    }, [])

    const reloadTheme = useCallback(async () => {
        await loadInstallation()
        await resolveScope(scope, true)
    }, [loadInstallation, resolveScope, scope])

    const installationConfig = installation ?? (waitedLongEnough ? DEFAULT_THEME : null)
    const ready = installationConfig !== null && (applied !== undefined || waitedLongEnough)

    const effective = useMemo(
        () =>
            installationConfig === null
                ? null
                : effectiveTheme(installationConfig, applied?.organizer ?? null, {
                      apiBaseUrl: Config.api.baseUrl,
                      logosUrl: Config.logosUrl,
                      fontsUrl: Config.fontsUrl,
                  }),
        [installationConfig, applied],
    )

    useEffect(() => {
        if (effective) injectFont(effective.fontUrl)
    }, [effective])

    const contextValue = useMemo(
        () => ({
            themeConfig: ready ? (effective?.config ?? null) : null,
            logoUrl: effective?.logoUrl ?? null,
            installationThemeConfig: installation,
            organizerId: applied?.organizer?.organizerId ?? null,
            reloadTheme,
            setScope,
        }),
        [ready, effective, installation, applied, reloadTheme, setScope],
    )

    return (
        <ThemeContext.Provider value={contextValue}>
            {ready ? children : null}
        </ThemeContext.Provider>
    )
}
