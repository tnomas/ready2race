import type {EventAppKey, EventAppUsageDto} from '@api/types.gen.ts'
import {ACTIVATABLE_APPS, ALWAYS_ACTIVE_APPS} from '../../../pages/event/eventApps.ts'

/**
 * Die vollständige Liste nach einem Schalter (ADR-0125): aufgebaut auf dem zuletzt gewünschten
 * Stand, Regattabüro immer dabei, Reihenfolge des Verzeichnisses.
 */
export const nextApps = (
    base: readonly EventAppKey[],
    id: EventAppKey,
    on: boolean,
): EventAppKey[] =>
    ACTIVATABLE_APPS.filter(a =>
        a === id ? on : ALWAYS_ACTIVE_APPS.includes(a) || base.includes(a),
    )

/** Apps, deren Außenwirkung Geräte-Links tragen; nur sie fragen vor dem Abschalten nach. */
export const DEVICE_LINK_APPS: readonly EventAppKey[] = ['timing', 'boards', 'livestream']

export type SwitchOffWarning = {deviceLinks: number; connectedDevices: number}

/**
 * Was beim Abschalten von [id] stillgelegt würde, oder `null`, wenn ohne Rückfrage geschaltet werden
 * darf: Einschalten, Apps ohne Geräte-Links und Apps ohne gültigen Link. Konnte der Stand nicht
 * gelesen werden (`usage` undefiniert), wird zur Sicherheit nachgefragt.
 */
export const switchOffWarning = (
    id: EventAppKey,
    on: boolean,
    usage: readonly EventAppUsageDto[] | undefined,
): SwitchOffWarning | null => {
    if (on || !DEVICE_LINK_APPS.includes(id)) return null
    if (usage === undefined) return {deviceLinks: -1, connectedDevices: -1}
    const entry = usage.find(u => u.app === id)
    if (!entry || (entry.deviceLinks === 0 && entry.connectedDevices === 0)) return null
    return {deviceLinks: entry.deviceLinks, connectedDevices: entry.connectedDevices}
}
