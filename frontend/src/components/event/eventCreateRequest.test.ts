import {describe, expect, it} from 'vitest'
import {createEventRequest} from './eventCreateRequest.ts'

const form = {
    name: 'Förde-Sprint',
    description: '',
    location: 'Flensburg',
    challengeEvent: false,
    challengeResultType: 'DISTANCE' as const,
}

describe('createEventRequest', () => {
    // Seit B3b setzt der Server die Vorgaben selbst (CreateEventRequest: nur name und
    // challengeEvent Pflicht); die Oberfläche schickt nur, was der Dialog abfragt.
    it('schickt nur, was der Dialog abfragt', () => {
        expect(Object.keys(createEventRequest(form)).sort()).toEqual(
            ['challengeEvent', 'challengeResultType', 'description', 'location', 'name'].sort(),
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
})
