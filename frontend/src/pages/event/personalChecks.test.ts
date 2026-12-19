import {expect, test} from 'vitest'
import {personalChecks} from './personalChecks'
import {EVENT_APPS} from './eventApps'
import de from '@i18n/de/translations.json'
import en from '@i18n/en/translations.json'
import da from '@i18n/da/translations.json'

test('Häkchen bleiben auf Konto, Veranstaltung und Bereich begrenzt', () => {
    const data = new Map<string, string>()
    const store = {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => data.set(k, v),
        removeItem: (k: string) => data.delete(k),
    }
    const checks = personalChecks(store, 'a', 'e')
    expect(checks.write('planning', true)).toBe(true)
    expect(personalChecks(store, 'a', 'e').read('planning')).toBe(true)
    expect(personalChecks(store, 'b', 'e').read('planning')).toBe(false)
    expect(personalChecks(store, 'a', 'f').read('planning')).toBe(false)
    expect(checks.read('results')).toBe(false)
    checks.write('results', true)
    checks.write('planning', false)
    expect(checks.read('planning')).toBe(false)
    expect(checks.read('results')).toBe(true)
})
test('ohne Speicher bleiben Fehler erkennbar', () => {
    const fail = () => {
        throw new Error()
    }
    for (const store of [null, {getItem: fail, setItem: fail, removeItem: fail}]) {
        const checks = personalChecks(store, 'a', 'e')
        expect(checks.read('team')).toBe(false)
        expect(checks.write('team', true)).toBe(false)
        expect(checks.write('team', false)).toBe(false)
    }
})
test('jede Aufgabe hat eine eindeutige Bereichskennung und drei Übersetzungen', () => {
    const ids = EVENT_APPS.flatMap(a => a.areas.map(area => area.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids)
        for (const lang of [de, en, da]) expect(lang.personalChecks[id]).toBeTruthy()
})
