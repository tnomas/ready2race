import {useEffect, useState} from 'react'
import type {RequestResult} from '@hey-api/client-fetch'
import {useFetch} from '@utils/hooks'

/** Je Datenquelle und Veranstaltung nur die letzte bestätigte Antwort im Speicher halten. */
export function useGuideSource<T, E>(
    id: string,
    enabled: boolean,
    request: (signal: AbortSignal) => RequestResult<T, E, false>,
    interval = 120000,
    refreshOnline = true,
) {
    const [snapshot, setSnapshot] = useState<{id: string; data: T; asOf: number} | null>(null)
    const [failure, setFailure] = useState<string | null>(null)
    useEffect(() => {
        if (!enabled) {
            setSnapshot(null)
            setFailure(null)
        }
    }, [enabled])
    const {pending, reload} = useFetch(request, {
        preCondition: () => enabled,
        deps: [id, enabled, interval],
        timeoutMs: 30_000,
        autoReloadInterval: interval,
        onResponse: ({data, response}) => {
            if (data != null && response.ok) {
                setSnapshot({id, data, asOf: Date.now()})
                setFailure(null)
            } else {
                if (response.status < 500) setSnapshot(null)
                setFailure(id)
            }
        },
        onPanic: () => setFailure(id),
    })
    // Der Zeitplan wird bei Netzrückkehr bereits vom gemeinsamen Änderungskanal geweckt.
    useEffect(() => {
        if (!enabled || !refreshOnline || pending) return
        window.addEventListener('online', reload)
        return () => window.removeEventListener('online', reload)
    }, [enabled, refreshOnline, pending, reload])
    const current = enabled && snapshot?.id === id ? snapshot : null
    const failed = enabled && failure === id
    return {
        pending,
        reload,
        data: current?.data ?? null,
        asOf: current?.asOf,
        stale: failed && !!current,
        error: failed && !current,
    }
}
