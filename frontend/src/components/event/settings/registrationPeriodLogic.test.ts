import {describe, expect, it} from 'vitest'
import {registrationPeriodSummary} from './registrationPeriodLogic.ts'

const from = '2026-11-20T08:00:00'
const to = '2026-11-28T17:00:00'
const lateTo = '2026-11-29T12:00:00'
const at = (iso: string) => new Date(iso)
const base = 'settings.raceOffice.registrationPeriod.summary'

describe('registrationPeriodSummary', () => {
    it('ohne Werte: Meldung geschlossen', () => {
        expect(registrationPeriodSummary({}, at('2026-11-25T12:00:00'))).toEqual({
            key: `${base}.notOpened`,
            params: {},
        })
        // Ohne „Meldung ab“ öffnet die Meldung nie, auch mit Schluss.
        expect(registrationPeriodSummary({to}, at('2026-11-25T12:00:00')).key).toBe(
            `${base}.notOpened`,
        )
    })

    it('vor Beginn: nennt Beginn, Schluss und Nachmeldung', () => {
        const now = at('2026-11-19T12:00:00')
        expect(registrationPeriodSummary({from, to, lateTo}, now)).toEqual({
            key: `${base}.beforeWithLate`,
            params: {from, to, lateTo},
        })
        expect(registrationPeriodSummary({from, to}, now)).toEqual({
            key: `${base}.before`,
            params: {from, to},
        })
        expect(registrationPeriodSummary({from}, now)).toEqual({
            key: `${base}.beforeOpenEnd`,
            params: {from},
        })
    })

    it('offen: regulär bis zum Schluss, danach Nachmeldung oder geschlossen', () => {
        const now = at('2026-11-25T12:00:00')
        expect(registrationPeriodSummary({from, to, lateTo}, now)).toEqual({
            key: `${base}.regularWithLate`,
            params: {to, lateTo},
        })
        expect(registrationPeriodSummary({from, to}, now)).toEqual({
            key: `${base}.regular`,
            params: {to},
        })
        expect(registrationPeriodSummary({from}, now)).toEqual({
            key: `${base}.regularOpenEnd`,
            params: {},
        })
    })

    it('Nachmeldung: zwischen Schluss und „Nachmeldung bis“', () => {
        expect(registrationPeriodSummary({from, to, lateTo}, at('2026-11-28T20:00:00'))).toEqual({
            key: `${base}.late`,
            params: {lateTo},
        })
    })

    it('geschlossen: nach dem Schluss ohne Nachmeldung bzw. nach der Nachmeldung', () => {
        expect(registrationPeriodSummary({from, to}, at('2026-11-28T20:00:00'))).toEqual({
            key: `${base}.closed`,
            params: {},
        })
        expect(registrationPeriodSummary({from, to, lateTo}, at('2026-11-30T08:00:00')).key).toBe(
            `${base}.closed`,
        )
    })

    it('Schluss vor Beginn: sagt, dass die Meldung nie offen ist', () => {
        expect(
            registrationPeriodSummary({from: to, to: from}, at('2026-11-25T12:00:00')),
        ).toEqual({key: `${base}.toBeforeFrom`, params: {}})
    })

    it('Nachmeldung bis vor dem Schluss: keine Nachmeldung', () => {
        expect(
            registrationPeriodSummary({from, to, lateTo: from}, at('2026-11-19T12:00:00')),
        ).toEqual({key: `${base}.lateBeforeTo`, params: {}})
    })
})
