import {getStreamScenes, updateStreamScene, updateStreamSceneGraphics} from '@api/sdk.gen.ts'
import {
    StreamGraphicType,
    StreamSceneDto,
    StreamSceneGraphicDto,
    StreamSceneRequest,
} from '@api/types.gen.ts'
import {createKeyedQueue} from '@components/event/settings/keyedQueue.ts'
import {networkError} from '@utils/request.ts'
import {sceneGraphics, sceneRequest, updatedGraphic} from './streamSetupLogic'

/**
 * Die Schreibstelle des Einrichtens in der Regie (ADR-0118), nach dem Muster von
 * `writeTimingConfig`: **frisch lesen, nur das geänderte Feld ersetzen, je Szene nacheinander
 * schreiben**.
 *
 * Beide Endpunkte ersetzen ganze Zeilen (eine Grafik mit allen Einstellungen bzw. die Szene mit
 * Name, Hintergrund, Farbe, Abstand). Bauten die Bedienelemente den Rumpf aus ihrem Ladestand,
 * setzte die zweite von zwei schnellen Änderungen an derselben Grafik die erste zurück (der
 * Nachladevorgang war noch nicht da), und ein zweites Fenster mit altem Stand überschrieb still,
 * was das erste gerade eingestellt hatte.
 */
export type GraphicPatch = Parameters<typeof updatedGraphic>[1]
export type ScenePatch = Partial<StreamSceneRequest>

export type StreamSetupApi = {
    readScene: (
        eventId: string,
        sceneId: string,
    ) => Promise<{data?: StreamSceneDto; error?: unknown}>
    writeGraphic: (
        eventId: string,
        sceneId: string,
        graphic: StreamSceneGraphicDto,
    ) => Promise<{error?: unknown}>
    writeScene: (
        eventId: string,
        sceneId: string,
        body: StreamSceneRequest,
    ) => Promise<{error?: unknown}>
}

export type StreamSetupResult = {ok: true} | {ok: false; error: unknown}

/** Die Szene gibt es nicht mehr (in einem anderen Fenster gelöscht). */
export const SCENE_GONE = {kind: 'sceneGone'} as const

const caught = async <T>(call: () => Promise<T>): Promise<T | {error: unknown}> => {
    try {
        return await call()
    } catch (e) {
        return {error: networkError(e)}
    }
}

const defaultApi: StreamSetupApi = {
    readScene: (eventId, sceneId) =>
        caught(async () => {
            const {data, error} = await getStreamScenes({path: {eventId}})
            if (error) return {error}
            const scene = data?.find(s => s.id === sceneId)
            return scene ? {data: scene} : {error: SCENE_GONE}
        }),
    writeGraphic: (eventId, sceneId, graphic) =>
        caught(() =>
            updateStreamSceneGraphics({path: {eventId, sceneId}, body: {graphics: [graphic]}}),
        ),
    writeScene: (eventId, sceneId, body) =>
        caught(() => updateStreamScene({path: {eventId, sceneId}, body})),
}

const enqueue = createKeyedQueue()

/** Ändert die Felder [patch] genau einer Grafik der Szene; die übrigen Grafiken bleiben stehen. */
export function writeSceneGraphic(
    eventId: string,
    sceneId: string,
    type: StreamGraphicType,
    patch: GraphicPatch,
    api: StreamSetupApi = defaultApi,
): Promise<StreamSetupResult> {
    return enqueue(sceneId, async (): Promise<StreamSetupResult> => {
        const {data: fresh, error: readError} = await api.readScene(eventId, sceneId)
        if (readError || !fresh) return {ok: false, error: readError ?? SCENE_GONE}
        const current = sceneGraphics(fresh).find(g => g.type === type)
        if (!current) return {ok: false, error: SCENE_GONE}
        const {error} = await api.writeGraphic(eventId, sceneId, updatedGraphic(current, patch))
        return error ? {ok: false, error} : {ok: true}
    })
}

/** Ändert die Felder [patch] der Szene (Name, Hintergrund, Farbe, Abstand) auf ihrem frischen Stand. */
export function writeSceneSettings(
    eventId: string,
    sceneId: string,
    patch: ScenePatch,
    api: StreamSetupApi = defaultApi,
): Promise<StreamSetupResult> {
    return enqueue(sceneId, async (): Promise<StreamSetupResult> => {
        const {data: fresh, error: readError} = await api.readScene(eventId, sceneId)
        if (readError || !fresh) return {ok: false, error: readError ?? SCENE_GONE}
        const {error} = await api.writeScene(eventId, sceneId, sceneRequest(fresh, patch))
        return error ? {ok: false, error} : {ok: true}
    })
}
