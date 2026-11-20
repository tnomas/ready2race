import {describe, expect, it} from 'vitest'
import {StreamSceneDto, StreamSceneGraphicDto, StreamSceneRequest} from '@api/types.gen.ts'
import {SCENE_GONE, StreamSetupApi, writeSceneGraphic, writeSceneSettings} from './streamSetupWrite'

const scene: StreamSceneDto = {
    id: 's1',
    event: 'e1',
    name: 'Hauptbild',
    background: 'TRANSPARENT',
    chromaColor: null,
    safeAreaPercent: 4,
    trialMode: false,
    trialPhase: 'PREPARING',
    graphics: [
        {
            type: 'STARTLIST',
            enabled: true,
            placement: 'BOTTOM_CENTER',
            size: 'NORMAL',
            settings: {displaySeconds: 20, showMaterial: true},
        },
    ],
}

/** Ein Server, der wie der echte ganze Zeilen ersetzt; `delayWrite` hält das Schreiben auf. */
const fakeServer = (initial: StreamSceneDto) => {
    let current: StreamSceneDto = structuredClone(initial)
    const graphicWrites: StreamSceneGraphicDto[] = []
    const sceneWrites: StreamSceneRequest[] = []
    const api: StreamSetupApi = {
        readScene: async (_e, sceneId) =>
            sceneId === current.id ? {data: structuredClone(current)} : {error: SCENE_GONE},
        writeGraphic: async (_e, _s, graphic) => {
            await new Promise(r => setTimeout(r, 5))
            graphicWrites.push(graphic)
            current = {
                ...current,
                graphics: [...current.graphics.filter(g => g.type !== graphic.type), graphic],
            }
            return {}
        },
        writeScene: async (_e, _s, body) => {
            await new Promise(r => setTimeout(r, 5))
            sceneWrites.push(body)
            current = {...current, ...body}
            return {}
        },
    }
    return {api, graphicWrites, sceneWrites, current: () => current}
}

describe('writeSceneGraphic', () => {
    it('zwei schnelle Änderungen an derselben Grafik überleben beide', async () => {
        const server = fakeServer(scene)
        await Promise.all([
            writeSceneGraphic(
                'e1',
                's1',
                'STARTLIST',
                {settings: {displaySeconds: 25}},
                server.api,
            ),
            writeSceneGraphic('e1', 's1', 'STARTLIST', {size: 'COMPACT'}, server.api),
        ])
        const startlist = server.current().graphics.find(g => g.type === 'STARTLIST')!
        expect(startlist.size).toBe('COMPACT')
        expect(startlist.settings.displaySeconds).toBe(25)
        expect(startlist.settings.showMaterial).toBe(true)
    })

    it('schreibt nur die eine Grafik, eine noch fehlende mit ihren Vorgaben', async () => {
        const server = fakeServer(scene)
        const result = await writeSceneGraphic(
            'e1',
            's1',
            'CLOCK',
            {placement: 'TOP_RIGHT', enabled: true},
            server.api,
        )
        expect(result).toEqual({ok: true})
        expect(server.graphicWrites).toHaveLength(1)
        expect(server.graphicWrites[0]).toMatchObject({
            type: 'CLOCK',
            enabled: true,
            placement: 'TOP_RIGHT',
        })
    })

    it('übernimmt einen Platz nicht, den die Grafik nicht kennt', async () => {
        const server = fakeServer(scene)
        await writeSceneGraphic('e1', 's1', 'STARTLIST', {placement: 'TOP_LEFT'}, server.api)
        expect(server.graphicWrites[0].placement).toBe('BOTTOM_CENTER')
    })

    it('meldet eine inzwischen gelöschte Szene, statt zu schreiben', async () => {
        const server = fakeServer(scene)
        const result = await writeSceneGraphic('e1', 'weg', 'CLOCK', {enabled: true}, server.api)
        expect(result).toEqual({ok: false, error: SCENE_GONE})
        expect(server.graphicWrites).toHaveLength(0)
    })
})

describe('writeSceneSettings', () => {
    it('baut auf dem frischen Stand: ein anderes Fenster hat den Namen geändert', async () => {
        const server = fakeServer(scene)
        // Fenster B benennt um, Fenster A (alter Stand) stellt danach den Abstand ein.
        await writeSceneSettings('e1', 's1', {name: 'Zielbild'}, server.api)
        await writeSceneSettings('e1', 's1', {safeAreaPercent: 8}, server.api)
        expect(server.current().name).toBe('Zielbild')
        expect(server.current().safeAreaPercent).toBe(8)
    })

    it('Chroma-Farbe fällt mit dem Wechsel auf transparent weg', async () => {
        const server = fakeServer({...scene, background: 'CHROMA', chromaColor: '#00FF00'})
        await writeSceneSettings('e1', 's1', {background: 'TRANSPARENT'}, server.api)
        expect(server.sceneWrites[0].chromaColor).toBeNull()
    })
})
