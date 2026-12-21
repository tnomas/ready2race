import {describe, expect, it} from 'vitest'
import {clubResults, clubStarts, raceDayStage} from './clubRaceDayLogic.ts'

describe('raceDayStage', () => {
    const at = (iso: string) => new Date(iso)

    it('zeigt den Renntag erst kurz vorher, währenddessen und danach', () => {
        expect(raceDayStage('2027-01-16', '2027-01-18', at('2027-01-10T12:00:00'))).toBe('far')
        expect(raceDayStage('2027-01-16', '2027-01-18', at('2027-01-13T12:00:00'))).toBe('soon')
        expect(raceDayStage('2027-01-16', '2027-01-18', at('2027-01-16T06:00:00'))).toBe('running')
        expect(raceDayStage('2027-01-16', '2027-01-18', at('2027-01-18T23:00:00'))).toBe('running')
        expect(raceDayStage('2027-01-16', '2027-01-18', at('2027-01-19T08:00:00'))).toBe('over')
    })

    it('kommt ohne Termin und ohne Endtag zurecht', () => {
        expect(raceDayStage(undefined, undefined, at('2027-01-16T12:00:00'))).toBe('far')
        expect(raceDayStage('2027-01-16', undefined, at('2027-01-16T12:00:00'))).toBe('running')
        expect(raceDayStage('2027-01-16', undefined, at('2027-01-17T12:00:00'))).toBe('over')
    })
})

const person = (id: string, firstName: string) => ({participantId: id, firstName, lastName: 'X'})
const own = new Set(['p1', 'p2'])

describe('clubStarts', () => {
    const match = (
        id: string,
        time: string | null,
        teams: Parameters<typeof clubStarts>[0][0]['teams'],
    ) => ({
        matchId: id,
        competitionName: 'Männer-Einer',
        roundName: 'Vorlauf',
        matchName: 'Vorlauf 2',
        scheduledStartTime: time,
        teams,
    })

    it('nennt nur Läufe mit eigenen Booten, früheste zuerst, mit Startnummer', () => {
        const starts = clubStarts(
            [
                match('m2', '2027-01-16T11:00:00', [
                    {startNumber: 4, participants: [person('p2', 'Ole')]},
                ]),
                match('m1', '2027-01-16T09:30:00', [
                    {startNumber: 1, participants: [person('fremd', 'Kai')]},
                    {startNumber: 3, participants: [person('p1', 'Broder')]},
                ]),
                match('m3', '2027-01-16T08:00:00', [
                    {startNumber: 2, participants: [person('fremd', 'Kai')]},
                ]),
            ],
            own,
        )
        expect(starts.map(s => [s.time, s.crew, s.startNumber, s.match])).toEqual([
            ['2027-01-16T09:30:00', 'Broder X', 3, 'Vorlauf 2'],
            ['2027-01-16T11:00:00', 'Ole X', 4, 'Vorlauf 2'],
        ])
    })

    it('lässt abgemeldete Boote weg und stellt Läufe ohne Zeit ans Ende', () => {
        const starts = clubStarts(
            [
                match('m1', null, [{startNumber: 1, participants: [person('p1', 'Broder')]}]),
                match('m2', '2027-01-16T09:30:00', [
                    {startNumber: 2, deregistered: true, participants: [person('p2', 'Ole')]},
                    {startNumber: 5, participants: [person('p1', 'Broder')]},
                ]),
            ],
            own,
        )
        expect(starts.map(s => [s.key, s.time])).toEqual([
            ['m2-5', '2027-01-16T09:30:00'],
            ['m1-1', null],
        ])
    })
})

describe('clubResults', () => {
    const result = (
        teams: Parameters<typeof clubResults>[0][0]['teams'],
        resultPending = false,
    ) => ({
        matchId: 'm1',
        competitionName: 'Frauen-Doppelvierer',
        roundName: 'Finale',
        matchName: 'Finale',
        resultPending,
        teams,
    })

    it('zeigt Platz und Zeit der eigenen Boote, Runde nicht doppelt', () => {
        expect(
            clubResults(
                [
                    result([
                        {
                            startNumber: 1,
                            place: 1,
                            timeString: '3:44.8',
                            participants: [person('p1', 'Ida')],
                        },
                        {
                            startNumber: 2,
                            place: 2,
                            timeString: '3:50.1',
                            participants: [person('fremd', 'Kai')],
                        },
                    ]),
                ],
                own,
            ),
        ).toEqual([
            {
                key: 'm1-1',
                competition: 'Frauen-Doppelvierer',
                match: 'Finale',
                crew: 'Ida X',
                place: 1,
                time: '3:44.8',
                outcome: 'placed',
            },
        ])
    })

    it('unterscheidet nicht gewertet, abgemeldet und ausstehend', () => {
        const outcomes = (teams: Parameters<typeof clubResults>[0][0]['teams'], pending = false) =>
            clubResults([result(teams, pending)], own).map(r => [r.outcome, r.place])
        expect(
            outcomes([{startNumber: 1, failed: true, participants: [person('p1', 'Ida')]}]),
        ).toEqual([['failed', null]])
        expect(
            outcomes([{startNumber: 1, deregistered: true, participants: [person('p1', 'Ida')]}]),
        ).toEqual([['deregistered', null]])
        expect(
            outcomes([{startNumber: 1, place: 1, participants: [person('p1', 'Ida')]}], true),
        ).toEqual([['pending', null]])
    })
})
