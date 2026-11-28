import {describe, expect, test} from 'vitest'
import {isAppInactiveError} from './deviceAppInactive.ts'

describe('isAppInactiveError', () => {
    test('der Server sagt, dass die App des Geräte-Links ruht', () => {
        expect(isAppInactiveError({errorCode: 'EVENT_APP_INACTIVE', message: 'x'})).toBe(true)
    })

    test('ein ungültiger Link, ein anderer Fehler oder kein Fehler zählen nicht', () => {
        expect(isAppInactiveError({message: 'Invalid timing device token'})).toBe(false)
        expect(isAppInactiveError({errorCode: 'ORGANIZER_REQUIRED'})).toBe(false)
        expect(isAppInactiveError(null)).toBe(false)
        expect(isAppInactiveError(undefined)).toBe(false)
    })
})
