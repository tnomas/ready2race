import {describe, expect, it} from 'vitest'
import {AMOUNT_PATTERN, amountToInput, parseAmount} from './materialBillingLogic.ts'

describe('Betrag je Tag', () => {
    it('liest Komma und Punkt', () => {
        expect(parseAmount('45')).toBe(45)
        expect(parseAmount('45,5')).toBe(45.5)
        expect(parseAmount(' 45.50 ')).toBe(45.5)
    })

    it('leer oder kein Betrag heißt: ohne Betrag', () => {
        expect(parseAmount('')).toBeUndefined()
        expect(parseAmount('   ')).toBeUndefined()
        expect(parseAmount(undefined)).toBeUndefined()
        expect(parseAmount('45 €')).toBeUndefined()
    })

    it('lehnt Negatives, drei Nachkommastellen und Text ab', () => {
        expect(AMOUNT_PATTERN.test('-5')).toBe(false)
        expect(AMOUNT_PATTERN.test('4,555')).toBe(false)
        expect(AMOUNT_PATTERN.test('nach Absprache')).toBe(false)
        expect(AMOUNT_PATTERN.test('1.000,00')).toBe(false)
    })

    it('zeigt den gespeicherten Betrag in der Schreibweise der Sprache', () => {
        expect(amountToInput(45.5, 'de')).toBe('45,50')
        expect(amountToInput(45.5, 'da')).toBe('45,50')
        expect(amountToInput(45.5, 'en')).toBe('45.50')
        expect(amountToInput(undefined, 'de')).toBe('')
    })
})
