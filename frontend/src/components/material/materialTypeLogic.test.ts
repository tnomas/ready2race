import {describe, expect, test} from 'vitest'
import {canCreateType, duplicateTypeOf} from './materialTypeLogic.ts'

const types = [
    {id: 't1', name: 'C4x+'},
    {id: 't2', name: 'Skull-Paar'},
]

describe('duplicateTypeOf', () => {
    test('findet denselben Namen ohne Rücksicht auf Groß- und Kleinschreibung und Randleerzeichen', () => {
        expect(duplicateTypeOf('c4X+', types)?.id).toBe('t1')
        expect(duplicateTypeOf('  skull-paar ', types)?.id).toBe('t2')
    })
    test('ein neuer oder leerer Name ist keine Dublette', () => {
        expect(duplicateTypeOf('C2x', types)).toBeUndefined()
        expect(duplicateTypeOf('   ', types)).toBeUndefined()
    })
    test('beim Ändern zählt die Art selbst nicht', () => {
        expect(duplicateTypeOf('C4X+', types, 't1')).toBeUndefined()
        expect(duplicateTypeOf('C4X+', types, 't2')?.id).toBe('t1')
    })
})

describe('canCreateType', () => {
    test('nur mit einem Namen, den es noch nicht gibt', () => {
        expect(canCreateType('C2x', types)).toBe(true)
        expect(canCreateType('', types)).toBe(false)
        expect(canCreateType('c4x+', types)).toBe(false)
    })
})
