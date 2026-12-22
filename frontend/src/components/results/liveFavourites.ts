import type {WebStorageLike} from '@contexts/user/sessionToken'
import type {LiveMatchInfo} from '@api/types.gen'

export function liveFavourites(eventId: string, store: WebStorageLike | null) {
    const key = 'live.favourites.' + eventId
    return {
        key,
        read(): Set<string> {
            try {
                const raw: unknown = JSON.parse(store?.getItem(key) ?? '[]')
                if (Array.isArray(raw))
                    return new Set(
                        raw.filter((v): v is string => typeof v === 'string' && v.length > 0),
                    )
            } catch {
                /* Defekte Einträge ignorieren. */
            }
            return new Set()
        },
        write(ids: Set<string>) {
            if (!store) return false
            try {
                if (ids.size) store.setItem(key, JSON.stringify([...ids]))
                else store.removeItem(key)
                return true
            } catch {
                return false
            }
        },
    }
}
export const favouriteMatches = <T extends Pick<LiveMatchInfo, 'competitionId' | 'name'>>(
    matches: T[],
    ids: Set<string>,
) => matches.filter(m => m.name == null && m.competitionId && ids.has(m.competitionId))
