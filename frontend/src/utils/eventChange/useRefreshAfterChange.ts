import {useEffect, useRef} from 'react'

/** Eine Folge von Änderungen während des Abrufs genau einmal nachholen.
 * Der laufende Abruf darf auch bei dauerhaft eintreffenden Meldungen fertig werden.
 */
export function useRefreshAfterChange(
    version: number,
    enabled: boolean,
    pending: boolean,
    reload: () => void,
) {
    const seen = useRef(version)
    useEffect(() => {
        if (!enabled) {
            seen.current = version
            return
        }
        if (pending || version === seen.current) return
        seen.current = version
        reload()
    }, [version, enabled, pending, reload])
}
