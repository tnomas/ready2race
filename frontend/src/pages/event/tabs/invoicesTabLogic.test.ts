import {describe, expect, it} from 'vitest'
import {
    cashStatus,
    CashStatusFacts,
    cashStatusTone,
    dueDateForInvoiceType,
    invoiceDeadlineProblem,
} from './invoicesTabLogic.ts'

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

describe('cashStatus', () => {
    const now = Date.parse('2027-01-10T12:00:00')
    const facts: CashStatusFacts = {
        test: false,
        producing: false,
        registrationCount: 9,
        bankAccount: true,
        registrationAvailableTo: '2027-01-05T00:00:00',
        lateRegistrationAvailableTo: undefined,
        invoicesProduced: undefined,
        lateInvoicesProduced: undefined,
        hasLateRegistrations: false,
    }
    const status = (change: Partial<CashStatusFacts>) => cashStatus({...facts, ...change}, now)

    it('lädt nach Meldeschluss mit Meldungen und Bankverbindung zum Rechnungslauf ein', () => {
        expect(status({})).toBe('ready')
        expect(cashStatusTone('ready')).toBe('action')
    })

    it('nennt zuerst, was den Lauf verhindert', () => {
        expect(status({test: true})).toBe('test')
        expect(status({bankAccount: false})).toBe('noBank')
        expect(status({registrationAvailableTo: undefined})).toBe('noDeadline')
        expect(cashStatusTone('noBank')).toBe('warning')
    })

    it('wartet auf den Meldeschluss und auf Meldungen', () => {
        expect(status({registrationAvailableTo: '2027-01-20T00:00:00'})).toBe('ongoing')
        expect(status({registrationCount: 0})).toBe('noRegistrations')
    })

    it('behauptet nichts, solange die Bankverbindung lädt', () => {
        expect(status({bankAccount: null})).toBeNull()
    })

    it('meldet den laufenden Rechnungslauf vor allem anderen außer der Testveranstaltung', () => {
        expect(status({producing: true, bankAccount: false})).toBe('producing')
    })

    it('führt nach den Rechnungen der Meldungen zu den Nachmeldungen', () => {
        const produced = {invoicesProduced: '2027-01-06T10:00:00'}
        expect(status(produced)).toBe('done')
        expect(status({...produced, lateRegistrationAvailableTo: '2027-01-20T00:00:00'})).toBe(
            'lateOpen',
        )
        expect(
            status({
                ...produced,
                hasLateRegistrations: true,
                lateRegistrationAvailableTo: '2027-01-08T00:00:00',
            }),
        ).toBe('lateReady')
        expect(
            status({
                ...produced,
                hasLateRegistrations: true,
                lateRegistrationAvailableTo: '2027-01-08T00:00:00',
                lateInvoicesProduced: '2027-01-09T10:00:00',
            }),
        ).toBe('done')
    })
})
