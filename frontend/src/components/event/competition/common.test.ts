import {describe, expect, it} from 'vitest'
import {feeReviewLine} from './common.ts'

const money = (amount: number) => amount.toFixed(2).replace('.', ',') + ' €'
const asLate = (amount: string) => `bei Nachmeldung: ${amount}`

describe('feeReviewLine', () => {
    it('nennt den Betrag mit Währung', () => {
        expect(feeReviewLine({label: 'Meldegebühr', amount: '15'}, money, asLate)).toBe(
            'Meldegebühr · 15,00 €',
        )
    })

    it('nennt den abweichenden Nachmeldebetrag, auch mit Komma eingegeben', () => {
        expect(
            feeReviewLine({label: 'Meldegebühr', amount: '15', lateAmount: '22,5'}, money, asLate),
        ).toBe('Meldegebühr · 15,00 € (bei Nachmeldung: 22,50 €)')
    })

    it('lässt einen leeren oder gleichen Nachmeldebetrag weg', () => {
        expect(feeReviewLine({label: 'A', amount: '15', lateAmount: ' '}, money, asLate)).toBe(
            'A · 15,00 €',
        )
        expect(feeReviewLine({label: 'A', amount: '15', lateAmount: '15'}, money, asLate)).toBe(
            'A · 15,00 €',
        )
    })

    it('lässt einen unlesbaren Betrag stehen, wie er eingegeben wurde', () => {
        expect(feeReviewLine({label: 'A', amount: 'abc'}, money, asLate)).toBe('A · abc')
    })
})
