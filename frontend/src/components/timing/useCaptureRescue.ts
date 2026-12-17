import {useCallback, useEffect, useRef, useState} from 'react'
import {enqueue, type PendingTimeMark} from '@utils/timing/offlineQueue'

type Capture = {item: PendingTimeMark; retryable: boolean}

/** Bleibt im Tab, bis entweder die API oder die lokale Warteschlange bestätigt hat. */
export function useCaptureRescue(eventId: string, station: string) {
    const [memory, update] = useState<Map<string, Capture>>(new Map())
    const [busy, setBusy] = useState(false)
    const lock = useRef(false)
    const remember = useCallback((item: PendingTimeMark, retryable: boolean) => {
        update(prev => new Map(prev).set(item.id, {item, retryable}))
    }, [])
    const confirmed = useCallback((id: string) => {
        update(prev => {
            if (!prev.has(id)) return prev
            const next = new Map(prev)
            next.delete(id)
            return next
        })
    }, [])
    useEffect(() => {
        if (!memory.size) return
        const warn = (e: BeforeUnloadEvent) => {
            e.preventDefault()
            e.returnValue = true
        }
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [memory.size])
    const local = [...memory.values()].filter(
        ({item}) => item.eventId === eventId && item.station === station,
    )
    const items = local.map(c => c.item).sort((a, b) => a.timestampMillis - b.timestampMillis)
    const retry = async () => {
        if (lock.current) return
        lock.current = true
        setBusy(true)
        let saved = 0,
            failed = 0
        try {
            // Solange der direkte POST läuft, darf keine zweite Übertragung gestartet werden.
            for (const {item, retryable} of local) {
                if (!retryable) continue
                try {
                    await enqueue(item)
                    confirmed(item.id)
                    saved++
                } catch {
                    failed++
                }
            }
            return {saved, failed}
        } finally {
            lock.current = false
            setBusy(false)
        }
    }
    return {items, busy, canRetry: local.some(c => c.retryable), remember, confirmed, retry}
}
