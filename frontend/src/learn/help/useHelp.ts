import {useCallback, useEffect, useMemo, useState} from 'react'
import {useTranslation} from 'react-i18next'
import type {ParseKeys} from 'i18next'
import {useLocation} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {browserStore, readLastEvent} from '@utils/navigation/lastEvent.ts'
import type {HelpContent} from './content/types.ts'
import {buildIndex, SearchDoc} from './search.ts'
import {eventIdOfPath, TargetContext} from './links.ts'

/**
 * Die Texte der Hilfe liegen je Sprache in einer eigenen Datei und werden erst geladen, wenn jemand die Hilfe
 * öffnet (ADR-0136). Einmal geladen, bleiben sie für die Sitzung im Speicher.
 */
export type HelpLanguage = 'de' | 'en' | 'da'

const LOADERS: Record<HelpLanguage, () => Promise<{default: HelpContent}>> = {
    de: () => import('./content/de.ts'),
    en: () => import('./content/en.ts'),
    da: () => import('./content/da.ts'),
}

const cache = new Map<HelpLanguage, HelpContent>()

export const helpLanguageOf = (language: string): HelpLanguage =>
    language.startsWith('en') ? 'en' : language.startsWith('da') ? 'da' : 'de'

export const loadHelpContent = async (language: HelpLanguage): Promise<HelpContent> => {
    const known = cache.get(language)
    if (known) return known
    const content = (await LOADERS[language]()).default
    cache.set(language, content)
    return content
}

export type HelpState =
    | {status: 'loading'}
    | {status: 'error'; retry: () => void}
    | {status: 'ready'; content: HelpContent; index: SearchDoc[]}

/** Bezeichnung der Oberfläche zu einem Schlüssel aus den Hilfetexten (`[[schlüssel]]`). */
export const useLabel = () => {
    const {t} = useTranslation()
    return useCallback((key: string): string => String(t(key as ParseKeys)), [t])
}

/** Lädt die Hilfe der Sprache der Oberfläche; `enabled: false` lädt nichts (geschlossene Schublade). */
export function useHelp(enabled = true): HelpState {
    const {i18n} = useTranslation()
    const language = helpLanguageOf(i18n.language)
    const label = useLabel()
    const [attempt, setAttempt] = useState(0)
    const [loaded, setLoaded] = useState<{language: HelpLanguage; content: HelpContent} | null>(
        () => {
            const known = cache.get(language)
            return known ? {language, content: known} : null
        },
    )
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!enabled) return
        let current = true
        setFailed(false)
        loadHelpContent(language).then(
            content => current && setLoaded({language, content}),
            () => current && setFailed(true),
        )
        return () => {
            current = false
        }
    }, [enabled, language, attempt])

    const content = loaded?.language === language ? loaded.content : null
    const retry = useCallback(() => setAttempt(n => n + 1), [])
    return useMemo((): HelpState => {
        if (content) return {status: 'ready', content, index: buildIndex(content, label)}
        if (failed) return {status: 'error', retry}
        return {status: 'loading'}
    }, [content, label, failed, retry])
}

/** Wohin „Dorthin“ führt: die Veranstaltung der Adresse, sonst die zuletzt geöffnete. */
export function useTargetContext(): TargetContext {
    const user = useUser()
    const path = useLocation({select: location => location.pathname})
    return useMemo(
        () => ({
            loggedIn: user.loggedIn,
            eventId: user.loggedIn ? (eventIdOfPath(path) ?? readLastEvent(browserStore())) : null,
            userId: user.loggedIn ? user.id : undefined,
            clubId: user.loggedIn ? user.clubId : undefined,
        }),
        [user, path],
    )
}
