import {describe, expect, test} from 'vitest'
import {
    EventScheduleSlotDto,
    MatchForRunningStatusDto,
    UnplannedSetupMatchDto,
} from '@api/types.gen.ts'
import {
    bandCallOffered,
    bandMatchLabel,
    raceDayBand,
    RaceDayBandInput,
    RaceDayBandModel,
} from './raceDayBandLogic.ts'

let n = 0
const slot = (
    startTime: string,
    extra: Partial<EventScheduleSlotDto> = {},
): EventScheduleSlotDto => {
    n += 1
    return {
        id: `s${n}`,
        startTime,
        state: 'LINKED',
        competitionId: 'c1',
        competitionIdentifier: '17',
        competitionShortName: 'CM 4x+',
        competitionName: 'Männer Vierer',
        roundName: 'Vorlauf',
        matchName: `Lauf ${n}`,
        matchId: `m${n}`,
        matchTeamsTotal: 4,
        matchTeamsScored: 0,
        matchTeamsRaced: 0,
        matchTeamsDeregistered: 0,
        ...extra,
    }
}
const finished = (t: string) => ({matchActivatedAt: null, matchFinishedAt: t, matchStartedAt: t})
const preparing = {matchActivatedAt: '2026-08-14T09:00:00'}
const running = {matchActivatedAt: '2026-08-14T09:00:00', matchStartedAt: '2026-08-14T09:01:00'}

const input = (extra: Partial<RaceDayBandInput>): RaceDayBandInput => ({
    challengeEvent: false,
    mode: 'SCHIEDSRICHTER',
    slots: [],
    unplanned: [],
    matches: null,
    ...extra,
})

const band = (model: RaceDayBandModel) => {
    if (model.kind !== 'band') throw new Error('kein Band')
    return model
}

describe('Band „Jetzt": Handgriffe', () => {
    test('erster Lauf des Tages: nichts aufgerufen, nichts beendet → Aufrufen von Hand', () => {
        const a = slot('2026-08-14T09:00:00')
        const b = slot('2026-08-14T09:00:00')
        const c = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b, c]})))
        expect(m.manual?.reason).toBe('firstOfDay')
        // Die ganze Startgruppe: die Kette würde beide gemeinsam rufen.
        expect(m.manual?.group.matches.map(x => x.slotId)).toEqual([a.id, b.id])
        expect(m.next.map(g => g.startTime)).toEqual(['2026-08-14T09:10:00'])
        expect(m.current).toEqual([])
    })

    test('Schiedsrichter-Modus mit laufendem Lauf: kein Handgriff, die Automatik ruft', () => {
        const a = slot('2026-08-14T09:00:00', running)
        const b = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b], mode: 'SCHIEDSRICHTER'})))
        expect(m.automatic).toBe('referee')
        expect(m.manual).toBeNull()
        expect(m.current.map(x => x.status.state)).toEqual(['RUNNING'])
        expect(m.next[0].matches[0].slotId).toBe(b.id)
    })

    test('Kette deaktiviert: nach einem beendeten Lauf ist der nächste ein Handgriff', () => {
        const a = slot('2026-08-14T09:00:00', finished('2026-08-14T09:08:00'))
        const b = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b], mode: 'DEAKTIVIERT'})))
        expect(m.automatic).toBe('off')
        expect(m.manual?.reason).toBe('chainOff')
        expect(m.manual?.group.matches[0].slotId).toBe(b.id)
    })

    test('Automatik an, aber nichts aufgerufen (Aufruf zurückgenommen): Handgriff „idle"', () => {
        const a = slot('2026-08-14T09:00:00', finished('2026-08-14T09:08:00'))
        const b = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b], mode: 'REGATTABUERO'})))
        expect(m.automatic).toBe('office')
        expect(m.manual?.reason).toBe('idle')
    })

    test('mehrere Läufe gleichzeitig in Vorbereitung: alle im Band, kein Handgriff', () => {
        const a = slot('2026-08-14T09:00:00', preparing)
        const b = slot('2026-08-14T09:00:00', preparing)
        const c = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b, c]})))
        expect(m.current.map(x => x.slotId)).toEqual([a.id, b.id])
        expect(m.current.every(x => x.called && x.status.state === 'PREPARING')).toBe(true)
        expect(m.manual).toBeNull()
    })

    test('Lauf in Klärung: steht im Band, hält die Kette aber nicht auf', () => {
        const a = slot('2026-08-14T09:00:00', {
            ...finished('2026-08-14T09:08:00'),
            matchFinishedAt: null,
            matchClarificationSince: '2026-08-14T09:09:00',
        })
        const b = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b], mode: 'SCHIEDSRICHTER'})))
        expect(m.current.map(x => x.status.state)).toEqual(['CLARIFICATION'])
        expect(m.manual?.group.matches[0].slotId).toBe(b.id)
        expect(m.manual?.reason).toBe('idle')
        // Wie im Schiedsrichter-Dashboard: an einem strittigen Lauf weder Aufrufen noch
        // Zurücknehmen (das löschte den Ist-Start des gefahrenen Laufs).
        expect(bandCallOffered(m.current[0])).toBe(false)
        expect(bandCallOffered(m.manual!.group.matches[0])).toBe(true)
    })

    test('Tageswechsel: Tag 1 fertig, Tag 2 noch nicht begonnen → erster Lauf des Tages', () => {
        const a = slot('2026-08-14T17:00:00', finished('2026-08-14T17:08:00'))
        const b = slot('2026-08-15T09:00:00')
        const m = band(raceDayBand(input({slots: [a, b]})))
        expect(m.manual?.reason).toBe('firstOfDay')
        expect(m.manual?.group.day).toBe('2026-08-15')
    })

    test('nächste Gruppe wartet auf ihre Runde: kein Knopf, eigener Hinweis', () => {
        const a = slot('2026-08-14T09:00:00', finished('2026-08-14T09:08:00'))
        const b = slot('2026-08-14T09:10:00', {state: 'WAITING', matchId: null})
        const m = band(raceDayBand(input({slots: [a, b]})))
        expect(m.manual).toBeNull()
        expect(m.waitingForRound?.startTime).toBe('2026-08-14T09:10:00')
    })

    test('Freilos ohne Rennen und abgesagte Slots sind keine nächsten Starts', () => {
        const a = slot('2026-08-14T09:00:00', {bye: {cause: 'NO_OPPONENT', mustRace: false}})
        const b = slot('2026-08-14T09:05:00', {state: 'SKIPPED'})
        const c = slot('2026-08-14T09:10:00')
        const m = band(raceDayBand(input({slots: [a, b, c]})))
        expect(m.manual?.group.matches.map(x => x.slotId)).toEqual([c.id])
    })
})

describe('Band „Jetzt": Läufe ohne Slot', () => {
    const unplanned = (extra: Partial<UnplannedSetupMatchDto> = {}): UnplannedSetupMatchDto => ({
        setupMatchId: 'sm1',
        competitionId: 'c2',
        competitionName: 'Frauen Einer',
        roundName: 'Finale',
        matchName: 'A',
        ...extra,
    })
    // Die Lauf-Kennung IST die Kennung des Setup-Laufs (`competition_match` hat
    // `competition_setup_match` als Primärschlüssel).
    const known = (extra: Partial<MatchForRunningStatusDto> = {}): MatchForRunningStatusDto => ({
        id: 'sm1',
        competitionId: 'c2',
        competitionName: 'Frauen Einer',
        roundNumber: 2,
        roundName: 'Finale',
        matchNumber: 1,
        matchName: 'A',
        hasPlacesSet: false,
        ...extra,
    })

    test('aufrufbar mit Lauf-Kennung aus der Lauf-Liste; die Automatik ruft ihn nie', () => {
        const m = band(raceDayBand(input({unplanned: [unplanned()], matches: [known()]})))
        expect(m.unplannedCallable.map(x => x.matchId)).toEqual(['sm1'])
        expect(m.manual).toBeNull()
    })

    test('aufgerufen: steht unter „Jetzt" mit Zurücknehmen, nicht mehr unter aufrufbar', () => {
        const m = band(
            raceDayBand(
                input({
                    unplanned: [unplanned({matchActivatedAt: '2026-08-14T09:00:00'})],
                    matches: [known({activatedAt: '2026-08-14T09:00:00'})],
                }),
            ),
        )
        expect(m.current.map(x => [x.kind, x.status.state, x.matchId])).toEqual([
            ['unplanned', 'PREPARING', 'sm1'],
        ])
        expect(m.unplannedCallable).toEqual([])
    })

    test('gleicher Wettkampf, gleiche Runde, gleicher Laufname: nie ein fremder Lauf', () => {
        // Der eigene Lauf fehlt in der Lauf-Liste (etwa weil alle Plätze gesetzt sind), ein
        // gleichnamiger anderer steht drin: Über Namen zugeordnet, riefe der Knopf den falschen.
        const m = band(
            raceDayBand(
                input({
                    unplanned: [unplanned()],
                    matches: [known({id: 'sm-other', matchNumber: 2})],
                }),
            ),
        )
        expect(m.unplannedCallable).toEqual([])
    })

    test('zwei gleichnamige Läufe ohne Slot: jeder bekommt seine eigene Kennung', () => {
        const m = band(
            raceDayBand(
                input({
                    unplanned: [
                        unplanned({setupMatchId: 'sm1', matchName: null}),
                        unplanned({setupMatchId: 'sm2', matchName: null}),
                    ],
                    matches: [
                        known({id: 'sm2', matchName: null, matchNumber: 2}),
                        known({id: 'sm1', matchName: null}),
                    ],
                }),
            ),
        )
        expect(m.unplannedCallable.map(x => [x.key, x.matchId])).toEqual([
            ['unplanned:sm1', 'sm1'],
            ['unplanned:sm2', 'sm2'],
        ])
    })

    test('Lauf noch nicht angelegt (Runde nicht gesetzt): kein Knopf', () => {
        const m = band(raceDayBand(input({unplanned: [unplanned()], matches: []})))
        expect(m.unplannedCallable).toEqual([])
    })

    test('zählt alle nicht verplanten Läufe wie die Tabelle des Zeitplans', () => {
        // Die Tabelle „Nicht verplante Läufe" listet jeden Setup-Lauf ohne Slot, auch den einer
        // noch nicht angelegten Runde; das Band nennt dieselbe Zahl und daneben, wie viele davon
        // aufrufbar sind.
        const m = band(
            raceDayBand(
                input({
                    unplanned: [
                        unplanned({setupMatchId: 'sm1'}),
                        unplanned({setupMatchId: 'sm-future', roundName: 'Hauptrunde'}),
                    ],
                    matches: [known({id: 'sm1'})],
                }),
            ),
        )
        expect(m.unplannedTotal).toBe(2)
        expect(m.unplannedCallable.map(x => x.matchId)).toEqual(['sm1'])
    })

    test('aufgerufen, aber nicht mehr in der Lauf-Liste: Zurücknehmen bleibt möglich', () => {
        const m = band(
            raceDayBand(
                input({
                    unplanned: [unplanned({matchActivatedAt: '2026-08-14T09:00:00'})],
                    matches: [],
                }),
            ),
        )
        expect(m.current.map(x => x.matchId)).toEqual(['sm1'])
    })

    test('verplante Läufe zählen nicht als „ohne Slot"', () => {
        const s = slot('2026-08-14T09:00:00')
        const m = band(
            raceDayBand(
                input({
                    slots: [s],
                    unplanned: [unplanned()],
                    matches: [known({id: s.matchId!, competitionId: 'c2'})],
                }),
            ),
        )
        expect(m.unplannedCallable).toEqual([])
    })
})

describe('Band „Jetzt": kein Band', () => {
    test('Challenge-Veranstaltung: keine Läufe, kein Band', () => {
        expect(
            raceDayBand(input({challengeEvent: true, slots: [slot('2026-08-14T09:00:00')]})),
        ).toEqual({kind: 'none'})
    })

    test('ohne verplante und ohne nicht verplante Läufe kein Band', () => {
        expect(raceDayBand(input({slots: [slot('2026-08-14T12:00:00', {state: 'FREE'})]}))).toEqual(
            {kind: 'none'},
        )
    })

    test('Kurzform eines Laufs', () => {
        const m = band(
            raceDayBand(input({slots: [slot('2026-08-14T09:00:00', {matchName: 'Lauf 1'})]})),
        )
        expect(
            bandMatchLabel({
                ...m.manual!.group.matches[0],
                roundName: 'Finale',
                matchName: 'Finale',
            }),
        ).toBe('17 CM 4x+ · Finale')
        expect(bandMatchLabel(m.manual!.group.matches[0])).toBe('17 CM 4x+ · Vorlauf · Lauf 1')
    })
})
