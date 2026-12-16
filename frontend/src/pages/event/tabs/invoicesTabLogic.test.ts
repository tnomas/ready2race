import {describe, expect, it} from 'vitest'
import {dueDateForInvoiceType, invoiceDeadlineProblem} from './invoicesTabLogic.ts'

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

describe('Meldeschluss vor dem Rechnungslauf', () => {
    const event = {
        registrationAvailableTo: '2026-10-12T12:00:00',
        lateRegistrationAvailableTo: '2026-10-15T12:00:00',
    }
    const end = Date.parse(event.registrationAvailableTo)
    it('sperrt auch vor Meldebeginn und prüft Nachmeldungen getrennt', () => {
        expect(invoiceDeadlineProblem('REGULAR', event, end - 1)).toBe('EVENT_REGISTRATION_ONGOING')
        expect(invoiceDeadlineProblem('REGULAR', event, end)).toBeNull()
        expect(invoiceDeadlineProblem('LATE', event, end)).toBe('EVENT_REGISTRATION_ONGOING')
        expect(
            invoiceDeadlineProblem('LATE', event, Date.parse(event.lateRegistrationAvailableTo)),
        ).toBeNull()
    })
    it('bleibt ohne gültigen Meldeschluss gesperrt', () => {
        expect(invoiceDeadlineProblem('REGULAR', {})).toBe('MISSING_DEADLINE')
        expect(invoiceDeadlineProblem('LATE', {...event, lateRegistrationAvailableTo: '?'})).toBe(
            'MISSING_DEADLINE',
        )
    })
})
