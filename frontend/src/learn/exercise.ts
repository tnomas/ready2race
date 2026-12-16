import type {rehearsalPlan} from './operations'

type Run = ReturnType<typeof rehearsalPlan>[number]
type Phase = 'waiting' | 'called' | 'running' | 'pending' | 'finished'
type Attempt = Run & {phase: Phase; delay: number; elapsed: number; restarts: number}
type Exercise = {runs: Attempt[]; index: number; offline: boolean}
type Action =
    | {type: 'select'; index: number}
    | {type: 'delay'; minutes: number}
    | {type: 'tick'; seconds: 30 | 60 | 300}
    | {type: 'call' | 'start' | 'finish' | 'falseStart' | 'withdraw' | 'network' | 'restart'}

export function begin(runs: Run[]): Exercise {
    return {
        runs: runs.map(({id, time, label}) => ({
            id,
            time,
            label,
            phase: 'waiting',
            delay: 0,
            elapsed: 0,
            restarts: 0,
        })),
        index: 0,
        offline: false,
    }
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
    const update = (patch: Partial<Attempt>) =>
        runs.map((r, i) => (i === index ? {...r, ...patch} : r))
    const finish = () => {
        const completed = update({phase: 'finished'})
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
                        i >= index &&
                        r.phase === 'waiting' &&
                        r.time.slice(0, 10) === current.time.slice(0, 10)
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
        case 'network':
            if (current.phase === 'pending') return finish()
            if (current.phase === 'running') return {...state, offline: !offline}
            break
    }
    return state
}
