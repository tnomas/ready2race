import {describe, expect, test} from 'vitest'
import {livestreamStatus, raceOfficePhase, raceOfficeStatus} from './eventAppStatus.ts'

describe('Zustand Regattabüro', () => {
    test('zählt aufgerufene Läufe ohne Ergebnis und findet den nächsten geplanten Start', () => {
        expect(
            raceOfficeStatus([
                {activatedAt: null, startTime: 'ungültig', hasPlacesSet: false},
                {
                    activatedAt: '2026-08-14T10:00:00',
                    startTime: '2026-08-14T10:10:00',
                    hasPlacesSet: false,
                },
                {
                    activatedAt: '2026-08-14T09:00:00',
                    startTime: '2026-08-14T09:10:00',
                    hasPlacesSet: true,
                },
                {activatedAt: null, startTime: '2026-08-14T11:40:00', hasPlacesSet: false},
                {activatedAt: null, startTime: '2026-08-14T10:40:00', hasPlacesSet: false},
                {activatedAt: null, startTime: '2026-08-14T08:00:00', hasPlacesSet: true},
                {activatedAt: null, hasPlacesSet: false},
            ]),
        ).toEqual({called: 1, nextStart: '2026-08-14T10:40:00'})
    })

    test('ohne Läufe', () => {
        expect(raceOfficeStatus([])).toEqual({called: 0, nextStart: null})
        // Beendet mit ausgeschiedenem Boot (kein Platz): weder aufgerufen noch als Nächstes.
        expect(
            raceOfficeStatus([
                {
                    activatedAt: null,
                    startTime: '2026-11-21T03:08:00',
                    hasPlacesSet: false,
                    finishedAt: '2026-11-21T02:45:00',
                },
            ]),
        ).toEqual({called: 0, nextStart: null})
    })
})

describe('Zustand Livestream', () => {
    test('Szenen und Probemodus', () => {
        expect(livestreamStatus([{trialMode: true}, {trialMode: false}])).toEqual({
            scenes: 2,
            trial: 1,
        })
    })
})

describe('Abschnitt des Regattabüros (R-2)', () => {
    test('ohne Läufe Vorbereitung: erst Planung, mit Meldungen die Meldephase', () => {
        expect(raceOfficePhase(0, 0)).toBe('planning')
        expect(raceOfficePhase(0, 16)).toBe('registration')
        expect(raceOfficePhase(3, 16)).toBe('raceDay')
    })
})
