import {afterEach, describe, expect, it, vi} from 'vitest'
import {getRegistrationState} from '@utils/helpers.ts'
import {
    clubEntryGroups,
    clubRegistrationPhase,
    clubRegistrationStatus,
    daysUntil,
    organizerShortNameOf,
    phaseState,
    remainingKind,
    totalFees,
    type RegistrationPeriod,
} from './clubRegistrationStatusLogic.ts'

// Zeitstempel ohne Zone, wie die API sie liefert: die Tests hängen nicht an der Zone des Rechners.
const now = new Date('2026-12-19T12:00:00')

const period: RegistrationPeriod = {
    registrationAvailableFrom: '2026-12-01T08:00:00',
    registrationAvailableTo: '2026-12-24T18:00:00',
    lateRegistrationAvailableTo: '2026-12-30T18:00:00',
}

describe('daysUntil', () => {
    it('zählt Kalendertage: heute 0, morgen 1', () => {
        expect(daysUntil('2026-12-19T23:59:00', now)).toBe(0)
        expect(daysUntil('2026-12-20T00:01:00', now)).toBe(1)
        expect(daysUntil('2026-12-24T18:00:00', now)).toBe(5)
    })

    it('wird nie negativ', () => {
        expect(daysUntil('2026-12-01T00:00:00', now)).toBe(0)
    })
})

describe('clubRegistrationPhase', () => {
    it('offen: Meldeschluss, Resttage und die anschließende Nachmeldung', () => {
        expect(clubRegistrationPhase(period, now)).toEqual({
            kind: 'open',
            deadline: '2026-12-24T18:00:00',
            daysLeft: 5,
            lateUntil: '2026-12-30T18:00:00',
        })
    })

    it('offen ohne Meldeschluss: keine Frist, keine Resttage', () => {
        expect(
            clubRegistrationPhase({registrationAvailableFrom: '2026-12-01T08:00:00'}, now),
        ).toEqual({kind: 'open', deadline: null, daysLeft: null, lateUntil: null})
    })

    it('offen ohne Nachmeldezeitraum nennt keine Nachmeldung', () => {
        const phase = clubRegistrationPhase(
            {...period, lateRegistrationAvailableTo: undefined},
            now,
        )
        expect(phase).toMatchObject({kind: 'open', lateUntil: null})
    })

    it('Nachmeldung: Frist ist das Ende der Nachmeldung', () => {
        expect(clubRegistrationPhase(period, new Date('2026-12-28T09:00:00'))).toEqual({
            kind: 'late',
            deadline: '2026-12-30T18:00:00',
            daysLeft: 2,
        })
    })

    it('geschlossen nach der Nachmeldung nennt deren Ende', () => {
        expect(clubRegistrationPhase(period, new Date('2027-01-02T09:00:00'))).toEqual({
            kind: 'closed',
            closedAt: '2026-12-30T18:00:00',
        })
    })

    it('geschlossen ohne Nachmeldung nennt den Meldeschluss', () => {
        expect(
            clubRegistrationPhase(
                {...period, lateRegistrationAvailableTo: undefined},
                new Date('2026-12-25T09:00:00'),
            ),
        ).toEqual({kind: 'closed', closedAt: '2026-12-24T18:00:00'})
    })

    it('vor dem Beginn: nennt den Beginn', () => {
        expect(clubRegistrationPhase(period, new Date('2026-11-20T09:00:00'))).toEqual({
            kind: 'upcoming',
            opensAt: '2026-12-01T08:00:00',
        })
    })

    it('ohne Beginn steht der Zeitraum nicht fest', () => {
        expect(clubRegistrationPhase({}, now)).toEqual({kind: 'unscheduled'})
        expect(
            clubRegistrationPhase({registrationAvailableTo: '2026-12-24T18:00:00'}, now),
        ).toEqual({kind: 'unscheduled'})
    })

    it('ohne Beginn, aber mit abgelaufenem Meldeschluss: geschlossen', () => {
        expect(
            clubRegistrationPhase({registrationAvailableTo: '2026-12-01T18:00:00'}, now),
        ).toEqual({kind: 'closed', closedAt: '2026-12-01T18:00:00'})
    })
})

describe('phaseState', () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it('stimmt in jeder Lage mit getRegistrationState überein', () => {
        const periods: RegistrationPeriod[] = [
            period,
            {...period, lateRegistrationAvailableTo: undefined},
            {registrationAvailableFrom: period.registrationAvailableFrom},
            {registrationAvailableTo: period.registrationAvailableTo},
            {
                registrationAvailableTo: period.registrationAvailableTo,
                lateRegistrationAvailableTo: period.lateRegistrationAvailableTo,
            },
            {},
        ]
        const moments = [
            '2026-11-20T09:00:00',
            '2026-12-19T12:00:00',
            '2026-12-24T18:00:01',
            '2026-12-28T09:00:00',
            '2027-01-02T09:00:00',
        ]
        vi.useFakeTimers()
        for (const moment of moments) {
            vi.setSystemTime(new Date(moment))
            for (const p of periods) {
                expect(phaseState(clubRegistrationPhase(p, new Date(moment)))).toBe(
                    getRegistrationState(p),
                )
            }
        }
    })
})

describe('clubRegistrationStatus', () => {
    const status = (registered: boolean, canRegister: boolean, at: Date = now) =>
        clubRegistrationStatus({period, registered, canRegister, now: at})

    it('offen und noch nicht gemeldet: Meldung starten', () => {
        expect(status(false, true).action).toBe('start')
    })

    it('offen und gemeldet: Meldung bearbeiten', () => {
        expect(status(true, true)).toMatchObject({registered: true, action: 'edit'})
    })

    it('in der Nachmeldung bleibt die Handlung erhalten', () => {
        const late = new Date('2026-12-28T09:00:00')
        expect(status(false, true, late).action).toBe('start')
        expect(status(true, true, late).action).toBe('edit')
    })

    it('ohne das Recht zu melden gibt es keine Handlung', () => {
        expect(status(false, false).action).toBeNull()
        expect(status(true, false).action).toBeNull()
    })

    it('vor dem Beginn und nach dem Schluss gibt es keine Handlung', () => {
        expect(status(false, true, new Date('2026-11-20T09:00:00')).action).toBeNull()
        expect(status(true, true, new Date('2027-01-02T09:00:00')).action).toBeNull()
    })
})

describe('remainingKind', () => {
    it('heute, morgen, sonst Tage', () => {
        expect(remainingKind(0)).toBe('today')
        expect(remainingKind(1)).toBe('tomorrow')
        expect(remainingKind(2)).toBe('days')
    })
})

describe('totalFees', () => {
    it('addiert reguläres und Nachmeldegeld', () => {
        expect(totalFees({regularFees: '40.00', lateFees: '15.50'})).toBe(55.5)
        expect(totalFees({regularFees: '0', lateFees: '0'})).toBe(0)
    })
})

describe('clubEntryGroups', () => {
    const competition = {
        id: 'c1',
        identifier: '7',
        name: 'Männer-Einer',
        days: [],
        lateRegistrationAllowed: true,
        ratingCategoryRequired: false,
        materialDemands: [],
    }
    const entry = {
        key: 'e1',
        names: ['Broder Matthiesen'],
        late: false,
        locked: false,
        amount: 25,
        optionalFeeLabels: [],
        ratingCategoryId: null,
        material: [],
    }

    it('nennt je Wettkampf Kennung, Name und die Boote mit Meldegeld', () => {
        expect(
            clubEntryGroups({competitions: [{competition, kind: 'single', entries: [entry]}]}),
        ).toEqual([
            {
                competitionId: 'c1',
                label: '7 · Männer-Einer',
                kind: 'single',
                rows: [
                    {
                        key: 'e1',
                        names: ['Broder Matthiesen'],
                        late: false,
                        amount: 25,
                        material: [],
                    },
                ],
            },
        ])
    })

    it('zeigt nur laufende Materialanfragen mit ihrem Stand', () => {
        const groups = clubEntryGroups({
            competitions: [
                {
                    competition,
                    kind: 'team',
                    entries: [
                        {
                            ...entry,
                            material: [
                                {
                                    materialType: 'm1',
                                    typeName: 'C2x',
                                    category: 'BOAT',
                                    count: 1,
                                    providerName: 'Bootshaus Nord',
                                    change: 'keep',
                                    status: 'WAITLISTED',
                                },
                                {
                                    materialType: 'm2',
                                    typeName: 'Skulls',
                                    category: 'OTHER',
                                    count: 2,
                                    change: 'none',
                                },
                            ],
                        },
                    ],
                },
            ],
        })
        expect(groups[0].rows[0].material).toEqual([
            {typeName: 'C2x', providerName: 'Bootshaus Nord', status: 'WAITLISTED'},
        ])
    })
})

describe('organizerShortNameOf', () => {
    const organizers = [
        {id: 'o1', shortName: 'frc'},
        {id: 'o2', shortName: 'krv'},
    ]

    it('findet die Kurzadresse des Ausrichters der Veranstaltung', () => {
        expect(organizerShortNameOf(organizers, 'o2')).toBe('krv')
    })

    it('bleibt leer ohne Liste, ohne Ausrichter und bei unbekanntem Ausrichter', () => {
        expect(organizerShortNameOf([], 'o1')).toBeUndefined()
        expect(organizerShortNameOf(organizers, undefined)).toBeUndefined()
        expect(organizerShortNameOf(organizers, 'o9')).toBeUndefined()
    })
})
