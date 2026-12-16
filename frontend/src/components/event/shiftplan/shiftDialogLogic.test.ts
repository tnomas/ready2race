import {describe, expect, it} from 'vitest'
import {
    resourcesFromShifts,
    existingShift,
    shiftWindow,
    minimumForShift,
} from './shiftDialogLogic.ts'

describe('existingShift', () => {
    it('eine Vorbelegung ohne Kennung ist eine neue Schicht, kein Bearbeiten', () => {
        // Befund D-8: „Schicht anlegen“ hieß „Schicht bearbeiten“ und meldete „Schicht aktualisiert“.
        expect(existingShift({id: '', timeFrom: '2026-11-29T10:00:00'})).toBeUndefined()
        expect(existingShift(undefined)).toBeUndefined()
    })

    it('eine gespeicherte Schicht wird bearbeitet', () => {
        const shift = {id: 'a', timeFrom: '2026-11-29T10:00:00'}
        expect(existingShift(shift)).toBe(shift)
    })
})

it('legt einen Vorschlag am angezeigten Tag an und verändert die Kalenderzeit nicht', () => {
    const day = new Date(2027, 4, 22, 18, 4)
    const {start, end} = shiftWindow(day)
    expect(start).toEqual(new Date(2027, 4, 22, 8))
    expect(end.getTime() - start.getTime()).toBe(3600000)
    expect(day.getHours()).toBe(18)
})
it('verwendet die Mindestbesetzung der gewählten Arbeitsart für neue Schichten', () => {
    expect(
        minimumForShift(
            [
                {id: 'a', minUser: 2},
                {id: 'b', minUser: 5},
            ],
            'b',
        ),
    ).toBe(5)
    expect(minimumForShift([], 'b')).toBe(0)
})

it('zeigt ohne Katalogzugriff jeden verwendeten Arbeitstyp genau einmal, auch bei gleichem Namen', () => {
    const shift = {workType: 'a', workTypeName: 'Start', minUser: 2}
    expect(resourcesFromShifts([shift, shift, {...shift, workType: 'b'}]).map(r => r.id)).toEqual([
        'a',
        'b',
    ])
    expect(resourcesFromShifts([])).toEqual([])
})
