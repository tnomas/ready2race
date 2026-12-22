import {describe, expect, it} from 'vitest'
import {
    clearSessionExpired,
    noteSessionExpired,
    SESSION_EXPIRED_KEY,
    wasSessionExpired,
} from './sessionExpiry.ts'

const memoryStore = () => {
    const values = new Map<string, string>()
    return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
        removeItem: (key: string) => void values.delete(key),
    }
}

describe('sessionExpiry', () => {
    it('ohne Vermerk ist nichts abgelaufen', () => {
        expect(wasSessionExpired(memoryStore(), 1_000)).toBe(false)
    })

    it('merkt sich die abgelaufene Sitzung, bis sie quittiert wird', () => {
        const store = memoryStore()
        noteSessionExpired(store, 1_000)
        expect(wasSessionExpired(store, 60_000)).toBe(true)
        clearSessionExpired(store)
        expect(wasSessionExpired(store, 60_000)).toBe(false)
    })

    it('gilt nach zwölf Stunden nicht mehr', () => {
        const store = memoryStore()
        noteSessionExpired(store, 0 + 1)
        expect(wasSessionExpired(store, 12 * 60 * 60 * 1000 + 2)).toBe(false)
    })

    it('ignoriert einen unlesbaren Vermerk', () => {
        const store = memoryStore()
        store.setItem(SESSION_EXPIRED_KEY, 'gestern')
        expect(wasSessionExpired(store, 1_000)).toBe(false)
    })

    it('übersteht einen gesperrten Speicher', () => {
        const broken = {
            getItem: () => {
                throw new Error('gesperrt')
            },
            setItem: () => {
                throw new Error('gesperrt')
            },
            removeItem: () => {
                throw new Error('gesperrt')
            },
        }
        expect(() => noteSessionExpired(broken, 1)).not.toThrow()
        expect(wasSessionExpired(broken, 2)).toBe(false)
    })
})
