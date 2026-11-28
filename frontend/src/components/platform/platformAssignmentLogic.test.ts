import {describe, expect, it} from 'vitest'
import {demotable, demoteEffectKey, demoteErrorKey} from './platformAssignmentLogic.ts'

describe('plattformweite Zuweisungen herabstufen', () => {
    it('nie die eigene, nur mit Schreibrecht', () => {
        expect(demotable({userId: 'a'}, 'b', true)).toBe(true)
        expect(demotable({userId: 'a'}, 'a', true)).toBe(false)
        expect(demotable({userId: 'a'}, 'b', false)).toBe(false)
    })
    it('sagt, was der Server tut', () => {
        expect(demoteEffectKey({operatorRole: true})).toBe(
            'platform.assignments.demote.effectOperator',
        )
        expect(demoteEffectKey({operatorRole: false})).toBe(
            'platform.assignments.demote.effectSame',
        )
    })
    it('übersetzt die Fehler', () => {
        expect(demoteErrorKey('LAST_OPERATOR')).toBe('platform.assignments.error.lastOperator')
        expect(demoteErrorKey('SELF_ASSIGNMENT')).toBe('platform.assignments.error.self')
        expect(demoteErrorKey('CANNOT_ASSIGN_ROLES')).toBe('platform.assignments.error.subset')
        expect(demoteErrorKey('DEMOTE_WOULD_WIDEN')).toBe('platform.assignments.error.wouldWiden')
        expect(demoteErrorKey(undefined)).toBe('platform.assignments.error.unexpected')
    })
})
