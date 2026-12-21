import {describe, expect, it} from 'vitest'
import {
    createEventRequest,
    eventDayDates,
    exceedsCreateDays,
    MAX_CREATE_DAYS,
} from './eventCreateRequest.ts'

const form = {
    name: 'Förde-Sprint',
    description: '',
    location: 'Flensburg',
    challengeEvent: false,
    challengeResultType: 'DISTANCE' as const,
    apps: ['timing' as const, 'material' as const],
}

describe('createEventRequest', () => {
    // Seit B3b setzt der Server die Vorgaben selbst (CreateEventRequest: nur name und
    // challengeEvent Pflicht); die Oberfläche schickt nur, was der Dialog abfragt.
    it('schickt nur, was der Dialog abfragt', () => {
        expect(Object.keys(createEventRequest(form)).sort()).toEqual(
            [
                'apps',
                'challengeEvent',
                'challengeResultType',
                'description',
                'location',
                'name',
            ].sort(),
        )
        expect(createEventRequest(form)).toMatchObject({
            name: 'Förde-Sprint',
            challengeEvent: false,
        })
    })

    it('lässt leere Texte weg und den Ergebnistyp nur bei Challenge', () => {
        const request = createEventRequest(form)
        expect(request.description).toBeUndefined()
        expect(request.challengeResultType).toBeUndefined()
        expect(createEventRequest({...form, challengeEvent: true}).challengeResultType).toBe(
            'DISTANCE',
        )
    })

    // ADR-0125: Ohne Angabe legte der Server nur das Regattabüro an, und niemand sah beim Anlegen,
    // dass Zeitnahme, Anzeigen … danach erst eingeschaltet werden müssen. Der Dialog fragt die Apps ab.
    it('schickt die im Dialog gewählten Apps, das Regattabüro immer', () => {
        expect(createEventRequest(form).apps).toEqual(['raceOffice', 'timing', 'material'])
        expect(createEventRequest({...form, apps: []}).apps).toEqual(['raceOffice'])
    })
})

describe('eventDayDates', () => {
    it('legt ohne ersten Tag keinen Tag an', () => {
        expect(eventDayDates('', '')).toEqual([])
        expect(eventDayDates('', '2027-06-12')).toEqual([])
    })

    it('legt nur den ersten Tag an, wenn der letzte fehlt oder davor liegt', () => {
        expect(eventDayDates('2027-06-11', '')).toEqual(['2027-06-11'])
        expect(eventDayDates('2027-06-11', '2027-06-01')).toEqual(['2027-06-11'])
    })

    it('legt jeden Tag vom ersten bis zum letzten an, auch über Monat und Zeitumstellung', () => {
        expect(eventDayDates('2027-06-11', '2027-06-13')).toEqual([
            '2027-06-11',
            '2027-06-12',
            '2027-06-13',
        ])
        expect(eventDayDates('2027-03-27', '2027-03-29')).toEqual([
            '2027-03-27',
            '2027-03-28',
            '2027-03-29',
        ])
        expect(eventDayDates('2027-01-31', '2027-02-01')).toEqual(['2027-01-31', '2027-02-01'])
    })

    it('legt höchstens vierzehn Tage auf einmal an und sagt, wenn es mehr wären', () => {
        expect(eventDayDates('2027-06-01', '2027-08-01')).toHaveLength(MAX_CREATE_DAYS)
        expect(exceedsCreateDays('2027-06-01', '2027-08-01')).toBe(true)
        expect(exceedsCreateDays('2027-06-01', '2027-06-14')).toBe(false)
        expect(exceedsCreateDays('2027-06-01', '')).toBe(false)
    })

    it('schickt die Tage nicht im Request der Veranstaltung mit', () => {
        const request = createEventRequest({...form, firstDay: '2027-06-11', lastDay: ''})
        expect(request).not.toHaveProperty('firstDay')
        expect(request).not.toHaveProperty('lastDay')
    })
})
