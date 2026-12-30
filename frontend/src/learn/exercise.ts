import {addMinutes, isSameDay, parseISO} from 'date-fns'
import type {EventScheduleDto} from '@api/types.gen'
import {runLabel, type rehearsalPlan} from './operations'
import {intersects} from './programWindows'

type Run = Omit<ReturnType<typeof rehearsalPlan>[number], 'durationMinutes'> & {
    durationMinutes?: number | null
}
type Phase = 'waiting' | 'called' | 'running' | 'pending' | 'unconfirmed' | 'finished'
type Attempt = Run & {
    phase: Phase
    delay: number
    elapsed: number
    restarts: number
    reconciled: boolean
}
type Exercise = {runs: Attempt[]; index: number; offline: boolean}
type Action =
    | {type: 'select'; index: number}
    | {type: 'delay'; minutes: number}
    | {type: 'tick'; seconds: 30 | 60 | 300}
    | {
          type:
              | 'loseReply'
              | 'verify'
              | 'call'
              | 'start'
              | 'finish'
              | 'falseStart'
              | 'withdraw'
              | 'network'
              | 'restart'
      }

export function begin(runs: Run[]): Exercise {
    return {
        runs: runs.map(({id, time, label, durationMinutes}) => ({
            durationMinutes,
            id,
            time,
            label,
            phase: 'waiting',
            delay: 0,
            elapsed: 0,
            restarts: 0,
            reconciled: false,
        })),
        index: 0,
        offline: false,
    }
}

function affectedByDelay(run: Attempt, current: Attempt) {
    return run.phase === 'waiting' && run.time.slice(0, 10) === current.time.slice(0, 10)
}

/** Auch ohne Überschneidung kann ein späterer Start auf den Folgetag fallen. */
export function practiceDayChanges(state: Exercise) {
    const current = state.runs[state.index]
    if (current?.phase !== 'waiting') return []
    return state.runs.slice(state.index).filter(run => {
        if (!affectedByDelay(run, current) || !run.delay) return false
        const planned = parseISO(run.time)
        return (
            Number.isFinite(planned.getTime()) &&
            !isSameDay(planned, addMinutes(planned, run.delay))
        )
    })
}

export function nextOpen(runs: Attempt[], index: number) {
    const after = runs.findIndex((r, i) => i > index && r.phase !== 'finished')
    return after >= 0 ? after : runs.findIndex((r, i) => i < index && r.phase !== 'finished')
}

/** Nur ein Gedankenspiel im Dialog. Keine Geräte, kein Netz und kein echter Zeitenspeicher. */
export function exercise(state: Exercise, action: Action): Exercise {
    const {runs, index, offline} = state
    const current = runs[index]
    if (action.type === 'restart') return begin(runs)
    if (!current) return state
    // Nach einer verlorenen Antwort ist der Zieleinlauf bereits erfasst.
    // Bis zur Prüfung weder erneut buchen noch den Lauf wechseln.
    if (current.phase === 'unconfirmed' && action.type !== 'verify') return state
    const update = (patch: Partial<Attempt>) =>
        runs.map((r, i) => (i === index ? {...r, ...patch} : r))
    const finish = () => {
        const completed = update({phase: 'finished', reconciled: current.phase === 'unconfirmed'})
        return {runs: completed, index: nextOpen(completed, index), offline: false}
    }
    switch (action.type) {
        case 'select':
            if (!offline && runs[action.index] && runs[action.index].phase !== 'finished')
                return {...state, index: action.index}
            break
        case 'delay':
            if (
                current.phase === 'waiting' &&
                Number.isInteger(action.minutes) &&
                action.minutes >= 0 &&
                action.minutes <= 60
            )
                return {
                    ...state,
                    runs: runs.map((r, i) =>
                        i >= index && affectedByDelay(r, current)
                            ? {...r, delay: action.minutes}
                            : r,
                    ),
                }
            break
        case 'call':
            if (current.phase === 'waiting') return {...state, runs: update({phase: 'called'})}
            break
        case 'withdraw':
            if (current.phase === 'called') return {...state, runs: update({phase: 'waiting'})}
            break
        case 'start':
            if (current.phase === 'called') return {...state, runs: update({phase: 'running'})}
            break
        case 'falseStart':
            if (current.phase === 'running')
                return {
                    ...state,
                    offline: false,
                    runs: update({phase: 'called', elapsed: 0, restarts: current.restarts + 1}),
                }
            break
        case 'tick':
            if (current.phase === 'running')
                return {...state, runs: update({elapsed: current.elapsed + action.seconds})}
            break
        case 'finish':
            if (current.phase === 'running')
                return offline ? {...state, runs: update({phase: 'pending'})} : finish()
            break
        case 'loseReply':
            if (current.phase === 'pending')
                return {...state, offline: false, runs: update({phase: 'unconfirmed'})}
            break
        case 'verify':
            if (current.phase === 'unconfirmed') return finish()
            break
        case 'network':
            if (current.phase === 'pending') return finish()
            if (current.phase === 'running') return {...state, offline: !offline}
            break
    }
    return state
}

/** In der Übung bleiben Programmpunkte an ihrer ursprünglichen Zeit. */
export function practiceProgram(schedule: EventScheduleDto) {
    return schedule.slots.flatMap(slot => {
        if (slot.state !== 'FREE') return []
        const start = Date.parse(slot.startTime)
        if (!Number.isFinite(start)) return []
        return [
            {
                id: slot.id,
                label: runLabel(slot),
                start,
                end: start + Math.max(0, slot.durationMinutes ?? 0) * 60000,
            },
        ]
    })
}

export function practiceOverlaps(run: Attempt, program: ReturnType<typeof practiceProgram>) {
    const start = Date.parse(run.time) + run.delay * 60000
    const end = start + run.elapsed * 1000
    return program.filter(item => intersects({start, end}, item)).sort((a, b) => a.start - b.start)
}

/** Nur die noch wartenden Läufe ab der Auswahl, für die die Verzögerung gilt. */
export function practiceForecast(state: Exercise, program: ReturnType<typeof practiceProgram>) {
    const current = state.runs[state.index]
    if (current?.phase !== 'waiting' || !program.length) return []
    return state.runs.slice(state.index).flatMap(run => {
        if (!affectedByDelay(run, current)) return []
        const start = Date.parse(run.time) + run.delay * 60000
        const end = start + Math.max(0, run.durationMinutes ?? 0) * 60000
        return program
            .filter(item => intersects({start, end}, item))
            .map(item => ({run, item, start, end}))
    })
}

/** Eine Übung auf einem Gerät. Eine Übergabe verändert niemals den Lauf selbst. */
export function practiceRole(state: Exercise) {
    switch (state.runs[state.index]?.phase) {
        case 'waiting':
        case 'unconfirmed':
            return 'control'
        case 'called':
            return 'start'
        case 'running':
        case 'pending':
            return 'finish'
        default:
            return null
    }
}

export const beginTeam = (runs: Run[]) => ({session: begin(runs), team: false, handover: false})

export function teamExercise(
    state: ReturnType<typeof beginTeam>,
    action: Action | {type: 'team'} | {type: 'accept'},
) {
    if (action.type === 'team')
        return {
            ...state,
            team: !state.team,
            handover: !state.team && practiceRole(state.session) !== null,
        }
    if (action.type === 'accept') return {...state, handover: false}
    if (state.handover && action.type !== 'restart') return state
    const session = exercise(state.session, action)
    const role = practiceRole(session)
    return {
        ...state,
        session,
        handover:
            state.team &&
            role !== null &&
            (action.type === 'restart' ||
                role !== practiceRole(state.session) ||
                session.index !== state.session.index),
    }
}

export function hasPracticeProgress(state: Exercise) {
    return (
        state.offline ||
        state.runs.some(run => run.phase !== 'waiting' || run.delay !== 0 || run.restarts > 0)
    )
}

/** Auch vor der Auswahl und am Folgetag bleiben wartende Läufe an ihrer Zeit. */
export function practiceHeatConflicts(state: Exercise) {
    const current = state.runs[state.index]
    if (current?.phase !== 'waiting') return []
    const candidates = state.runs.slice(state.index).filter(run => affectedByDelay(run, current))
    if (!state.runs.some(run => run.delay)) return []
    const fixed = state.runs.flatMap((run, index) => {
        const unchanged =
            run.phase === 'waiting' && (index < state.index || !affectedByDelay(run, current))
        if (!unchanged && run.phase !== 'called' && run.phase !== 'running') return []
        const planned = Date.parse(run.time)
        const start = planned + run.delay * 60000
        const duration = Math.max(run.elapsed * 1000, (run.durationMinutes ?? 0) * 60000)
        return [
            {
                id: run.id,
                label: run.label,
                start,
                end: start + duration,
                original: {start: planned, end: planned + duration},
                delay: run.delay,
            },
        ]
    })
    if (!fixed.length) return []
    return candidates.flatMap(run => {
        const original = Date.parse(run.time)
        const start = original + run.delay * 60000
        const duration = Math.max(0, run.durationMinutes ?? 0) * 60000
        const end = start + duration
        return fixed
            .filter(
                item =>
                    run.delay !== item.delay &&
                    intersects({start, end}, item) &&
                    !intersects({start: original, end: original + duration}, item.original),
            )
            .map(item => ({run, item, start, end}))
    })
}

export const practiceDelays = [0, 5, 10, 15, 20, 30, 45, 60] as const

/** Nur spätere Optionen prüfen. Die Übung ändert sich erst mit der ausdrücklichen Auswahl. */
export function laterPracticeDelay(state: Exercise, program: ReturnType<typeof practiceProgram>) {
    const current = state.runs[state.index]
    if (current?.phase !== 'waiting') return undefined
    return practiceDelays.find(minutes => {
        if (minutes <= current.delay) return false
        const candidate = exercise(state, {type: 'delay', minutes})
        return (
            !practiceForecast(candidate, program).length && !practiceHeatConflicts(candidate).length
        )
    })
}
