import {describe, expect, it} from 'vitest'
import {
    accountKind,
    isClubAccount,
    showsEmptyOwnWork,
    showsOwnWorkWidget,
    startTarget,
} from './accountStartLogic'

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
        expect(startTarget({...none, readsEvents: true}, null)).toEqual({to: 'events'})
    })
})

describe('Vereinskonto', () => {
    const club = {readsEvents: true, hasClub: true, hasMaterialProvider: false}

    it('landet auf der Übersicht, auch mit gemerkter Veranstaltung', () => {
        expect(isClubAccount(club)).toBe(true)
        expect(startTarget(club, 'e1')).toEqual({to: 'dashboard'})
        expect(startTarget(club, null)).toEqual({to: 'dashboard'})
    })

    it('gilt nicht für Konten mit Blick auf alle Veranstaltungen oder mit Anbieter', () => {
        expect(isClubAccount({...club, readsAllEvents: true})).toBe(false)
        expect(isClubAccount({...club, hasMaterialProvider: true})).toBe(false)
        expect(startTarget({...club, readsAllEvents: true}, 'e1')).toEqual({
            to: 'event',
            eventId: 'e1',
        })
    })
})

describe('Meine Aufgaben und Meine Schichten', () => {
    const club = {readsEvents: true, hasClub: true, hasMaterialProvider: false}

    it('stehen leer nur bei Konten, die in der Verwaltung arbeiten', () => {
        expect(showsEmptyOwnWork({...none, readsEvents: true, readsAllEvents: true})).toBe(true)
        expect(showsEmptyOwnWork({...club, hasMaterialProvider: true})).toBe(true)
        expect(showsEmptyOwnWork(club)).toBe(false)
        expect(showsEmptyOwnWork(none)).toBe(false)
    })

    it('stehen beim Verein und beim persönlichen Konto erst, wenn es etwas gibt', () => {
        expect(showsOwnWorkWidget(false, undefined)).toBe(false)
        expect(showsOwnWorkWidget(false, 0)).toBe(false)
        expect(showsOwnWorkWidget(false, 2)).toBe(true)
        expect(showsOwnWorkWidget(true, undefined)).toBe(true)
        expect(showsOwnWorkWidget(true, 0)).toBe(true)
    })
})
