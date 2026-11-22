import {describe, expect, it} from 'vitest'
import {groupShifts, shiftPhase, sortOpenTasks} from './myAssignments.ts'

const at = (time: string) => new Date(`2026-11-21T${time}:00`)
const shift = (id: string, from: string, to: string) => ({
    id,
    timeFrom: `2026-11-21T${from}:00`,
    timeTo: `2026-11-21T${to}:00`,
})

describe('shiftPhase', () => {
    const s = shift('a', '03:30', '05:00')
    it('ordnet nach der Uhrzeit ein', () => {
        expect(shiftPhase(s, at('03:00'))).toBe('next')
        expect(shiftPhase(s, at('03:30'))).toBe('now')
        expect(shiftPhase(s, at('04:59'))).toBe('now')
        expect(shiftPhase(s, at('05:00'))).toBe('past')
    })
})

describe('groupShifts', () => {
    it('jetzt nach Ende, als Nächstes nach Beginn, vorbei jüngste zuerst', () => {
        const groups = groupShifts(
            [
                shift('spaet', '09:00', '10:00'),
                shift('frueh', '01:00', '02:00'),
                shift('lang', '03:00', '08:00'),
                shift('kurz', '04:00', '05:00'),
                shift('bald', '06:00', '07:00'),
                shift('alt', '00:00', '01:00'),
            ],
            at('04:30'),
        )
        expect(groups.now.map(s => s.id)).toEqual(['kurz', 'lang'])
        expect(groups.next.map(s => s.id)).toEqual(['bald', 'spaet'])
        expect(groups.past.map(s => s.id)).toEqual(['frueh', 'alt'])
    })

    it('leer bleibt leer', () => {
        expect(groupShifts([], at('04:30'))).toEqual({now: [], next: [], past: []})
    })
})

describe('sortOpenTasks', () => {
    it('Fälligkeit zuerst, ohne Fälligkeit hinten, dann nach Name', () => {
        const sorted = sortOpenTasks([
            {name: 'Zelt', dueDate: null},
            {name: 'Steg', dueDate: '2026-11-21T06:00:00'},
            {name: 'Boje', dueDate: '2026-11-21T05:00:00'},
            {name: 'Anmeldung', dueDate: undefined},
        ])
        expect(sorted.map(t => t.name)).toEqual(['Boje', 'Steg', 'Anmeldung', 'Zelt'])
    })
})
