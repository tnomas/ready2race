import {describe, expect, it} from 'vitest'
import type {GrantDto} from '@api/types.gen.ts'
import {deleteBlocked, eventListState, isPastDay, worksAtEvent} from './eventListLogic.ts'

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

describe('isPastDay', () => {
    const now = new Date(2026, 11, 22, 9, 0)
    it('erkennt einen Tag vor heute', () => {
        expect(isPastDay('2026-11-21', now)).toBe(true)
    })
    it('lässt heute und die Zukunft gelten', () => {
        expect(isPastDay('2026-12-22', now)).toBe(false)
        expect(isPastDay('2027-06-12', now)).toBe(false)
    })
    it('wertet ein leeres Feld nicht als vergangen', () => {
        expect(isPastDay('', now)).toBe(false)
    })
})

describe('worksAtEvent', () => {
    const grant = (eventId?: string): GrantDto => ({
        privilegeId: 'p',
        action: 'READ',
        resource: 'EVENT',
        scope: 'GLOBAL',
        eventId,
    })
    it('markiert nur die Veranstaltung der Zuweisung', () => {
        expect(worksAtEvent([grant('a')], 'a')).toBe(true)
        expect(worksAtEvent([grant('a')], 'b')).toBe(false)
    })
    it('zählt Zuweisungen beim Ausrichter und fehlende Zuweisungen nicht', () => {
        expect(worksAtEvent([grant()], 'a')).toBe(false)
        expect(worksAtEvent(undefined, 'a')).toBe(false)
    })
})
