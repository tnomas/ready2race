import {eventContext, privilegesIn, hasPrivilege} from '@authorization/access'
import {updateRegistrationGlobal} from '@authorization/privileges'
import {readEventGlobal, readRegistrationGlobal, readInvoiceGlobal} from '@authorization/privileges'
import {it, expect} from 'vitest'
import type {BankAccountDto, ContactInformationDto, EventDto} from '@api/types.gen'
import {officeRefresh, officeAccess, cashChecks, deadlineAction} from './officeReview'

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

it('führt nur mit Melderecht in dieser Veranstaltung zum fehlenden Nachmeldeschluss', () => {
    const billing = cashChecks({...event, hasLateRegistrations: true}, {}, {}, now)
    const grants = [
        readEventGlobal,
        readInvoiceGlobal,
        readRegistrationGlobal,
        updateRegistrationGlobal,
    ].map((p, i) => ({...p, privilegeId: String(i), eventId: i === 3 ? 'a' : undefined}))
    const action = (id: string, visible = areas) => {
        const rights = privilegesIn(grants, eventContext(grants, id, {organizerId: 'org'}))
        const can = (p: typeof readEventGlobal) => hasPrivilege(rights, p)
        const access = officeAccess(visible, false, can)
        return deadlineAction(billing, access.entries, can)
    }
    expect(action('a')).toBe('setDeadline')
    expect(action('b')).toBe('askRegistration')
    expect(action('a', ['cash'])).toBe('askRegistration')
    expect(deadlineAction(cashChecks(event, {}, {}, now), true, () => true)).toBeNull()
})

it('zeigt den ältesten bestätigten Stand und aktualisiert gemeinsam genutzte Quellen einmal', () => {
    const calls: string[] = []
    const source = (id: string, asOf: number) => ({
        pending: false,
        error: false,
        stale: false,
        asOf,
        reload: () => calls.push(id),
    })
    const event = source('event', 20),
        bank = source('bank', 10)
    const check = () => officeRefresh([[event], [bank, event]])
    expect(check().oldest).toBe(10)
    check().refresh()
    expect(calls).toEqual(['event', 'bank'])
    event.stale = true
    event.pending = true
    check().refresh()
    expect(calls).toHaveLength(2)
    event.pending = false
    bank.pending = true
    expect(check().oldest).toBeUndefined()
    expect(check().incomplete).toBe(true)
    check().refresh()
    expect(calls).toEqual(['event', 'bank', 'event'])
})
