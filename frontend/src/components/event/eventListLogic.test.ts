import {describe, expect, it} from 'vitest'
import {deleteBlocked, eventListState} from './eventListLogic.ts'

describe('eventListState', () => {
    it('nennt eine Testveranstaltung immer Testveranstaltung', () => {
        expect(eventListState({test: true, published: false})).toBe('test')
    })
    it('unterscheidet veröffentlicht und Entwurf', () => {
        expect(eventListState({published: true})).toBe('published')
        expect(eventListState({published: false})).toBe('draft')
    })
})

describe('deleteBlocked', () => {
    it('sperrt das Löschen einer echten Veranstaltung mit Meldungen', () => {
        expect(deleteBlocked({registrationCount: 3})).toBe(true)
    })
    it('lässt eine echte Veranstaltung ohne Meldungen und jede Testveranstaltung zu', () => {
        expect(deleteBlocked({registrationCount: 0})).toBe(false)
        expect(deleteBlocked({})).toBe(false)
        expect(deleteBlocked({test: true, registrationCount: 12})).toBe(false)
    })
})
