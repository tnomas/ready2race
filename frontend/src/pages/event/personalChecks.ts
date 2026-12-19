import type {WebStorageLike} from '@contexts/user/sessionToken'
import type {EventAreaId} from './eventApps'

export function personalChecks(store: WebStorageLike | null, userId: string, eventId: string) {
    // Ein Schlüssel pro Aufgabe. Zwei Fenster können verschiedene Punkte unabhängig abhaken.
    const key = (area: EventAreaId) => JSON.stringify(['personalChecks', userId, eventId, area])
    return {
        key,
        read(area: EventAreaId) {
            try {
                return store?.getItem(key(area)) === '1'
            } catch {
                return false
            }
        },
        write(area: EventAreaId, done: boolean) {
            if (!store) return false
            try {
                if (done) store.setItem(key(area), '1')
                else store.removeItem(key(area))
                return true
            } catch {
                return false
            }
        },
    }
}
