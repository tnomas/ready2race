import {describe, expect, test} from 'vitest'
import {workplaceCoversFrame} from './frameLogic.ts'

describe('workplaceCoversFrame', () => {
    test('Regie, Leitstand, Posten-Seite und Erfassung liegen über dem Rahmen', () => {
        expect(workplaceCoversFrame({segment: 'streamPanel'}, false)).toBe(true)
        expect(workplaceCoversFrame({segment: 'timing'}, false)).toBe(true)
    })

    test('Seiten im Rahmen, Startseite und außerhalb einer Veranstaltung: Rahmen bleibt', () => {
        expect(workplaceCoversFrame({segment: null}, false)).toBe(false)
        expect(workplaceCoversFrame({segment: 'settings'}, false)).toBe(false)
        expect(workplaceCoversFrame({segment: 'liveDashboard'}, false)).toBe(false)
        expect(workplaceCoversFrame(null, false)).toBe(false)
    })

    test('abgeschaltete App: der Rahmen zeigt den Zustand und bleibt bedienbar', () => {
        expect(workplaceCoversFrame({segment: 'timing'}, true)).toBe(false)
    })
})
