import {describe, expect, test} from 'vitest'
import {
    forgetLastEvent,
    LAST_EVENT_KEY,
    landingTarget,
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

describe('Landeziel nach Anmeldung und auf /', () => {
    test('gemerkte und sichtbare Veranstaltung', () => {
        expect(landingTarget('e1', true)).toEqual({kind: 'event', eventId: 'e1'})
    })
    test('gemerkt, aber nicht mehr sichtbar ⇒ Liste', () => {
        expect(landingTarget('e1', false)).toEqual({kind: 'events'})
    })
    test('nichts gemerkt ⇒ Liste', () => {
        expect(landingTarget(null, true)).toEqual({kind: 'events'})
    })
})
