import {describe, expect, it} from 'vitest'
import {BankAccountDto, ContactInformationDto} from '@api/types.gen.ts'
import {bankAccountLabel, contactLabel, payeeState, payeeView} from './payeeLogic.ts'

const bank = (id: string): BankAccountDto => ({
    id,
    holder: `Verein ${id}`,
    iban: 'DE00 1234',
    bic: 'XXX',
    bank: 'Bank',
})

describe('payeeState', () => {
    it('lädt noch: nichts bekannt', () => {
        expect(payeeState(undefined)).toEqual({own: undefined, inherited: null, effective: null})
    })

    it('eigene Zuordnung der Veranstaltung gilt vor der Vorgabe', () => {
        expect(payeeState({assigned: bank('a')})).toEqual({
            own: bank('a'),
            inherited: null,
            effective: bank('a'),
        })
    })

    it('ohne eigene Zuordnung gilt die geerbte Vorgabe des Ausrichters', () => {
        expect(payeeState({inherited: bank('d')})).toEqual({
            own: null,
            inherited: bank('d'),
            effective: bank('d'),
        })
    })

    it('weder eigene Zuordnung noch Vorgabe: keine', () => {
        expect(payeeState({})).toEqual({own: null, inherited: null, effective: null})
    })

    it('der Server liefert die Vorgabe nur ohne eigene Zuordnung; käme sie doch, gewinnt die eigene', () => {
        expect(payeeState({assigned: bank('a'), inherited: bank('d')}).effective).toEqual(bank('a'))
    })
})

describe('Beschriftung', () => {
    it('Bankverbindung: Inhaber und IBAN', () => {
        expect(bankAccountLabel(bank('a'))).toBe('Verein a, DE00 1234')
    })

    it('Kontakt: Name und E-Mail', () => {
        const contact: ContactInformationDto = {
            id: 'c',
            name: 'Regattabüro',
            addressZip: '24937',
            addressCity: 'Flensburg',
            addressStreet: 'Hafen 1',
            email: 'buero@example.invalid',
        }
        expect(contactLabel(contact)).toBe('Regattabüro, buero@example.invalid')
    })
})

describe('payeeView', () => {
    it('geerbt: keine eigene Kennung, Beschriftung der Vorgabe', () => {
        expect(payeeView(payeeState({inherited: bank('d')}), bankAccountLabel)).toEqual({
            ownId: null,
            effective: 'Verein d, DE00 1234',
            inherited: 'Verein d, DE00 1234',
            defaultKnown: true,
        })
    })

    it('eigene Zuordnung: deren Kennung, nichts geerbt', () => {
        expect(payeeView(payeeState({assigned: bank('a')}), bankAccountLabel)).toEqual({
            ownId: 'a',
            effective: 'Verein a, DE00 1234',
            inherited: null,
            defaultKnown: false,
        })
    })

    it('mit eigener Zuordnung ist die Vorgabe unbekannt, nicht „keine“', () => {
        // Der Server liefert `inherited` nur ohne eigene Zuordnung.
        expect(payeeView(payeeState({assigned: bank('a')}), bankAccountLabel).defaultKnown).toBe(
            false,
        )
        expect(payeeView(payeeState<BankAccountDto>({}), bankAccountLabel).defaultKnown).toBe(true)
    })

    it('noch nicht geladen: keine Auswahl anbieten', () => {
        expect(payeeView(payeeState<BankAccountDto>(undefined), bankAccountLabel).ownId).toBe(
            undefined,
        )
    })
})
