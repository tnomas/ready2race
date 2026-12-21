import {describe, expect, it} from 'vitest'
import {bandInputProblem, parseBandCode} from './bandCode.ts'

const id = 'b294a2e0-039d-4ede-bd84-c61a47dd9c04'

describe('parseBandCode', () => {
    it('nimmt die Kennung am Ende des QR-Textes', () => {
        expect(parseBandCode(`https://example.org/app/scan/${id}`)).toBe(id)
        expect(parseBandCode(id)).toBe(id)
    })

    it('verzeiht Leerraum aus der Handeingabe', () => {
        expect(parseBandCode(`  ${id}\n`)).toBe(id)
    })

    it('setzt fehlende Bindestriche ein', () => {
        expect(parseBandCode(id.replace(/-/g, ''))).toBe(id)
    })

    it('lehnt alles andere ab', () => {
        expect(parseBandCode('')).toBeNull()
        expect(parseBandCode('Fiete Callsen')).toBeNull()
        expect(parseBandCode(`${id}x`)).toBeNull()
        expect(parseBandCode(id.slice(0, 30))).toBeNull()
    })
})

describe('bandInputProblem', () => {
    it('hat zu leeren und gültigen Eingaben nichts zu sagen', () => {
        expect(bandInputProblem('')).toBeNull()
        expect(bandInputProblem('   ')).toBeNull()
        expect(bandInputProblem(id)).toBeNull()
        expect(bandInputProblem(`https://example.org/app/scan/${id}`)).toBeNull()
    })

    it('nennt fremde Zeichen', () => {
        expect(bandInputProblem('Fiete Callsen')).toEqual({kind: 'chars'})
        expect(bandInputProblem('Band 12')).toEqual({kind: 'chars'})
    })

    it('zählt bei zu kurzen oder zu langen Kennungen die Zeichen ohne Bindestriche', () => {
        expect(bandInputProblem('4711')).toEqual({kind: 'length', count: 4})
        expect(bandInputProblem(id.slice(0, 13))).toEqual({kind: 'length', count: 12})
        expect(bandInputProblem(`${id}ab`)).toEqual({kind: 'length', count: 34})
    })
})
