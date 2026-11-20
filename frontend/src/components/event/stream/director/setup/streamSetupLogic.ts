import {
    StreamGraphicType,
    StreamPlacement,
    StreamSceneDto,
    StreamSceneGraphicDto,
    StreamSceneRequest,
} from '@api/types.gen'
import {ALLOWED_PLACEMENTS, withAllGraphicTypes} from '../../streamGraphicCatalog'

/**
 * Reine Regeln des Einrichtens in der Regie (ADR-0118): wo die Plätze über dem Programmbild
 * liegen, welche Grafik wo stehen darf, wie eine Änderung an einer Grafik oder Szene zum Request
 * wird. Die Bühne selbst rechnet ihre Plätze in `streamPlacement.ts`; die Flächen hier sind nur
 * Klickziele über der Vorschau und folgen derselben Anordnung (oben links/rechts, Seiten, Mitte,
 * unten links/Mitte/rechts).
 */

/** Ein Platz als Fläche über dem 16:9-Bild, in Prozent. */
export type PlacementZone = {left: number; top: number; width: number; height: number}

export const PLACEMENT_ZONES: Record<StreamPlacement, PlacementZone> = {
    TOP_LEFT: {left: 0, top: 0, width: 30, height: 20},
    TOP_RIGHT: {left: 70, top: 0, width: 30, height: 20},
    SIDE_LEFT: {left: 0, top: 22, width: 22, height: 50},
    SIDE_RIGHT: {left: 78, top: 22, width: 22, height: 50},
    FULL_CENTER: {left: 24, top: 22, width: 52, height: 50},
    BOTTOM_LEFT: {left: 0, top: 74, width: 32, height: 26},
    BOTTOM_CENTER: {left: 34, top: 74, width: 32, height: 26},
    BOTTOM_RIGHT: {left: 68, top: 74, width: 32, height: 26},
}

/** Alle acht Grafiken der Szene, fehlende mit ihren Vorgaben (aus). */
export const sceneGraphics = (scene: StreamSceneDto): StreamSceneGraphicDto[] =>
    withAllGraphicTypes(scene.graphics)

/** Die eingeschalteten Grafiken an einem Platz, in Katalogreihenfolge. */
export const graphicsAt = (
    graphics: StreamSceneGraphicDto[],
    placement: StreamPlacement,
): StreamSceneGraphicDto[] => graphics.filter(g => g.enabled && g.placement === placement)

export const canPlace = (type: StreamGraphicType, placement: StreamPlacement): boolean =>
    ALLOWED_PLACEMENTS[type].includes(placement)

/**
 * Die Grafik nach einer Änderung. Ein Platz, den der Typ nicht kennt, wird nicht übernommen (der
 * Server lehnte ihn ab); die Einstellungen werden zusammengeführt, nicht ersetzt.
 */
export function updatedGraphic(
    current: StreamSceneGraphicDto,
    patch: Partial<Omit<StreamSceneGraphicDto, 'type' | 'settings'>> & {
        settings?: Partial<StreamSceneGraphicDto['settings']>
    },
): StreamSceneGraphicDto {
    const placement =
        patch.placement !== undefined && canPlace(current.type, patch.placement)
            ? patch.placement
            : current.placement
    return {
        ...current,
        ...patch,
        type: current.type,
        placement,
        settings: {...current.settings, ...patch.settings},
    }
}

/**
 * Klick auf einen Platz in der Vorschau, während eine Grafik gewählt ist: dorthin stellen und
 * einschalten — oder `null`, wenn sie dort nicht stehen darf oder schon steht.
 */
export function placeGraphic(
    graphic: StreamSceneGraphicDto,
    placement: StreamPlacement,
): StreamSceneGraphicDto | null {
    if (!canPlace(graphic.type, placement)) return null
    if (graphic.enabled && graphic.placement === placement) return null
    return updatedGraphic(graphic, {placement, enabled: true})
}

/** Der Request der Szene nach einer Änderung eines ihrer Felder (der Server ersetzt alle vier). */
export const sceneRequest = (
    scene: StreamSceneDto,
    patch: Partial<StreamSceneRequest>,
): StreamSceneRequest => {
    const merged = {
        name: scene.name,
        background: scene.background,
        chromaColor: scene.chromaColor ?? null,
        safeAreaPercent: scene.safeAreaPercent,
        ...patch,
    }
    return {...merged, chromaColor: merged.background === 'CHROMA' ? merged.chromaColor : null}
}

/** Vorschlag für den Namen einer neuen Szene: „Szene 3“, ohne einen vorhandenen Namen zu wiederholen. */
export function nextSceneName(base: string, scenes: readonly {name: string}[]): string {
    const taken = new Set(scenes.map(s => s.name.trim()))
    for (let n = scenes.length + 1; ; n++) {
        const name = `${base} ${n}`
        if (!taken.has(name)) return name
    }
}
