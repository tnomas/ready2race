import {describe, expect, it} from 'vitest'
import {createEventRequest, eventDraft} from './eventCreateRequest.ts'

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

it('übernimmt nur Ort und Apps in einen neuen, frei bearbeitbaren Entwurf', () => {
    const source = {
        ...form,
        challengeEvent: true,
        description: 'Vorjahr',
        published: true,
        invoicePrefix: 'A',
        registrationCount: 20,
    }
    const draft = eventDraft(source)
    expect(draft).toEqual({...form, name: ''})
    draft.apps.pop()
    expect(source.apps).toHaveLength(2)
    expect(createEventRequest(draft).apps).toContain('raceOffice')
})
