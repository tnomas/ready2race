import {describe, expect, it} from 'vitest'
import {parseBandCode} from './scanCodeLogic.ts'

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
