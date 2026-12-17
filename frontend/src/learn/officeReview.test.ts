import {readEventGlobal, readRegistrationGlobal, readInvoiceGlobal} from '@authorization/privileges'
import {it, expect} from 'vitest'
import type {BankAccountDto, ContactInformationDto, EventDto} from '@api/types.gen'
import {officeAccess, cashChecks} from './officeReview'

const areas = ['registrations', 'cash', 'results']
const none = {entries: false, cash: false, results: false}
it('blendet fremde, deaktivierte und nicht berechtigte Bereiche aus', () => {
    expect(officeAccess(areas, false, p => p !== readEventGlobal)).toEqual(none)
    expect(officeAccess(areas, true, () => true)).toEqual(none)
    expect(officeAccess([], false, () => true)).toEqual(none)
    expect(officeAccess(areas, false, p => p === readEventGlobal)).toEqual(none)
})
it('trennt Meldestelle, Kasse und Ergebnisse', () => {
    expect(
        officeAccess(areas, false, p => p === readEventGlobal || p === readRegistrationGlobal),
    ).toEqual({...none, entries: true})
    expect(
        officeAccess(areas, false, p => p === readEventGlobal || p === readInvoiceGlobal),
    ).toEqual({...none, cash: true})
    expect(officeAccess(['results'], false, () => true)).toEqual({...none, results: true})
})
const event = {registrationAvailableTo: '2027-01-01T10:00:00'} as EventDto
const now = Date.parse('2027-01-01T11:00:00')
it('akzeptiert geerbte Zahlungsdaten und überspringt Nachmeldungen ohne Bedarf', () => {
    expect(
        cashChecks(
            event,
            {inherited: {id: 'b'} as BankAccountDto},
            {assigned: {id: 'c'} as ContactInformationDto},
            now,
        ),
    ).toEqual({missing: [], deadlines: [{type: 'REGULAR', state: 'closed'}]})
})
it('unterscheidet fehlende Zahlungsdaten, abgeschlossene Rechnungsläufe und offene Fristen', () => {
    expect(
        cashChecks(
            {
                ...event,
                hasLateRegistrations: true,
                invoicesProduced: '2027-01-01T10:30:00',
                lateRegistrationAvailableTo: '2027-01-01T12:00:00',
            },
            {},
            {},
            now,
        ),
    ).toEqual({
        missing: ['noBank', 'noContact'],
        deadlines: [
            {type: 'REGULAR', state: 'produced'},
            {type: 'LATE', state: 'ongoing'},
        ],
    })
    expect(cashChecks({} as EventDto, {}, {}, now).deadlines[0].state).toBe('missingDeadline')
})
