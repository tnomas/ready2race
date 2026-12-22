import {describe, expect, it} from 'vitest'
import de from '@i18n/de/translations.json'
import en from '@i18n/en/translations.json'
import da from '@i18n/da/translations.json'
import {deregistrationOffered, registrationEditErrorKey} from './registrationEditError.ts'

const lookup = (dict: unknown, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], dict)

describe('registrationEditErrorKey', () => {
    it('nennt den Grund statt der allgemeinen Meldung', () => {
        expect(
            registrationEditErrorKey({status: {value: 422}, errorCode: 'CALLBACK_URL_NOT_ALLOWED'}),
        ).toBe('event.registration.error.callbackUrlNotAllowed')
        expect(
            registrationEditErrorKey({
                status: {value: 400},
                errorCode: 'COMPETITION_REGISTRATION_AGE_RESTRICTION',
            }),
        ).toBe('event.competition.registration.error.ageRestriction')
    })

    it('fällt ohne bekannten Code auf die allgemeine Meldung zurück, 403 heißt keine Berechtigung', () => {
        expect(registrationEditErrorKey({status: {value: 500}})).toBeNull()
        expect(registrationEditErrorKey({status: {value: 403}})).toBe('common.error.unauthorized')
    })

    it('hat jeden Text in de, en und da', () => {
        const codes = [
            'COMPETITION_REGISTRATION_CLOSED',
            'COMPETITION_REGISTRATION_INVALID',
            'COMPETITION_REGISTRATION_DUPLICATE_PARTICIPANT',
            'COMPETITION_REGISTRATION_RATING_CATEGORY_MISSING',
            'COMPETITION_REGISTRATION_AGE_RESTRICTION',
            'COMPETITION_REGISTRATION_ROUND_EXISTING',
            'CALLBACK_URL_NOT_ALLOWED',
        ] as const
        for (const errorCode of codes) {
            const key = registrationEditErrorKey({errorCode})!
            for (const dict of [de, en, da]) expect(typeof lookup(dict, key)).toBe('string')
        }
    })
})

describe('deregistrationOffered', () => {
    const base = {alreadyDeregistered: false, canUpdateRegistration: true, isLate: false}

    it('bietet Abmelden nach Meldeschluss an, auch in der Nachmeldephase (21.11.2026)', () => {
        expect(deregistrationOffered({...base, eventRegistrationState: 'REGULAR'})).toBe(false)
        expect(deregistrationOffered({...base, eventRegistrationState: 'LATE'})).toBe(true)
        expect(deregistrationOffered({...base, eventRegistrationState: 'CLOSED'})).toBe(true)
    })

    it('eine Nachmeldung ist in der Nachmeldephase noch änderbar: löschen statt abmelden', () => {
        expect(
            deregistrationOffered({...base, isLate: true, eventRegistrationState: 'LATE'}),
        ).toBe(false)
        expect(
            deregistrationOffered({...base, isLate: true, eventRegistrationState: 'CLOSED'}),
        ).toBe(true)
    })

    it('mit Runden in jeder Phase: Löschen ist dann gesperrt, Abmelden der einzige Weg (N-29)', () => {
        for (const eventRegistrationState of ['REGULAR', 'LATE', 'CLOSED'] as const) {
            for (const isLate of [true, false]) {
                expect(
                    deregistrationOffered({
                        ...base,
                        isLate,
                        eventRegistrationState,
                        roundsExisting: true,
                    }),
                ).toBe(true)
            }
        }
        expect(
            deregistrationOffered({
                ...base,
                eventRegistrationState: 'REGULAR',
                roundsExisting: true,
                alreadyDeregistered: true,
            }),
        ).toBe(false)
    })

    it('nicht für abgemeldete Boote und nicht ohne Recht', () => {
        expect(
            deregistrationOffered({
                ...base,
                alreadyDeregistered: true,
                eventRegistrationState: 'CLOSED',
            }),
        ).toBe(false)
        expect(
            deregistrationOffered({
                ...base,
                canUpdateRegistration: false,
                eventRegistrationState: 'CLOSED',
            }),
        ).toBe(false)
    })
})
