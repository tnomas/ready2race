import {describe, expect, it} from 'vitest'
import {formatMoney} from './money.ts'

// Intl trennt Betrag und Zeichen mit einem geschützten Leerzeichen.
const plain = (s: string) => s.replace(/\u00a0/g, ' ')

describe('formatMoney (R-11)', () => {
    it('formatiert in der Sprache der Oberfläche', () => {
        expect(plain(formatMoney(125, 'de'))).toBe('125,00 €')
        expect(plain(formatMoney(1250.5, 'de'))).toBe('1.250,50 €')
        expect(plain(formatMoney(125, 'en'))).toBe('€125.00')
        expect(plain(formatMoney(15, 'da'))).toBe('15,00 €')
    })

    it('nimmt Dezimal-Zeichenketten der API und Sprachvarianten', () => {
        expect(plain(formatMoney('15.00', 'de-DE'))).toBe('15,00 €')
    })
})
