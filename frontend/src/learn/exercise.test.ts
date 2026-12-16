import {it, expect} from 'vitest'
import {begin, exercise} from './exercise'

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
