import {describe, expect, it} from 'vitest'
import {
    descriptionYears,
    createEventRequest,
    eventDraft,
    hasDraftFields,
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

it('übernimmt nur ausgewählte Felder und setzt den Challenge-Modus nie automatisch', () => {
    const source = {
        ...form,
        description: 'Vorjahr',
        challengeEvent: true,
        invoicePrefix: '2026',
        registrationAvailableFrom: '2026-01-01',
        published: true,
    }
    const draft = eventDraft(source, {location: false, description: true, apps: false})
    expect(draft).toEqual({...form, name: '', description: 'Vorjahr', location: '', apps: []})
    expect(createEventRequest(draft).apps).toEqual(['raceOffice'])
    expect(createEventRequest(draft)).not.toHaveProperty('invoicePrefix')
})
it('behält eine ausdrücklich leere App-Auswahl und entfernt doppelte Einträge', () => {
    expect(eventDraft({apps: []}).apps).toEqual([])
    expect(eventDraft({apps: ['timing', 'raceOffice', 'timing']}).apps).toEqual(['timing'])
})

it('bietet die Vorlage nur bei übernehmbaren Angaben an', () => {
    expect(hasDraftFields({apps: ['raceOffice'], description: ' ', location: ''})).toBe(false)
    expect(hasDraftFields({apps: [], description: 'Beschreibung'})).toBe(true)
    expect(hasDraftFields({apps: ['timing']})).toBe(true)
})

it('übernimmt nur ausgewählte Apps der Vorlage und ergänzt das Regattabüro genau einmal', () => {
    const draft = eventDraft(form, {
        apps: ['material', 'material', 'boards'],
        location: false,
        description: false,
    })
    expect(createEventRequest(draft).apps).toEqual(['raceOffice', 'material'])
    expect(eventDraft(form, {apps: [], location: false, description: false}).apps).toEqual([])
})
it('nennt Jahreszahlen einmal und ignoriert längere Nummern', () => {
    expect(descriptionYears('14.06.2026 bis 2027, Stand 2026, 420260')).toEqual(['2026', '2027'])
    expect(descriptionYears('')).toEqual([])
})
