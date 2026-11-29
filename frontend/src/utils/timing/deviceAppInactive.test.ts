import {describe, expect, test} from 'vitest'
import {isAppInactiveError} from './deviceAppInactive.ts'

describe('isAppInactiveError', () => {
    test('der Server sagt, dass die App des Geräte-Links ruht', () => {
        expect(isAppInactiveError({errorCode: 'EVENT_APP_INACTIVE', message: 'x'})).toBe(true)
    })

    test('der Fehler eines useFetch-Abrufs (Status und Rumpf) zählt ebenso', () => {
        // So kommt der 403 auf der Posten-Seite an: `useFetch` legt den Rumpf unter `error` ab.
        expect(
            isAppInactiveError({
                status: 403,
                error: {errorCode: 'EVENT_APP_INACTIVE', message: 'Timing is not active'},
            }),
        ).toBe(true)
        expect(
            isAppInactiveError({status: 401, error: {message: 'Invalid timing device token'}}),
        ).toBe(false)
        expect(isAppInactiveError({status: 0, error: {kind: 'network', cause: null}})).toBe(false)
    })

    test('ein ungültiger Link, ein anderer Fehler oder kein Fehler zählen nicht', () => {
        expect(isAppInactiveError({message: 'Invalid timing device token'})).toBe(false)
        expect(isAppInactiveError({errorCode: 'ORGANIZER_REQUIRED'})).toBe(false)
        expect(isAppInactiveError(null)).toBe(false)
        expect(isAppInactiveError(undefined)).toBe(false)
    })
})
