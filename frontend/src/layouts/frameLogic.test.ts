import {describe, expect, test} from 'vitest'
import {showsPublicFrame, workplaceCoversFrame} from './frameLogic.ts'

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

describe('showsPublicFrame', () => {
    test('ohne Anmeldung trägt der Rahmen den öffentlichen Kopf, ohne Seitenleiste', () => {
        expect(showsPublicFrame(false, false)).toBe(true)
    })

    test('angemeldet bleibt der Rahmen der Verwaltung', () => {
        expect(showsPublicFrame(true, false)).toBe(false)
    })

    test('unter einem Vollbild-Arbeitsplatz gibt es keinen Rahmen, auch nicht den öffentlichen', () => {
        expect(showsPublicFrame(false, true)).toBe(false)
        expect(showsPublicFrame(true, true)).toBe(false)
    })
})
