import {describe, expect, it} from 'vitest'
import {BOARD_TEMPLATE_IDS, boardContent, boardTemplate, matchElement} from './boardTemplates.ts'

describe('boardTemplate', () => {
    it('zeigt am Steg drei verschiedene Plätze der Laufreihenfolge', () => {
        const offsets = boardTemplate('dock').tiles.map(t => t.elements[0].offset)
        expect(offsets).toEqual([0, 1, -1])
    })

    it('liefert für keine Vorlage zweimal dasselbe', () => {
        BOARD_TEMPLATE_IDS.forEach(id => {
            expect(boardContent(boardTemplate(id)).repeated, id).toEqual([])
        })
    })

    it('füllt das Raster der Vorlage ohne Überstand', () => {
        BOARD_TEMPLATE_IDS.forEach(id => {
            const config = boardTemplate(id)
            config.tiles.forEach(t =>
                expect(t.colSpan ?? 1, id).toBeLessThanOrEqual(config.columns),
            )
            expect(config.tiles.length, id).toBeGreaterThan(0)
        })
    })

    it('gibt jedes Mal eine frische Konfiguration zurück', () => {
        const a = boardTemplate('dock')
        a.tiles[0].elements[0].offset = 5
        expect(boardTemplate('dock').tiles[0].elements[0].offset).toBe(0)
    })
})

describe('boardContent', () => {
    it('nennt die Bausteine in Lesereihenfolge', () => {
        expect(boardContent(boardTemplate('program')).parts).toEqual([
            {kind: 'list', mode: 'SCHEDULE'},
            {kind: 'other', type: 'CLOCK'},
            {kind: 'other', type: 'DELAY'},
        ])
    })

    it('meldet dreimal dieselbe Lauf-Kachel als Wiederholung, aber nur einmal', () => {
        const tile = () => ({elements: [matchElement(0)]})
        const content = boardContent({columns: 3, tiles: [tile(), tile(), tile()]})
        expect(content.parts).toEqual([{kind: 'match', offset: 0}])
        expect(content.repeated).toEqual([{kind: 'match', offset: 0}])
    })

    it('lässt mehrere Texte und Ehrungen gelten', () => {
        const content = boardContent({
            columns: 2,
            tiles: [
                {elements: [{type: 'TEXT', text: 'a'}]},
                {elements: [{type: 'TEXT', text: 'b'}]},
            ],
        })
        expect(content.repeated).toEqual([])
    })

    it('liest eine fehlende Platzangabe als den aktuellen Lauf', () => {
        expect(boardContent({columns: 1, tiles: [{elements: [{type: 'MATCH'}]}]}).parts).toEqual([
            {kind: 'match', offset: 0},
        ])
    })
})
