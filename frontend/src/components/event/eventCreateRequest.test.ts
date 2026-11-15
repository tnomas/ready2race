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
    // Der Server bindet CreateEventRequest mit Kotlin-Pflichtfeldern ohne Vorgabe; fehlt eines,
    // antwortet er 400 („Failed to convert request body“), obwohl der generierte Typ es optional
    // nennt. Genau das brach das Anlegen im knappen Dialog (A3a-Review).
    it('schickt jedes Pflichtfeld des Servers mit', () => {
        const request = createEventRequest(form)
        for (const key of [
            'name',
            'published',
            'challengeEvent',
            'allowSelfSubmission',
            'submissionNeedsVerification',
            'allowParticipantSelfRegistration',
            'showBreaksOnPublicBoards',
            'publicResultsVisibility',
            'allowCrossClubRegistration',
        ] as const) {
            expect(request[key], key).not.toBeUndefined()
        }
    })

    it('legt unveröffentlicht und mit den zurückhaltenden Vorgaben an', () => {
        expect(createEventRequest(form)).toMatchObject({
            published: false,
            showBreaksOnPublicBoards: false,
            publicResultsVisibility: 'FINISHED_ONLY',
            allowCrossClubRegistration: false,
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
