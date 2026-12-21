import {useEffect, useState} from 'react'

/**
 * Ob der Browser gerade eine Verbindung meldet. `navigator.onLine` kennt nur „irgendein Netz“, kein
 * erreichbares Backend – für den Hinweis „Kein Netz“ der Helfer-App reicht das: Er soll erklären, warum
 * ein Scan nichts lädt, bevor jemand dreimal auf denselben Knopf tippt.
 */
export const useOnline = (): boolean => {
    const [online, setOnline] = useState(() => navigator.onLine)
    useEffect(() => {
        const update = () => setOnline(navigator.onLine)
        window.addEventListener('online', update)
        window.addEventListener('offline', update)
        return () => {
            window.removeEventListener('online', update)
            window.removeEventListener('offline', update)
        }
    }, [])
    return online
}
