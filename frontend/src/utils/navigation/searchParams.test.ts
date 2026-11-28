import {describe, expect, it} from 'vitest'
import {validateAdministrationSearch, validateEventIndexSearch} from './searchParams.ts'

describe('validateEventIndexSearch', () => {
    it('übernimmt gültigen Bereich und Tag', () => {
        expect(validateEventIndexSearch({tab: 'schedule', day: '2026-08-14'})).toEqual({
            tab: 'schedule',
            day: '2026-08-14',
        })
        expect(validateEventIndexSearch({tab: 'schedule', day: 'all'})).toEqual({
            tab: 'schedule',
            day: 'all',
        })
    })

    it('öffnet „Hinweis schalten" nur mit notice=true', () => {
        expect(validateEventIndexSearch({tab: 'schedule', notice: true}).notice).toBe(true)
        expect(validateEventIndexSearch({tab: 'schedule', notice: 'true'}).notice).toBe(true)
        expect(validateEventIndexSearch({tab: 'schedule', notice: 'ja'}).notice).toBeUndefined()
    })

    it('verwirft unbekannte Bereiche und kaputte Tage', () => {
        const result = validateEventIndexSearch({tab: 'xyz', day: 'morgen'})
        expect(result.tab).toBeUndefined()
        expect(result.day).toBeUndefined()
    })

    it('verwirft die alten Bereiche Übersicht und Betrieb (⇒ Startseite)', () => {
        expect(validateEventIndexSearch({tab: 'general'}).tab).toBeUndefined()
        expect(validateEventIndexSearch({tab: 'betrieb'}).tab).toBeUndefined()
        expect(validateEventIndexSearch({tab: 'stations'}).tab).toBe('stations')
    })

    it('kommt ohne Search aus (alte Links)', () => {
        const result = validateEventIndexSearch({})
        expect(result.tab).toBeUndefined()
        expect(result.day).toBeUndefined()
    })

    it('lässt fremde Schlüssel nicht durch', () => {
        expect(Object.keys(validateEventIndexSearch({tab: 'general', foo: 'bar'})).sort()).toEqual([
            'day',
            'notice',
            'pane',
            'settings',
            'tab',
        ])
    })

    it('übernimmt die Seitenfläche der Einstellungen (ADR-0116)', () => {
        expect(
            validateEventIndexSearch({settings: 'raceOffice.cash', pane: 'device'}),
        ).toMatchObject({
            settings: 'raceOffice.cash',
            pane: 'device',
        })
        expect(validateEventIndexSearch({settings: '', pane: 'x'})).toMatchObject({
            settings: undefined,
            pane: undefined,
        })
        expect(validateEventIndexSearch({tab: 'settings'}).tab).toBeUndefined()
    })
})

describe('validateAdministrationSearch', () => {
    it('übernimmt bekannte Reiter', () => {
        expect(validateAdministrationSearch({tab: 'smtp'}).tab).toBe('smtp')
        expect(validateAdministrationSearch({tab: 'theme'}).tab).toBe('theme')
    })

    it('verwirft unbekannte Reiter', () => {
        expect(validateAdministrationSearch({tab: 'emailTemplates'}).tab).toBeUndefined()
        // Seit B4b auf der Seite „Ausrichter“: alte Links fallen auf den ersten Reiter.
        expect(validateAdministrationSearch({tab: 'email-templates'}).tab).toBeUndefined()
        expect(validateAdministrationSearch({tab: 2}).tab).toBeUndefined()
        expect(validateAdministrationSearch({}).tab).toBeUndefined()
    })
})
