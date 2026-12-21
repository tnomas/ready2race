import {describe, expect, it} from 'vitest'
import type {EventRegistrationFormData} from '../../pages/eventRegistration/EventRegistrationCreatePage.tsx'
import {
    draftDiffers,
    draftFitsTemplate,
    clearDrafts,
    draftKey,
    parseDraft,
    serializeDraft,
} from './registrationDraft.ts'

const form = (overrides: Partial<EventRegistrationFormData> = {}): EventRegistrationFormData => ({
    participants: [{id: 'p1', firstname: 'Ida', lastname: 'S', gender: 'F', year: 1992}],
    competitionRegistrations: [
        {competitionId: 'c1', teams: []},
        {competitionId: 'c2', teams: []},
    ],
    ...overrides,
})

const now = new Date('2026-12-22T10:00:00Z')

describe('Entwurf der Meldung', () => {
    it('trennt Entwürfe nach Veranstaltung und Verein', () => {
        expect(draftKey('e1', 'k1')).not.toBe(draftKey('e1', 'k2'))
        expect(draftKey('e1', 'k1')).not.toBe(draftKey('e2', 'k1'))
    })

    it('liest zurück, was gespeichert wurde', () => {
        const draft = parseDraft(serializeDraft(form(), now, 'u1'), now, 'u1')
        expect(draft?.data).toEqual(form())
        expect(draft?.savedAt).toBe(now.toISOString())
    })

    it('verwirft Unlesbares, fremde Fassungen und Abgelaufenes', () => {
        expect(parseDraft(null, now, 'u1')).toBeNull()
        expect(parseDraft('{kaputt', now, 'u1')).toBeNull()
        expect(
            parseDraft(JSON.stringify({version: 2, savedAt: now, data: form()}), now, 'u1'),
        ).toBeNull()
        expect(
            parseDraft(
                JSON.stringify({version: 1, owner: 'u1', savedAt: now, data: {participants: 1}}),
                now,
                'u1',
            ),
        ).toBeNull()
        const later = new Date('2027-01-06T10:00:01Z')
        expect(parseDraft(serializeDraft(form(), now, 'u1'), later, 'u1')).toBeNull()
        const stillFine = new Date('2027-01-05T09:00:00Z')
        expect(parseDraft(serializeDraft(form(), now, 'u1'), stillFine, 'u1')).not.toBeNull()
    })
})

describe('draftFitsTemplate', () => {
    it('passt bei gleichen Wettkämpfen in gleicher Reihenfolge und bekannten Personen', () => {
        expect(draftFitsTemplate(form(), form())).toBe(true)
    })

    it('passt nicht, wenn die Veranstaltung Wettkämpfe geändert oder umgestellt hat', () => {
        const reordered = form({
            competitionRegistrations: [
                {competitionId: 'c2', teams: []},
                {competitionId: 'c1', teams: []},
            ],
        })
        expect(draftFitsTemplate(form(), reordered)).toBe(false)
        expect(
            draftFitsTemplate(
                form(),
                form({competitionRegistrations: [{competitionId: 'c1', teams: []}]}),
            ),
        ).toBe(false)
    })

    it('passt nicht, wenn eine Person des Entwurfs im Verein fehlt – außer sie ist neu', () => {
        const withGone = form({
            participants: [{id: 'weg', firstname: 'A', lastname: 'B', gender: 'M', year: 1990}],
        })
        expect(draftFitsTemplate(withGone, form())).toBe(false)
        const withNew = form({
            participants: [
                ...form().participants,
                {id: 'neu', firstname: 'A', lastname: 'B', gender: 'M', year: 1990, isNew: true},
            ],
        })
        expect(draftFitsTemplate(withNew, form())).toBe(true)
    })

    it('passt nicht, wenn inzwischen Boote verbindlich geworden sind', () => {
        const locked = form({
            competitionRegistrations: [
                {
                    competitionId: 'c1',
                    teams: [
                        {
                            id: 't',
                            locked: true,
                            isLate: false,
                            namedParticipants: [],
                            materialOfferIds: [],
                        },
                    ],
                },
                {competitionId: 'c2', teams: []},
            ],
        })
        expect(draftFitsTemplate(form(), locked)).toBe(false)
    })
})

describe('draftDiffers', () => {
    it('bietet nichts an, wenn der Entwurf dem Stand des Servers gleicht', () => {
        expect(draftDiffers(form(), form())).toBe(false)
        expect(draftDiffers(form({message: 'Hallo'}), form())).toBe(true)
    })

    it('zählt vom Formular vorbelegte leere Felder nicht als Eingabe', () => {
        const prefilled = form({
            message: '',
            participants: [
                {
                    id: 'p1',
                    firstname: 'Ida',
                    lastname: 'S',
                    gender: 'F',
                    year: 1992,
                    external: false,
                    externalClubName: '',
                    competitionsSingle: [],
                },
            ],
        })
        expect(draftDiffers(prefilled, form())).toBe(false)
    })
})

describe('Entwürfe und Konto', () => {
    const memory = (entries: Record<string, string>) => {
        const data = new Map(Object.entries(entries))
        return {
            get length() {
                return data.size
            },
            key: (i: number) => [...data.keys()][i] ?? null,
            getItem: (k: string) => data.get(k) ?? null,
            removeItem: (k: string) => void data.delete(k),
            keys: () => [...data.keys()],
        }
    }

    it('ein Entwurf eines anderen Kontos wird nicht angeboten', () => {
        expect(parseDraft(serializeDraft(form(), now, 'u1'), now, 'u2')).toBeNull()
        // Entwürfe ohne Besitzer (ältere Fassung) gehören niemandem.
        expect(
            parseDraft(JSON.stringify({version: 1, savedAt: now, data: form()}), now, 'u1'),
        ).toBeNull()
    })

    it('Abmelden entfernt alle Entwürfe und lässt alles andere stehen', () => {
        const storage = memory({
            [draftKey('e1', 'k1')]: serializeDraft(form(), now, 'u1'),
            [draftKey('e2', 'k1')]: serializeDraft(form(), now, 'u2'),
            [draftKey('e3', 'k1')]: '{kaputt',
            'session.admin': 'bleibt',
            'registration.other': 'bleibt',
        })
        clearDrafts(storage)
        expect(storage.keys()).toEqual(['session.admin', 'registration.other'])
    })

    it('Anmelden behält nur die Entwürfe des eigenen Kontos', () => {
        const storage = memory({
            [draftKey('e1', 'k1')]: serializeDraft(form(), now, 'u1'),
            [draftKey('e2', 'k1')]: serializeDraft(form(), now, 'u2'),
            [draftKey('e3', 'k1')]: '{kaputt',
            [draftKey('e4', 'k1')]: JSON.stringify({version: 1, savedAt: now, data: form()}),
            'session.admin': 'bleibt',
        })
        clearDrafts(storage, 'u1')
        expect(storage.keys()).toEqual([draftKey('e1', 'k1'), 'session.admin'])
    })
})
