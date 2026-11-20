import {describe, expect, it} from 'vitest'
import {StreamSceneDto} from '@api/types.gen'
import {STREAM_PLACEMENTS} from '../../streamPlacement'
import {defaultGraphicRow} from '../../streamGraphicCatalog'
import {
    graphicsAt,
    nextSceneName,
    PLACEMENT_ZONES,
    placeGraphic,
    sceneGraphics,
    sceneRequest,
    updatedGraphic,
} from './streamSetupLogic'

const scene: StreamSceneDto = {
    id: 's1',
    event: 'e1',
    name: 'Ziel',
    background: 'CHROMA',
    chromaColor: '#00FF00',
    safeAreaPercent: 5,
    trialMode: false,
    trialPhase: 'PREPARING',
    graphics: [{...defaultGraphicRow('CLOCK'), enabled: true}],
}

describe('streamSetupLogic', () => {
    it('kennt für jeden Platz eine Fläche innerhalb des Bilds', () => {
        for (const p of STREAM_PLACEMENTS) {
            const z = PLACEMENT_ZONES[p]
            expect(z.left + z.width).toBeLessThanOrEqual(100)
            expect(z.top + z.height).toBeLessThanOrEqual(100)
        }
    })

    it('ergänzt fehlende Grafiken und findet die eingeschalteten an ihrem Platz', () => {
        const all = sceneGraphics(scene)
        expect(all).toHaveLength(8)
        expect(graphicsAt(all, 'TOP_RIGHT').map(g => g.type)).toEqual(['CLOCK'])
        expect(graphicsAt(all, 'BOTTOM_CENTER')).toHaveLength(0)
    })

    it('übernimmt keinen Platz, den der Typ nicht kennt, und führt Einstellungen zusammen', () => {
        const clock = sceneGraphics(scene).find(g => g.type === 'CLOCK')!
        expect(updatedGraphic(clock, {placement: 'BOTTOM_CENTER'}).placement).toBe('TOP_RIGHT')
        const startlist = defaultGraphicRow('STARTLIST')
        const next = updatedGraphic(startlist, {settings: {showMaterial: true}})
        expect(next.settings.showMaterial).toBe(true)
        expect(next.settings.displaySeconds).toBe(startlist.settings.displaySeconds)
    })

    it('stellt eine gewählte Grafik per Klick auf einen erlaubten Platz und schaltet sie ein', () => {
        const startlist = defaultGraphicRow('STARTLIST')
        expect(placeGraphic(startlist, 'TOP_LEFT')).toBeNull()
        const placed = placeGraphic(startlist, 'FULL_CENTER')!
        expect(placed.enabled).toBe(true)
        expect(placed.placement).toBe('FULL_CENTER')
        expect(placeGraphic(placed, 'FULL_CENTER')).toBeNull()
    })

    it('schickt die Chroma-Farbe nur mit Chroma-Hintergrund', () => {
        expect(sceneRequest(scene, {name: 'Start'})).toEqual({
            name: 'Start',
            background: 'CHROMA',
            chromaColor: '#00FF00',
            safeAreaPercent: 5,
        })
        expect(sceneRequest(scene, {background: 'TRANSPARENT'}).chromaColor).toBeNull()
    })

    it('schlägt einen freien Szenennamen vor', () => {
        expect(nextSceneName('Szene', [])).toBe('Szene 1')
        expect(nextSceneName('Szene', [{name: 'Szene 2'}, {name: 'x'}])).toBe('Szene 3')
        expect(nextSceneName('Szene', [{name: 'Szene 2'}])).toBe('Szene 3')
    })
})
