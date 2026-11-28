import {describe, expect, it} from 'vitest'
import {legacyConfigTarget, validateOfficeTemplatesSearch} from './organizerTemplatesLogic.ts'

describe('alte Adressen von „Vorlagen & Stammdaten“ (ADR-0127)', () => {
    it('Reiter des Regattabüros bleiben Reiter', () => {
        expect(legacyConfigTarget('competition-templates', undefined)).toEqual({
            to: '/organizer/templates',
            search: {tab: 'competition-templates'},
        })
        expect(legacyConfigTarget('event-elements', '')).toEqual({
            to: '/organizer/templates',
            search: {tab: 'event-elements'},
        })
    })

    it('Organisation wird Finanzen, Standards werden „Vorgaben“', () => {
        expect(legacyConfigTarget('organisation', undefined)).toEqual({
            to: '/organizer/templates',
            search: {tab: 'finance'},
        })
        expect(legacyConfigTarget('global-settings', undefined)).toEqual({
            to: '/organizer/templates',
            search: {tab: 'defaults'},
        })
    })

    it('Zeitnahme, Helfer und Daten haben eigene Seiten; der Anker entscheidet vor dem Reiter', () => {
        expect(legacyConfigTarget('lists-timing', undefined)).toEqual({
            to: '/organizer/templates/timing',
        })
        expect(legacyConfigTarget('competition-elements', '#startlists')).toEqual({
            to: '/organizer/templates/timing',
        })
        expect(legacyConfigTarget('event-elements', '#worktypes')).toEqual({
            to: '/organizer/templates/helpers',
        })
        expect(legacyConfigTarget('organisation', 'worktypes')).toEqual({
            to: '/organizer/templates/helpers',
        })
        expect(legacyConfigTarget('export-data', undefined)).toEqual({to: '/organizer/data'})
    })

    it('ohne oder mit unbekanntem Reiter: der erste Reiter', () => {
        expect(legacyConfigTarget(undefined, undefined)).toEqual({
            to: '/organizer/templates',
            search: {tab: 'competition-templates'},
        })
        expect(legacyConfigTarget('gibt-es-nicht', '#unbekannt')).toEqual({
            to: '/organizer/templates',
            search: {tab: 'competition-templates'},
        })
    })

    it('die neue Seite verwirft unbekannte Reiter', () => {
        expect(validateOfficeTemplatesSearch({tab: 'finance'})).toEqual({tab: 'finance'})
        expect(validateOfficeTemplatesSearch({tab: 'organisation'})).toEqual({tab: undefined})
    })
})
