import {describe, expect, it} from 'vitest'
import {LEITSTAND_SETUP_PARTS, parseLeitstandSetup, setupPartsFor} from './leitstandSetup.ts'

describe('parseLeitstandSetup', () => {
    it('kennt die vier Teile und sonst nichts', () => {
        expect(parseLeitstandSetup('course')).toBe('course')
        expect(parseLeitstandSetup('basics')).toBe('basics')
        expect(parseLeitstandSetup('scene')).toBeUndefined()
        expect(parseLeitstandSetup(undefined)).toBeUndefined()
        expect(parseLeitstandSetup(1)).toBeUndefined()
    })
})

describe('setupPartsFor', () => {
    it('zeigt mit interner Zeitnahme alle Teile', () => {
        expect(setupPartsFor('INTERN')).toEqual(LEITSTAND_SETUP_PARTS)
    })

    it('lässt bei RaceClocker Strecke und Abläufe weg', () => {
        expect(setupPartsFor('RACECLOCKER')).toEqual(['basics', 'profiles'])
    })

    it('zeigt bei Webscorer und ohne Zeitnahme nur die Grundlagen', () => {
        expect(setupPartsFor('WEBSCORER')).toEqual(['basics'])
        expect(setupPartsFor(null)).toEqual(['basics'])
    })

    it('zeigt alle Teile, solange das System nicht geladen ist', () => {
        expect(setupPartsFor(undefined)).toEqual(LEITSTAND_SETUP_PARTS)
    })
})
