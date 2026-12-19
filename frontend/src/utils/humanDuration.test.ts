import {describe, expect, it} from 'vitest'
import {formatHumanDuration, humanDuration} from './humanDuration.ts'

describe('humanDuration', () => {
    it('bleibt unter 90 Minuten bei Minuten', () => {
        expect(humanDuration(0)).toEqual({unit: 'minutes', count: 0})
        expect(humanDuration(35)).toEqual({unit: 'minutes', count: 35})
        expect(humanDuration(89)).toEqual({unit: 'minutes', count: 89})
    })

    it('wechselt ab 90 Minuten auf gerundete Stunden', () => {
        expect(humanDuration(90)).toEqual({unit: 'hours', count: 2})
        expect(humanDuration(100)).toEqual({unit: 'hours', count: 2})
        expect(humanDuration(5 * 60)).toEqual({unit: 'hours', count: 5})
        expect(humanDuration(48 * 60 - 1)).toEqual({unit: 'hours', count: 48})
    })

    it('wechselt ab 48 Stunden auf gerundete Tage', () => {
        expect(humanDuration(48 * 60)).toEqual({unit: 'days', count: 2})
        // Die Zahlen aus dem Befund: „Läuft · 50439 min“, „Überfällig · 50417 min“.
        expect(humanDuration(50439)).toEqual({unit: 'days', count: 35})
        expect(humanDuration(50417)).toEqual({unit: 'days', count: 35})
    })

    it('macht aus Negativem und Unlesbarem null Minuten', () => {
        expect(humanDuration(-5)).toEqual({unit: 'minutes', count: 0})
        expect(humanDuration(Number.NaN)).toEqual({unit: 'minutes', count: 0})
        expect(humanDuration(Number.POSITIVE_INFINITY)).toEqual({unit: 'minutes', count: 0})
    })

    it('rundet Bruchteile von Minuten', () => {
        expect(humanDuration(12.4)).toEqual({unit: 'minutes', count: 12})
    })
})

describe('formatHumanDuration', () => {
    it('reicht Schlüssel und Zahl der Einheit an die Übersetzung', () => {
        const t = (key: string, values: {count: number}) => `${key}:${values.count}`
        expect(formatHumanDuration(t, 35)).toBe('common.duration.minutes:35')
        expect(formatHumanDuration(t, 300)).toBe('common.duration.hours:5')
        expect(formatHumanDuration(t, 50439)).toBe('common.duration.days:35')
    })
})
