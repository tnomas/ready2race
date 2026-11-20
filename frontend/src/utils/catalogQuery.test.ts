import {describe, expect, it} from 'vitest'
import {catalogQuery} from './catalogQuery.ts'

describe('catalogQuery', () => {
    it('trägt die Veranstaltung, aus der heraus ein Katalog gelesen wird', () => {
        expect(catalogQuery('e1')).toEqual({event: 'e1'})
    })

    it('ohne Veranstaltung gilt der Kontext des Ausrichters', () => {
        expect(catalogQuery(undefined)).toEqual({})
        expect(catalogQuery(null)).toEqual({})
        expect(catalogQuery('')).toEqual({})
    })
})
