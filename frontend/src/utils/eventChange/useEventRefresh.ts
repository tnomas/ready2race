import {useEffect, useState} from 'react'
import {stretchedPollMs} from './eventChangePush'
import {useEventChangeSocket} from './useEventChangeSocket'
import {useRefreshAfterChange} from './useRefreshAfterChange'

/** Eine langsame Antwort auch bei weiteren Änderungen und Kanalwechseln abwarten.
 * Nach einer Dialogpause lädt der Aufrufer über die Abrufabhängigkeiten nach.
 */
export function useEventRefresh(
    eventId: string,
    interval: number | undefined,
    pending: boolean,
    reload: () => void,
) {
    const [version, notify] = useState(0)
    const enabled = interval !== undefined
    const refresh = () => notify(n => n + 1)
    const {connected} = useEventChangeSocket(enabled ? eventId : null, refresh)
    const [visible, setVisible] = useState(() => !document.hidden)
    useEffect(() => {
        const visibility = () => {
            setVisible(!document.hidden)
            if (!document.hidden) refresh()
        }
        const online = () => {
            if (!document.hidden) refresh()
        }
        document.addEventListener('visibilitychange', visibility)
        window.addEventListener('online', online)
        return () => {
            document.removeEventListener('visibilitychange', visibility)
            window.removeEventListener('online', online)
        }
    }, [])
    useRefreshAfterChange(version, enabled && visible, pending, reload)
    useEffect(() => {
        if (interval === undefined || !visible || pending) return
        const timer = window.setTimeout(refresh, stretchedPollMs(interval, connected))
        return () => window.clearTimeout(timer)
    }, [interval, visible, pending, connected])
}
