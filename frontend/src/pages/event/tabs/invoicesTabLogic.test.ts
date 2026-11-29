import {describe, expect, it} from 'vitest'
import {dueDateForInvoiceType} from './invoicesTabLogic.ts'

describe('dueDateForInvoiceType', () => {
    const event = {paymentDueBy: '2026-12-13', latePaymentDueBy: '2026-12-20'}

    it('Meldungen nehmen das Zahlungsziel der Meldegebühren, Nachmeldungen das der Nachmeldegebühren', () => {
        expect(dueDateForInvoiceType('REGULAR', event)).toBe('2026-12-13')
        expect(dueDateForInvoiceType('LATE', event)).toBe('2026-12-20')
    })

    it('ohne gesetztes Zahlungsziel gibt es keins – dann gilt der 14-Tage-Standard', () => {
        // Befund D-5: Der Dialog warnte vor dem Standard, obwohl beide Ziele gesetzt waren.
        expect(dueDateForInvoiceType('REGULAR', {})).toBeUndefined()
        expect(dueDateForInvoiceType('LATE', {paymentDueBy: '2026-12-13'})).toBeUndefined()
    })
})
