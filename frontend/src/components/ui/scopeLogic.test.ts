import {describe, expect, test} from 'vitest'
import {
    assignmentsByLevel,
    assignmentLevel,
    scopeSentence,
    settingsSectionScope,
    speakableOrganizerName,
} from './scopeLogic.ts'

const generic = ['Ausrichter', 'Organiser', 'Arrangør']

describe('speakableOrganizerName', () => {
    test('nennt den gewählten Ausrichter', () => {
        const organizers = [
            {id: 'a', name: 'Flensburger Ruderclub'},
            {id: 'b', name: 'Kieler Woche'},
        ]
        expect(speakableOrganizerName(organizers, 'b', generic)).toBe('Kieler Woche')
    })

    test('bei genau einem erreichbaren gilt der, auch ohne Auswahl', () => {
        expect(speakableOrganizerName([{id: 'a', name: 'FRC'}], undefined, generic)).toBe('FRC')
    })

    test('bei mehreren ohne Auswahl gibt es keinen Namen (kein stiller Rückfall auf den ersten)', () => {
        const organizers = [
            {id: 'a', name: 'FRC'},
            {id: 'b', name: 'KW'},
        ]
        expect(speakableOrganizerName(organizers, undefined, generic)).toBeUndefined()
    })

    test('ein Name, der nur das Gattungswort ist, zählt nicht als Name', () => {
        expect(
            speakableOrganizerName([{id: 'a', name: ' ausrichter '}], 'a', generic),
        ).toBeUndefined()
    })

    test('leere und fehlende Namen', () => {
        expect(speakableOrganizerName([{id: 'a', name: '  '}], 'a', generic)).toBeUndefined()
        expect(speakableOrganizerName([{id: 'a'}], 'a', generic)).toBeUndefined()
        expect(speakableOrganizerName([], 'a', generic)).toBeUndefined()
    })
})

describe('scopeSentence', () => {
    test('je Ebene ein Satz', () => {
        expect(scopeSentence('platform')).toEqual({key: 'scope.platform'})
        expect(scopeSentence('event')).toEqual({key: 'scope.event'})
        expect(scopeSentence('device')).toEqual({key: 'scope.device'})
    })

    test('der Ausrichter wird genannt, wenn er einen Namen hat', () => {
        expect(scopeSentence('organizer', 'FRC')).toEqual({
            key: 'scope.organizerNamed',
            organizer: 'FRC',
        })
        expect(scopeSentence('organizer')).toEqual({key: 'scope.organizer'})
    })

    test('der Name des Ausrichters steht nur im Satz des Ausrichters', () => {
        expect(scopeSentence('platform', 'FRC')).toEqual({key: 'scope.platform'})
        expect(scopeSentence('event', 'FRC')).toEqual({key: 'scope.event'})
    })
})

describe('assignmentLevel', () => {
    test('Veranstaltung vor Ausrichter vor Plattform', () => {
        expect(assignmentLevel({eventId: 'e'})).toBe('event')
        expect(assignmentLevel({organizerId: 'o'})).toBe('organizer')
        expect(assignmentLevel({})).toBe('platform')
        expect(assignmentLevel({organizerId: null, eventId: null})).toBe('platform')
    })
})

describe('settingsSectionScope', () => {
    test('nur „Dieses Gerät“ gilt nicht für die Veranstaltung', () => {
        expect(settingsSectionScope('device')).toBe('device')
        expect(settingsSectionScope('cash')).toBe('event')
        expect(settingsSectionScope(null)).toBe('event')
    })
})

describe('assignmentsByLevel', () => {
    test('ordnet von der Plattform zur Veranstaltung und nennt jede Rolle je Ebene einmal', () => {
        expect(
            assignmentsByLevel([
                {roleId: 'r1', eventId: 'e1', organizerId: 'o1'},
                {roleId: 'r1', eventId: 'e2', organizerId: 'o1'},
                {roleId: 'r2', organizerId: 'o1'},
                {roleId: 'r3'},
            ]),
        ).toEqual([
            {level: 'platform', roleIds: ['r3']},
            {level: 'organizer', roleIds: ['r2']},
            {level: 'event', roleIds: ['r1']},
        ])
    })

    test('ohne Zuweisungen bleibt nichts übrig', () => {
        expect(assignmentsByLevel([])).toEqual([])
    })
})
