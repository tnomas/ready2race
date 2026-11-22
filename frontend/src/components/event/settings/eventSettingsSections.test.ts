import {describe, expect, it} from 'vitest'
import {
    EVENT_SETTINGS_SECTIONS,
    EventSettingField,
    eventSettingSectionOf,
    splitEventSettingsPatch,
} from './eventSettingsSections.ts'

describe('EVENT_SETTINGS_SECTIONS', () => {
    it('ordnet jedes Feld genau einem Abschnitt zu', () => {
        const seen = new Map<string, string>()
        for (const [key, section] of Object.entries(EVENT_SETTINGS_SECTIONS)) {
            for (const field of section.fields) {
                expect(seen.get(field), field).toBeUndefined()
                seen.set(field, key)
            }
        }
        expect(seen.size).toBe(25) // + apps (Einrichten, ADR-0125)
    })

    it('leerbar ist nur, was der Abschnitt kennt', () => {
        for (const section of Object.values(EVENT_SETTINGS_SECTIONS)) {
            for (const field of section.clearable) {
                expect((section.fields as readonly string[]).includes(field)).toBe(true)
            }
        }
    })

    it('kennt das Recht je Abschnitt', () => {
        expect(EVENT_SETTINGS_SECTIONS.setup.privilege.resource).toBe('EVENT')
        expect(EVENT_SETTINGS_SECTIONS.planning.privilege.resource).toBe('COMPETITION')
        expect(EVENT_SETTINGS_SECTIONS.registration.privilege.resource).toBe('REGISTRATION')
        expect(EVENT_SETTINGS_SECTIONS.raceDay.privilege.resource).toBe('EXECUTION')
        expect(EVENT_SETTINGS_SECTIONS.results.privilege.resource).toBe('RESULT')
        expect(EVENT_SETTINGS_SECTIONS.cash.privilege.resource).toBe('INVOICE')
        expect(EVENT_SETTINGS_SECTIONS.displays.privilege.resource).toBe('BOARD')
        for (const s of Object.values(EVENT_SETTINGS_SECTIONS)) {
            expect(s.privilege).toMatchObject({action: 'UPDATE', scope: 'GLOBAL'})
        }
    })
})

describe('eventSettingSectionOf', () => {
    it.each<[EventSettingField, string]>([
        ['name', 'setup'],
        ['published', 'setup'],
        ['mixedTeamTerm', 'planning'],
        ['teamNumbersAsStartNumbers', 'registration'],
        ['registrationAvailableTo', 'registration'],
        ['chainProgressionMode', 'raceDay'],
        ['executionAutoRefreshSeconds', 'raceDay'],
        ['publicResultsVisibility', 'results'],
        ['resultsRequireRelease', 'results'],
        ['invoicePrefix', 'cash'],
        ['showBreaksOnPublicBoards', 'displays'],
    ])('%s → %s', (field, section) => {
        expect(eventSettingSectionOf(field)).toBe(section)
    })
})

describe('splitEventSettingsPatch', () => {
    it('schickt nur die Felder des Patch an ihren Abschnitt', () => {
        expect(splitEventSettingsPatch({published: true})).toEqual([
            {section: 'setup', body: {published: true}},
        ])
    })

    it('leert ein leerbares Feld über clear', () => {
        expect(splitEventSettingsPatch({latePaymentDueBy: undefined})).toEqual([
            {section: 'cash', body: {clear: ['latePaymentDueBy']}},
        ])
        expect(splitEventSettingsPatch({description: ''})).toEqual([
            {section: 'setup', body: {clear: ['description']}},
        ])
    })

    it('verwirft ein Leeren, das der Abschnitt nicht kennt', () => {
        expect(splitEventSettingsPatch({name: undefined})).toEqual([])
    })

    it('teilt einen Patch über mehrere Abschnitte in fester Reihenfolge', () => {
        expect(
            splitEventSettingsPatch({
                showBreaksOnPublicBoards: true,
                invoicePrefix: 'CRF26',
                paymentDueBy: undefined,
                name: 'DM',
            }),
        ).toEqual([
            {section: 'setup', body: {name: 'DM'}},
            {section: 'cash', body: {invoicePrefix: 'CRF26', clear: ['paymentDueBy']}},
            {section: 'displays', body: {showBreaksOnPublicBoards: true}},
        ])
    })

    it('übernimmt false und 0 als Wert', () => {
        expect(
            splitEventSettingsPatch({executionAutoRefresh: false, executionAutoRefreshSeconds: 0}),
        ).toEqual([
            {
                section: 'raceDay',
                body: {executionAutoRefresh: false, executionAutoRefreshSeconds: 0},
            },
        ])
    })
})
