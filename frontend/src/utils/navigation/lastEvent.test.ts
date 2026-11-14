import {describe, expect, test} from 'vitest'
import {
    forgetLastEvent,
    LAST_EVENT_KEY,
    forgetsLastEvent,
    readLastEvent,
    writeLastEvent,
} from './lastEvent.ts'
import type {WebStorageLike} from '@contexts/user/sessionToken.ts'

const memoryStore = (): WebStorageLike & {data: Map<string, string>} => {
    const data = new Map<string, string>()
    return {
        data,
        getItem: key => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
        removeItem: key => void data.delete(key),
    }
}

const throwingStore: WebStorageLike = {
    getItem: () => {
        throw new Error('SecurityError')
    },
    setItem: () => {
        throw new Error('QuotaExceeded')
    },
    removeItem: () => {
        throw new Error('SecurityError')
    },
}

describe('Gemerkte Veranstaltung', () => {
    test('schreiben, lesen, vergessen', () => {
        const store = memoryStore()
        expect(readLastEvent(store)).toBeNull()
        writeLastEvent('e1', store)
        expect(store.data.get(LAST_EVENT_KEY)).toBe('e1')
        expect(readLastEvent(store)).toBe('e1')
        forgetLastEvent(store)
        expect(readLastEvent(store)).toBeNull()
    })

    test('ein leerer Eintrag zählt als nichts gemerkt', () => {
        const store = memoryStore()
        store.setItem(LAST_EVENT_KEY, ' ')
        expect(readLastEvent(store)).toBeNull()
    })

    test('ohne oder mit werfendem Speicher funktioniert alles weiter', () => {
        expect(readLastEvent(null)).toBeNull()
        expect(readLastEvent(throwingStore)).toBeNull()
        expect(() => writeLastEvent('e1', throwingStore)).not.toThrow()
        expect(() => forgetLastEvent(throwingStore)).not.toThrow()
        expect(() => writeLastEvent('e1', null)).not.toThrow()
    })
})

describe('Gemerkte Veranstaltung nicht mehr sichtbar', () => {
    test('gemerkt und 403/404 ⇒ vergessen (Landung in der Liste)', () => {
        expect(forgetsLastEvent('e1', 'e1', 404)).toBe(true)
        expect(forgetsLastEvent('e1', 'e1', 403)).toBe(true)
    })
    test('anderer Fehler oder andere Veranstaltung ⇒ Fehler zeigen, nichts vergessen', () => {
        expect(forgetsLastEvent('e1', 'e1', 500)).toBe(false)
        expect(forgetsLastEvent('e1', 'e1', undefined)).toBe(false)
        expect(forgetsLastEvent('e2', 'e1', 404)).toBe(false)
        expect(forgetsLastEvent(null, 'e1', 404)).toBe(false)
    })
})
