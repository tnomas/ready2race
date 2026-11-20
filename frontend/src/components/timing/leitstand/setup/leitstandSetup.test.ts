import {describe, expect, it} from 'vitest'
import {parseLeitstandSetup} from './leitstandSetup.ts'

describe('parseLeitstandSetup', () => {
    it('kennt die vier Teile und sonst nichts', () => {
        expect(parseLeitstandSetup('course')).toBe('course')
        expect(parseLeitstandSetup('basics')).toBe('basics')
        expect(parseLeitstandSetup('scene')).toBeUndefined()
        expect(parseLeitstandSetup(undefined)).toBeUndefined()
        expect(parseLeitstandSetup(1)).toBeUndefined()
    })
})
