import {describe, expect, it} from 'vitest'
import {
    validateAdministrationSearch,
    validateEventIndexSearch,
    settingsCarry,
    validateEventSettingsSearch,
} from './searchParams.ts'

describe('validateEventIndexSearch', () => {
    it('akzeptiert ausschließlich Zeitfenster und Laufkennungen im Zeitplan', () => {
        const run = 'match:ad260000-0000-0000-0000-000000000001'
        expect(validateEventIndexSearch({tab: 'schedule', run}).run).toBe(run)
        expect(
            validateEventIndexSearch({tab: 'schedule', run: run.replace('match', 'slot')}).run,
        ).toBe(run.replace('match', 'slot'))
        for (const invalid of ['slot:0', 'xxx', ['match'], run + '?', null])
            expect(validateEventIndexSearch({tab: 'schedule', run: invalid}).run).toBeUndefined()
        expect(validateEventIndexSearch({tab: 'organization', run}).run).toBeUndefined()
    })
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

    it('verwirft die alten Bereiche Übersicht, Betrieb und Posten (⇒ Weiterleitung der Route)', () => {
        expect(validateEventIndexSearch({tab: 'general'}).tab).toBeUndefined()
        expect(validateEventIndexSearch({tab: 'betrieb'}).tab).toBeUndefined()
        expect(validateEventIndexSearch({tab: 'stations'}).tab).toBeUndefined()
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
            'run',
            'tab',
        ])
    })

    it('kennt die Seitenfläche nicht mehr (alte Adressen leiten im beforeLoad weiter)', () => {
        expect(validateEventIndexSearch({settings: 'raceOffice.cash', pane: 'device'})).toEqual({
            tab: undefined,
            day: undefined,
            notice: undefined,
        })
        expect(validateEventIndexSearch({tab: 'settings'}).tab).toBeUndefined()
    })
})

describe('validateEventSettingsSearch', () => {
    it('übernimmt Rückweg und Anbieter, sonst nichts', () => {
        expect(
            validateEventSettingsSearch({from: '/event/e1?tab=invoices', provider: 'p1', x: 1}),
        ).toEqual({from: '/event/e1?tab=invoices', provider: 'p1', focus: undefined})
        expect(validateEventSettingsSearch({from: '', provider: 3})).toEqual({
            from: undefined,
            provider: undefined,
            focus: undefined,
        })
    })

    it('übernimmt das Sprungziel der Suche', () => {
        expect(validateEventSettingsSearch({focus: 'cash.bankAccount'}).focus).toBe(
            'cash.bankAccount',
        )
        expect(validateEventSettingsSearch({focus: ''}).focus).toBeUndefined()
        expect(validateEventSettingsSearch({focus: 7}).focus).toBeUndefined()
    })

    it('settingsCarry lässt das Sprungziel weg', () => {
        expect(settingsCarry({from: '/x', provider: 'p', focus: 'cash.bankAccount'})).toEqual({
            from: '/x',
            provider: 'p',
        })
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
