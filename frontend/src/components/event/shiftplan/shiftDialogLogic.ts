import type {WorkTypeDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen.ts'
/**
 * Der Schichtplan öffnet „Schicht anlegen“ mit einer Vorbelegung (Zeit, Art) ohne Kennung. Für den
 * Dialog ist das eine neue Schicht – Titel „anlegen“, Meldung „angelegt“, Anlegen über POST; nur eine
 * Schicht mit Kennung wird bearbeitet (Befund D-8).
 */
export const existingShift = <T extends {id: string}>(entity: T | undefined): T | undefined =>
    entity?.id ? entity : undefined

/** Start auf dem sichtbaren Kalendertag, mit einer Stunde als änderbarer Vorgabe. */
export function shiftWindow(day: Date) {
    const start = new Date(day)
    start.setHours(8, 0, 0, 0)
    const end = new Date(start)
    end.setHours(9)
    return {start, end}
}
export const minimumForShift = (types: readonly {id: string; minUser: number}[], id: string) =>
    types.find(type => type.id === id)?.minUser ?? 0

export type ShiftResource = Pick<WorkTypeDto, 'id' | 'name' | 'minUser' | 'color'>
/** Ohne Katalogrecht stammen die sichtbaren Arbeitstypen allein aus den lesbaren Schichten. */
export function resourcesFromShifts(
    shifts: readonly Pick<WorkShiftWithAssignedUsersDto, 'workType' | 'workTypeName' | 'minUser'>[],
): ShiftResource[] {
    const resources = new Map<string, ShiftResource>()
    for (const shift of shifts) {
        if (!resources.has(shift.workType))
            resources.set(shift.workType, {
                id: shift.workType,
                name: shift.workTypeName || shift.workType,
                minUser: shift.minUser,
            })
    }
    return [...resources.values()]
}
