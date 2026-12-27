import {describe, expect, it} from 'vitest'
import {
    applyPurpose,
    canDuplicate,
    COPY_PARTS,
    copiesRegistrations,
    daysBetween,
    defaultPurpose,
    duplicateEventRequest,
    DuplicateEventForm,
    effectiveParts,
    nameForYear,
    offsetDays,
    partBlock,
    previewDates,
    sameWeekdayNextYear,
    STRUCTURE_PARTS,
    suggestedName,
    togglePart,
    upcomingEdition,
    yearsIn,
    yearsToCheck,
} from './duplicateEventLogic.ts'

const allowed = {mayAssignTeam: true}
const denied = {mayAssignTeam: false}

const source = {
    name: 'DM Coastal Rowing 2026',
    description: 'Die 12. Meisterschaft, erstmals 2015 ausgetragen. Meldeschluss 2026.',
    firstEventDay: '2026-08-08',
    lastEventDay: '2026-08-09',
    registrationAvailableFrom: '2026-05-01T08:00:00',
    registrationAvailableTo: '2026-07-25T20:00:00',
    lateRegistrationAvailableTo: '2026-08-01T20:00:00',
    paymentDueBy: '2026-07-31',
    latePaymentDueBy: undefined,
}

const form: DuplicateEventForm = {
    name: ' Regatta 2027 ',
    dates: 'SHIFT',
    firstDay: '2027-08-14',
    test: false,
    withRegistrations: false,
    parts: [...STRUCTURE_PARTS],
}

const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

describe('upcomingEdition', () => {
    it('bietet bei älteren Vorlagen den nächsten passenden Termin an', () => {
        expect(upcomingEdition('2026-08-08', '2028-08-11')).toBe('2028-08-12')
        expect(upcomingEdition('2026-08-08', '2028-08-13')).toBe('2029-08-11')
    })
    it('erhält den fünften Samstag trotz kürzerer Zwischenjahre', () => {
        expect(upcomingEdition('2020-02-29', '2048-01-01')).toBe('2048-02-29')
    })
    it('verdoppelt weder das Folgejahr noch Heute', () => {
        expect(upcomingEdition('2026-08-08', '2027-08-01')).toBeNull()
        expect(upcomingEdition('2026-08-08', '2028-08-12')).toBeNull()
        expect(upcomingEdition('', '2028-08-12')).toBeNull()
    })
})

describe('sameWeekdayNextYear', () => {
    it('bleibt beim Wochentag und beim wievielten im Monat', () => {
        // 08.08.2026 ist der zweite Samstag im August; 2027 ist das der 14.08. (53 Wochen).
        expect(sameWeekdayNextYear('2026-08-08')).toBe('2027-08-14')
        expect(daysBetween('2026-08-08', '2027-08-14')).toBe(371)
        // 14.08.2027 → zweiter Samstag im August 2028 (Schaltjahr): 12.08., 52 Wochen.
        expect(sameWeekdayNextYear('2027-08-14')).toBe('2028-08-12')
        expect(daysBetween('2027-08-14', '2028-08-12')).toBe(364)
    })

    it('ist über Schaltjahre immer 52 oder 53 Wochen entfernt', () => {
        const days = [
            '2023-03-04',
            '2024-01-01',
            '2024-02-24',
            '2024-02-29',
            '2024-12-31',
            '2026-08-14',
            '2027-02-28',
            '2027-06-05',
            '2028-02-29',
            '2028-10-31',
        ]
        days.forEach(day => {
            const next = sameWeekdayNextYear(day)!
            expect(weekday(next), day).toBe(weekday(day))
            expect([364, 371], day).toContain(daysBetween(day, next))
            expect(next.slice(5, 7), day).toBe(day.slice(5, 7))
            expect(Number(next.slice(0, 4)), day).toBe(Number(day.slice(0, 4)) + 1)
        })
    })

    it('nimmt den letzten, wenn es den fünften im Folgejahr nicht gibt', () => {
        // 29.02.2028 ist der fünfte Dienstag; Februar 2029 hat nur vier.
        expect(sameWeekdayNextYear('2028-02-29')).toBe('2029-02-27')
    })

    it('liefert nichts für einen unlesbaren Tag', () => {
        expect(sameWeekdayNextYear('')).toBeNull()
    })
})

describe('Teile und ihre Abhängigkeiten', () => {
    it('wählt mit an, was ein Teil braucht', () => {
        expect(togglePart([], 'SCHEDULE', true)).toEqual(['DAYS', 'COMPETITIONS', 'SCHEDULE'])
    })

    it('wählt mit ab, was einen Teil braucht', () => {
        expect(togglePart(['DAYS', 'COMPETITIONS', 'SCHEDULE', 'TIMING'], 'DAYS', false)).toEqual([
            'COMPETITIONS',
            'TIMING',
        ])
        expect(togglePart(['DAYS', 'COMPETITIONS', 'SCHEDULE'], 'COMPETITIONS', false)).toEqual([
            'DAYS',
        ])
    })

    it('lässt Unabhängiges in Ruhe', () => {
        expect(togglePart(['DAYS', 'BOARDS'], 'BOARDS', false)).toEqual(['DAYS'])
        expect(togglePart(['DAYS'], 'TEAM', true)).toEqual(['DAYS', 'TEAM'])
    })

    it('sperrt ohne Termine, was aus Terminen besteht', () => {
        expect(COPY_PARTS.filter(part => partBlock(part, 'NONE', allowed) === 'dates')).toEqual([
            'DAYS',
            'SCHEDULE',
            'SHIFTS',
        ])
        expect(COPY_PARTS.filter(part => partBlock(part, 'SHIFT', allowed) !== null)).toEqual([])
    })

    it('sperrt das Team ohne das Recht, es zu vergeben', () => {
        expect(partBlock('TEAM', 'SHIFT', denied)).toBe('team')
        expect(partBlock('TEAM', 'SHIFT', allowed)).toBeNull()
    })

    it('zählt gesperrte Teile und was sie braucht nicht mit', () => {
        const all = {parts: [...COPY_PARTS], dates: 'NONE' as const}
        expect(effectiveParts(all, denied)).toEqual([
            'COMPETITIONS',
            'TIMING',
            'BOARDS',
            'STREAM',
            'TASKS',
            'MATERIAL',
            'DOCUMENTS',
        ])
        expect(effectiveParts({parts: [...COPY_PARTS], dates: 'SHIFT'}, allowed)).toEqual([
            ...COPY_PARTS,
        ])
        // Ein Zeitplan, dem die Wettkämpfe fehlen, reist nicht mit (der Server lehnte ihn mit 422 ab).
        expect(effectiveParts({parts: ['DAYS', 'SCHEDULE'], dates: 'SHIFT'}, allowed)).toEqual([
            'DAYS',
        ])
    })
})

describe('Vorbelegungen', () => {
    it('Folgejahr: Aufbau ohne Meldungen, Dokumente und Team, ein Jahr später am selben Wochentag', () => {
        expect(applyPurpose('nextYear', source, allowed)).toEqual({
            dates: 'SHIFT',
            firstDay: '2027-08-14',
            test: false,
            withRegistrations: false,
            parts: [
                'DAYS',
                'COMPETITIONS',
                'SCHEDULE',
                'TIMING',
                'BOARDS',
                'STREAM',
                'TASKS',
                'SHIFTS',
                'MATERIAL',
            ],
        })
    })

    it('Proben: alles samt Meldungen als Testveranstaltung, Termine wie bisher', () => {
        const preset = applyPurpose('rehearsal', source, allowed)
        expect(preset.test).toBe(true)
        expect(preset.withRegistrations).toBe(true)
        expect(preset.firstDay).toBe('2026-08-08')
        expect(preset.parts).toEqual([...COPY_PARTS])
        expect(applyPurpose('rehearsal', source, denied).parts).not.toContain('TEAM')
    })

    it('Eigene Auswahl: echte Kopie des Aufbaus mit den Terminen der Quelle', () => {
        const preset = applyPurpose('custom', source, allowed)
        expect(preset.test).toBe(false)
        expect(preset.firstDay).toBe('2026-08-08')
        expect(preset.parts).toEqual([...STRUCTURE_PARTS])
    })

    it('kommt ohne Tage an der Quelle ohne neuen Tag aus', () => {
        expect(applyPurpose('nextYear', {firstEventDay: undefined}, allowed).firstDay).toBe('')
    })

    it('schlägt für eine vergangene Veranstaltung das Folgejahr vor, für eine kommende das Proben', () => {
        expect(defaultPurpose(source, '2026-12-22')).toBe('nextYear')
        expect(defaultPurpose(source, '2026-08-09')).toBe('rehearsal')
        expect(defaultPurpose(source, '2026-06-01')).toBe('rehearsal')
        expect(defaultPurpose({firstEventDay: undefined, lastEventDay: undefined})).toBe('nextYear')
    })
})

describe('Termine der Kopie', () => {
    it('verschiebt alle Termine um den Abstand der ersten Tage', () => {
        expect(offsetDays(source, form)).toBe(371)
        expect(previewDates(source, form, allowed, '2026-12-22')).toEqual([
            {key: 'firstDay', day: '2027-08-14', past: false},
            {key: 'lastDay', day: '2027-08-15', past: false},
            {key: 'registrationFrom', day: '2027-05-07', past: false},
            {key: 'registrationTo', day: '2027-07-31', past: false},
            {key: 'lateRegistrationTo', day: '2027-08-07', past: false},
            {key: 'paymentDueBy', day: '2027-08-06', past: false},
        ])
    })

    it('kennzeichnet Termine in der Vergangenheit', () => {
        const same = {...form, firstDay: '2026-08-08'}
        expect(previewDates(source, same, allowed, '2026-07-30').map(d => [d.key, d.past])).toEqual(
            [
                ['firstDay', false],
                ['lastDay', false],
                ['registrationFrom', true],
                ['registrationTo', true],
                ['lateRegistrationTo', false],
                ['paymentDueBy', false],
            ],
        )
    })

    it('zeigt einen eintägigen Wettkampf nur einmal und Tage nur, wenn sie mitkommen', () => {
        const oneDay = {...source, lastEventDay: source.firstEventDay}
        expect(previewDates(oneDay, form, allowed).map(d => d.key)).not.toContain('lastDay')
        const withoutDays = {...form, parts: togglePart(form.parts, 'DAYS', false)}
        expect(previewDates(source, withoutDays, allowed)[0].key).toBe('registrationFrom')
    })

    it('trägt ohne Termine keine', () => {
        expect(previewDates(source, {...form, dates: 'NONE'}, allowed)).toEqual([])
        expect(offsetDays(source, {...form, dates: 'NONE'})).toBe(0)
    })

    it('lässt die Termine stehen, wenn die Quelle keine Tage hat', () => {
        expect(offsetDays({...source, firstEventDay: undefined}, form)).toBe(0)
    })
})

describe('Name und Jahreszahlen', () => {
    const labels = {
        copy: (name: string) => `${name} (Kopie)`,
        test: (name: string) => `${name} (Test)`,
    }

    it('findet Jahreszahlen, jede einmal', () => {
        expect(yearsIn('Regatta 2026, wie 2025 und 2026; Startnummer 12026, Raum 1899a')).toEqual([
            '2026',
            '2025',
        ])
        expect(yearsIn(undefined)).toEqual([])
    })

    it('zählt die Jahreszahl im Namen mit', () => {
        expect(nameForYear('DM Coastal Rowing 2026', 1)).toBe('DM Coastal Rowing 2027')
        expect(nameForYear('Saison 2025/2026', 2)).toBe('Saison 2027/2028')
    })

    it('schlägt den Namen mit dem Jahr der Kopie vor, wenn es ein anderes ist', () => {
        expect(suggestedName(source, form, labels)).toBe('DM Coastal Rowing 2027')
    })

    it('hängt sonst „(Kopie)“ an', () => {
        expect(suggestedName(source, {...form, firstDay: '2026-09-05'}, labels)).toBe(
            'DM Coastal Rowing 2026 (Kopie)',
        )
        expect(suggestedName({...source, name: 'Herbstregatta'}, form, labels)).toBe(
            'Herbstregatta (Kopie)',
        )
        expect(suggestedName(source, {...form, dates: 'NONE'}, labels)).toBe(
            'DM Coastal Rowing 2026 (Kopie)',
        )
    })

    it('nennt eine Testveranstaltung nach der Quelle', () => {
        expect(suggestedName(source, {...form, test: true}, labels)).toBe(
            'DM Coastal Rowing 2026 (Test)',
        )
    })

    it('nennt die Jahreszahlen der Beschreibung, die nicht zum Jahr der Kopie passen', () => {
        expect(yearsToCheck(source, form)).toEqual(['2015', '2026'])
        expect(yearsToCheck(source, {...form, firstDay: '2026-09-05'})).toEqual(['2015'])
        expect(yearsToCheck(source, {...form, dates: 'NONE'})).toEqual(['2015', '2026'])
        expect(yearsToCheck({...source, description: undefined}, form)).toEqual([])
    })

    it('fragt bei einer Probe nicht nach Jahreszahlen', () => {
        expect(yearsToCheck(source, {...form, test: true})).toEqual([])
    })
})

describe('duplicateEventRequest', () => {
    it('sendet Name ohne Rand, den neuen ersten Tag und die Teile', () => {
        expect(duplicateEventRequest(form, allowed)).toEqual({
            name: 'Regatta 2027',
            firstDay: '2027-08-14',
            test: false,
            withRegistrations: false,
            parts: [...STRUCTURE_PARTS],
            dates: 'SHIFT',
        })
    })

    it('lässt die Termine stehen, wenn kein Tag gewählt ist', () => {
        expect(duplicateEventRequest({...form, firstDay: ''}, allowed).firstDay).toBeUndefined()
    })

    it('sendet ohne Termine weder einen Tag noch Teile aus Terminen', () => {
        const request = duplicateEventRequest({...form, dates: 'NONE'}, allowed)
        expect(request.dates).toBe('NONE')
        expect(request.firstDay).toBeUndefined()
        expect(request.parts).toEqual([
            'COMPETITIONS',
            'TIMING',
            'BOARDS',
            'STREAM',
            'TASKS',
            'MATERIAL',
        ])
    })

    it('kopiert Meldungen nur in eine Testveranstaltung und nur mit den Wettkämpfen', () => {
        expect(
            duplicateEventRequest({...form, withRegistrations: true}, allowed).withRegistrations,
        ).toBe(false)
        const test = {...form, test: true, withRegistrations: true}
        expect(duplicateEventRequest(test, allowed).withRegistrations).toBe(true)
        const withoutCompetitions = {...test, parts: togglePart(test.parts, 'COMPETITIONS', false)}
        expect(copiesRegistrations(withoutCompetitions, allowed)).toBe(false)
        expect(duplicateEventRequest(withoutCompetitions, allowed).withRegistrations).toBe(false)
    })

    it('sendet das Team nur mit dem Recht, es zu vergeben', () => {
        const withTeam = {...form, parts: [...COPY_PARTS]}
        expect(duplicateEventRequest(withTeam, allowed).parts).toContain('TEAM')
        expect(duplicateEventRequest(withTeam, denied).parts).not.toContain('TEAM')
    })
})

describe('canDuplicate', () => {
    it('verlangt einen Namen', () => {
        expect(canDuplicate(form)).toBe(true)
        expect(canDuplicate({...form, name: '   '})).toBe(false)
    })
})
