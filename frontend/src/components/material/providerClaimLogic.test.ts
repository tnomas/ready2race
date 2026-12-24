import {describe, expect, test} from 'vitest'
import {canMerge, claimOutcome, providerClaimCallbackUrl} from './providerClaimLogic.ts'

describe('claimOutcome', () => {
    test('ohne Fehler ist der Anbieter übernommen', () => {
        expect(claimOutcome(undefined, undefined)).toBe('claimed')
    })
    test('jeder ungültige Link sieht gleich aus', () => {
        expect(claimOutcome(404, 'MATERIAL_PROVIDER_CLAIM_INVALID')).toBe('notFound')
        expect(claimOutcome(404, undefined)).toBe('notFound')
    })
    test('Konflikte sagen, woran es liegt', () => {
        expect(claimOutcome(409, 'MATERIAL_ACCOUNT_HAS_PROVIDER')).toBe('accountHasProvider')
        expect(claimOutcome(409, 'MATERIAL_PROVIDER_NAME_TAKEN')).toBe('nameTaken')
        expect(claimOutcome(409, undefined)).toBe('unexpected')
        expect(claimOutcome(500, undefined)).toBe('unexpected')
    })
})

describe('providerClaimCallbackUrl', () => {
    test('mit und ohne Unterpfad', () => {
        expect(providerClaimCallbackUrl('https://r.example', undefined)).toBe(
            'https://r.example/materialProviderClaim/',
        )
        expect(providerClaimCallbackUrl('https://r.example', 'app')).toBe(
            'https://r.example/app/materialProviderClaim/',
        )
    })
})

describe('canMerge', () => {
    test('gemeinsame Veranstaltungen und gleiche Stücke verhindern es', () => {
        expect(canMerge({sharedEvents: [], clashingItems: []})).toBe(true)
        expect(canMerge({sharedEvents: ['DM'], clashingItems: []})).toBe(false)
        expect(canMerge({sharedEvents: [], clashingItems: ['C4x+ Nr. 1']})).toBe(false)
    })
})
