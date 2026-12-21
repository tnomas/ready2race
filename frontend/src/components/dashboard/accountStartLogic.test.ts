import {describe, expect, it} from 'vitest'
import {accountKind, startTarget} from './accountStartLogic'

const none = {readsEvents: false, hasClub: false, hasMaterialProvider: false}

describe('accountKind', () => {
    it('ist ohne Leserecht, Verein und Anbieter ein persönliches Konto', () => {
        expect(accountKind(none)).toBe('personal')
    })
    it('arbeitet, sobald eines davon zutrifft', () => {
        expect(accountKind({...none, readsEvents: true})).toBe('working')
        expect(accountKind({...none, hasClub: true})).toBe('working')
        expect(accountKind({...none, hasMaterialProvider: true})).toBe('working')
    })
})

describe('startTarget', () => {
    it('führt ein persönliches Konto auf die Übersicht, auch mit gemerkter Veranstaltung', () => {
        expect(startTarget(none, 'e1')).toEqual({to: 'dashboard'})
    })
    it('führt ein Konto mit Aufgabe in die zuletzt geöffnete Veranstaltung', () => {
        expect(startTarget({...none, readsEvents: true}, 'e1')).toEqual({
            to: 'event',
            eventId: 'e1',
        })
    })
    it('führt ohne gemerkte Veranstaltung in die Liste', () => {
        expect(startTarget({...none, hasClub: true}, null)).toEqual({to: 'events'})
    })
})
