import type {EventScheduleDto} from '@api/types.gen'
import {it, expect} from 'vitest'
import {
    laterPracticeDelay,
    practiceDayChanges,
    beginTeam,
    hasPracticeProgress,
    practiceHeatConflicts,
    teamExercise,
    practiceRole,
    begin,
    exercise,
    practiceProgram,
    practiceOverlaps,
    practiceForecast,
} from './exercise'

const runs = ['2027-04-04T10:00', '2027-04-04T10:05', '2027-04-05T10:00'].map((time, i) => ({
    time,
    id: String(i),
    label: 'Lauf ' + i,
}))
const start = (s = begin(runs)) => exercise(exercise(s, {type: 'call'}), {type: 'start'})
it('behält die Uhr beim Wechsel und zählt ausgelassene Läufe nicht als beendet', () => {
    const first = exercise(start(), {type: 'tick', seconds: 60})
    const last = exercise(first, {type: 'select', index: 2})
    const after = exercise(start(last), {type: 'finish'})
    expect(after.index).toBe(0)
    expect(after.runs[0].elapsed).toBe(60)
    expect(exercise(after, {type: 'select', index: 2})).toBe(after)
    const next = exercise(after, {type: 'finish'})
    expect(next.index).toBe(1)
    expect(exercise(start(next), {type: 'finish'}).index).toBe(-1)
})
it('verschiebt nur noch nicht aufgerufene Läufe des Tages ab der Auswahl', () => {
    const second = exercise(begin(runs), {type: 'select', index: 1})
    const active = start(second)
    const first = exercise(active, {type: 'select', index: 0})
    expect(exercise(first, {type: 'delay', minutes: 15}).runs.map(r => r.delay)).toEqual([15, 0, 0])
    expect(exercise(begin(runs), {type: 'delay', minutes: 10}).runs.map(r => r.delay)).toEqual([
        10, 10, 0,
    ])
})
it('hält beim Funkloch den Zieleinlauf fest und übernimmt ihn bei Rückkehr genau einmal', () => {
    const offline = exercise(start(), {type: 'network'})
    const timed = exercise(offline, {type: 'tick', seconds: 30})
    const pending = exercise(timed, {type: 'finish'})
    expect(pending.runs[0]).toMatchObject({phase: 'pending', elapsed: 30})
    expect(exercise(pending, {type: 'select', index: 2})).toBe(pending)
    expect(exercise(pending, {type: 'finish'})).toBe(pending)
    const done = exercise(pending, {type: 'network'})
    expect(done.index).toBe(1)
    expect(done.runs[0]).toMatchObject({phase: 'finished', elapsed: 30})
    expect(exercise(done, {type: 'network'})).toBe(done)
    expect(exercise(done, {type: 'restart'})).toEqual(begin(runs))
})
it('verwirft nach Fehlstart die Übungszeit und erlaubt die Rücknahme des Aufrufs', () => {
    const timed = exercise(start(), {type: 'tick', seconds: 300})
    const retry = exercise(timed, {type: 'falseStart'})
    expect(retry.runs[0]).toMatchObject({phase: 'called', elapsed: 0, restarts: 1})
    expect(exercise(retry, {type: 'withdraw'}).runs[0].phase).toBe('waiting')
    expect(exercise(retry, {type: 'finish'})).toBe(retry)
})

it('prüft eine verlorene Antwort ohne zweiten Zieleinlauf oder Laufwechsel', () => {
    const offline = exercise(start(), {type: 'network'})
    const timed = exercise(offline, {type: 'tick', seconds: 60})
    const pending = exercise(timed, {type: 'finish'})
    const unknown = exercise(pending, {type: 'loseReply'})
    expect(unknown.offline).toBe(false)
    expect(unknown.runs[0].phase).toBe('unconfirmed')
    expect(exercise(unknown, {type: 'select', index: 1})).toBe(unknown)
    for (const type of ['finish', 'network', 'loseReply', 'falseStart'] as const)
        expect(exercise(unknown, {type})).toBe(unknown)
    const done = exercise(unknown, {type: 'verify'})
    expect(done.runs[0]).toMatchObject({phase: 'finished', elapsed: 60, reconciled: true})
    expect(done.index).toBe(1)
    expect(exercise(done, {type: 'verify'})).toBe(done)
    expect(exercise(unknown, {type: 'restart'})).toEqual(begin(runs))
})
it('vergleicht die Übungsuhr mit der festen Pause und erlaubt direkte Anschlüsse', () => {
    const slot = {
        id: 'break',
        state: 'FREE',
        name: 'Pause',
        startTime: runs[1].time,
        durationMinutes: 5,
    }
    const data = {
        slots: [slot, {...slot, state: 'LINKED'}, {...slot, startTime: '?'}],
    } as EventScheduleDto
    const program = practiceProgram(data)
    expect(program).toHaveLength(1)
    slot.startTime = runs[2].time
    const adjacent = exercise(start(), {type: 'tick', seconds: 300})
    expect(practiceOverlaps(adjacent.runs[0], program)).toEqual([])
    const late = exercise(adjacent, {type: 'tick', seconds: 30})
    expect(practiceOverlaps(late.runs[0], program)).toEqual(program)
    expect(practiceOverlaps(exercise(late, {type: 'falseStart'}).runs[0], program)).toEqual([])
    expect(
        practiceOverlaps(exercise(begin(runs), {type: 'delay', minutes: 5}).runs[0], program),
    ).toEqual(program)
    expect(
        practiceOverlaps(exercise(begin(runs), {type: 'delay', minutes: 10}).runs[0], program),
    ).toEqual([])
})

it('wartet bei jeder Übergabe und trennt Zielzeit und Abgleich nach Funkloch', () => {
    let s = teamExercise(beginTeam(runs), {type: 'team'})
    const accept = (role: string) => {
        expect(s.handover).toBe(true)
        expect(practiceRole(s.session)).toBe(role)
        expect(teamExercise(s, {type: 'select', index: 2})).toBe(s)
        s = teamExercise(s, {type: 'accept'})
    }
    accept('control')
    s = teamExercise(s, {type: 'call'})
    expect(teamExercise(s, {type: 'start'})).toBe(s)
    accept('start')
    s = teamExercise(s, {type: 'start'})
    accept('finish')
    s = teamExercise(s, {type: 'falseStart'})
    accept('start')
    s = teamExercise(s, {type: 'start'})
    accept('finish')
    s = teamExercise(s, {type: 'network'})
    s = teamExercise(s, {type: 'finish'})
    expect(s.handover).toBe(false)
    s = teamExercise(s, {type: 'loseReply'})
    accept('control')
    s = teamExercise(s, {type: 'verify'})
    expect(s.session.runs[0].reconciled).toBe(true)
    expect(s.session.index).toBe(1)
    accept('control')
})
it('behält beim Wechsel zur Einzelübung den Stand und beginnt beim Neustart mit Übergabe', () => {
    const s = teamExercise(beginTeam(runs), {type: 'call'})
    expect(s.handover).toBe(false)
    const team = teamExercise(s, {type: 'team'})
    expect(team.handover).toBe(true)
    expect(teamExercise(team, {type: 'team'})).toEqual(s)
    expect(teamExercise(team, {type: 'restart'})).toEqual(
        teamExercise(beginTeam(runs), {type: 'team'}),
    )
})

it('prüft vor dem Aufruf auch spätere Läufe desselben Tages samt geplanter Dauer', () => {
    const state = begin(runs.map(r => ({...r, durationMinutes: 5})))
    const start = Date.parse(runs[0].time) + 17 * 60000
    const program = [{id: 'p', label: 'Pause', start, end: start + 60000}]
    expect(practiceForecast(state, program)).toEqual([])
    const shifted = exercise(state, {type: 'delay', minutes: 10})
    expect(practiceForecast(shifted, program).map(hit => hit.run.id)).toEqual(['1'])
    expect(practiceForecast(exercise(shifted, {type: 'call'}), program)).toEqual([])
    expect(practiceForecast(exercise(shifted, {type: 'restart'}), program)).toEqual([])
    expect(
        practiceForecast(state, [
            {...program[0], start: Date.parse(runs[2].time), end: Date.parse(runs[2].time)},
        ]),
    ).toEqual([])
})

it('schützt Verschiebungen, laufende und abgeschlossene Übungen, aber keine reine Auswahl', () => {
    const selected = exercise(begin(runs), {type: 'select', index: 1})
    expect(hasPracticeProgress(selected)).toBe(false)
    expect(hasPracticeProgress(exercise(selected, {type: 'delay', minutes: 5}))).toBe(true)
    const pending = exercise(exercise(start(), {type: 'network'}), {type: 'finish'})
    expect(hasPracticeProgress(pending)).toBe(true)
    expect(hasPracticeProgress(exercise(start(), {type: 'finish'}))).toBe(true)
    expect(hasPracticeProgress(exercise(pending, {type: 'restart'}))).toBe(false)
})

it('meldet nur neu entstandene Überschneidungen mit festen Läufen, ohne den Start zu sperren', () => {
    const called = exercise(exercise(begin(runs), {type: 'select', index: 1}), {type: 'call'})
    const first = exercise(called, {type: 'select', index: 0})
    const delayed = exercise(first, {type: 'delay', minutes: 5})
    expect(practiceHeatConflicts(delayed)).toMatchObject([{run: {id: '0'}, item: {id: '1'}}])
    expect(exercise(delayed, {type: 'call'}).runs[0].phase).toBe('called')
    expect(practiceHeatConflicts(exercise(first, {type: 'delay', minutes: 6}))).toEqual([])
    const running = exercise(exercise(called, {type: 'start'}), {type: 'tick', seconds: 300})
    const shift = (minutes: number) =>
        exercise(exercise(running, {type: 'select', index: 0}), {type: 'delay', minutes})
    expect(practiceHeatConflicts(shift(9))).toHaveLength(1)
    expect(practiceHeatConflicts(shift(10))).toEqual([])
    expect(
        practiceHeatConflicts({
            ...delayed,
            runs: delayed.runs.map(r => ({...r, durationMinutes: 6})),
        }),
    ).toEqual([])
})

it('warnt beim Verschieben über Mitternacht vor dem ersten Lauf des Folgetags', () => {
    const state = begin([
        {...runs[0], time: '2027-04-04T23:55', durationMinutes: 5},
        {...runs[1], time: '2027-04-05T00:05'},
    ])
    const shift = (minutes: number) =>
        practiceHeatConflicts(exercise(state, {type: 'delay', minutes}))
    expect(shift(5)).toEqual([])
    expect(shift(10)).toMatchObject([{run: {id: '0'}, item: {id: '1'}}])
})
it('berücksichtigt eine frühere Verschiebung vor der Auswahl, ohne gemeinsam verschobene Läufe zu melden', () => {
    const delayed = exercise(begin(runs), {type: 'delay', minutes: 15})
    expect(practiceHeatConflicts(delayed)).toEqual([])
    const selected = exercise(delayed, {type: 'select', index: 1})
    expect(practiceHeatConflicts(exercise(selected, {type: 'delay', minutes: 10}))).toMatchObject([
        {run: {id: '1'}, item: {id: '0'}},
    ])
})

it('erkennt den Konflikt auch beim Zurücksetzen nur des zweiten Starts', () => {
    const delayed = exercise(begin(runs), {type: 'delay', minutes: 5})
    const selected = exercise(delayed, {type: 'select', index: 1})
    expect(practiceHeatConflicts(exercise(selected, {type: 'delay', minutes: 0}))).toMatchObject([
        {run: {id: '1'}, item: {id: '0'}},
    ])
})

it('überspringt beim Vorschlag feste Läufe und Pausen, ohne den Übungsstand zu verändern', () => {
    const called = exercise(exercise(begin(runs), {type: 'select', index: 1}), {type: 'call'})
    const state = exercise(called, {type: 'select', index: 0})
    const time = Date.parse(runs[0].time)
    const pause = {id: 'p', label: 'Pause', start: time, end: time + 5 * 60000}
    expect(laterPracticeDelay(state, [pause])).toBe(10)
    expect(laterPracticeDelay(state, [{...pause, end: time + 61 * 60000}])).toBeUndefined()
    expect(state.runs[0].delay).toBe(0)
    expect(state.runs[1].phase).toBe('called')
    expect(laterPracticeDelay(called, [pause])).toBeUndefined()
})

it('zeigt den Tageswechsel auch ohne Konflikt und nimmt ihn bei Rückstellung zurück', () => {
    const state = begin([
        {...runs[0], time: '2027-12-31T23:40'},
        {...runs[1], time: '2027-12-31T23:55'},
        {...runs[2], time: '2028-01-01T10:00'},
    ])
    const delayed = exercise(state, {type: 'delay', minutes: 5})
    expect(practiceHeatConflicts(delayed)).toEqual([])
    expect(practiceDayChanges(delayed).map(r => r.id)).toEqual(['1'])
    expect(practiceDayChanges(exercise(delayed, {type: 'delay', minutes: 0}))).toEqual([])
    expect(practiceDayChanges(exercise(delayed, {type: 'select', index: 2}))).toEqual([])
})
it('zählt vor der Auswahl liegende und aufgerufene Läufe nicht erneut', () => {
    const state = begin(runs.map((r, i) => ({...r, time: '2027-08-08T23:5' + i})))
    const delayed = exercise(state, {type: 'delay', minutes: 15})
    const called = exercise(exercise(delayed, {type: 'select', index: 2}), {type: 'call'})
    const selected = exercise(called, {type: 'select', index: 1})
    expect(practiceDayChanges(selected).map(r => r.id)).toEqual(['1'])
})
