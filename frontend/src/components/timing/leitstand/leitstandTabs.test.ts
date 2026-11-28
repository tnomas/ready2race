import {describe, expect, test} from 'vitest'
import {LEITSTAND_TABS, parseLeitstandTab} from './leitstandTabs.ts'

describe('parseLeitstandTab', () => {
    test('nimmt die Reiter des Leitstands an', () => {
        for (const tab of LEITSTAND_TABS) expect(parseLeitstandTab(tab)).toBe(tab)
        expect(parseLeitstandTab('devices')).toBe('devices')
    })

    test('fällt bei Unbekanntem und ohne Angabe weg (⇒ Übersicht)', () => {
        expect(parseLeitstandTab(undefined)).toBeUndefined()
        expect(parseLeitstandTab('')).toBeUndefined()
        expect(parseLeitstandTab('stations')).toBeUndefined()
        expect(parseLeitstandTab(3)).toBeUndefined()
    })
})
