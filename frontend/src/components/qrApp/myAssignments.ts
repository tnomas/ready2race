/**
 * „Meine Einsätze“ in der Helfer-App: die eigenen Schichten nach jetzt / als Nächstes / vorbei und die offenen
 * Aufgaben nach Fälligkeit. Zeiten kommen als lokale Zeit ohne Zone vom Server (App-Zeitzone).
 */
export type ShiftPhase = 'now' | 'next' | 'past'

type ShiftTimes = {timeFrom: string; timeTo: string}

const ms = (time: string) => new Date(time).getTime()

export const shiftPhase = (shift: ShiftTimes, now: Date): ShiftPhase => {
    const t = now.getTime()
    if (ms(shift.timeTo) <= t) return 'past'
    if (ms(shift.timeFrom) <= t) return 'now'
    return 'next'
}

export const groupShifts = <S extends ShiftTimes>(
    shifts: S[],
    now: Date,
): Record<ShiftPhase, S[]> => {
    const groups: Record<ShiftPhase, S[]> = {now: [], next: [], past: []}
    shifts.forEach(s => groups[shiftPhase(s, now)].push(s))
    groups.now.sort((a, b) => ms(a.timeTo) - ms(b.timeTo))
    groups.next.sort((a, b) => ms(a.timeFrom) - ms(b.timeFrom))
    groups.past.sort((a, b) => ms(b.timeTo) - ms(a.timeTo))
    return groups
}

type TaskSortable = {name: string; dueDate?: string | null}

export const sortOpenTasks = <T extends TaskSortable>(tasks: T[]): T[] =>
    [...tasks].sort((a, b) => {
        if (a.dueDate && b.dueDate) {
            const diff = ms(a.dueDate) - ms(b.dueDate)
            if (diff !== 0) return diff
        } else if (a.dueDate) return -1
        else if (b.dueDate) return 1
        return a.name.localeCompare(b.name)
    })

/**
 * Der eine Satz über den eigenen Tag: was jetzt dran ist, sonst wann es weitergeht. `sameDay` sagt, ob
 * die Uhrzeit allein reicht („bis 14:30“) oder der Tag dazugehört.
 */
export type ShiftSummary<S> =
    | {kind: 'now'; shift: S}
    | {kind: 'next'; shift: S; sameDay: boolean}
    | {kind: 'none'}

export const summarizeShifts = <S extends ShiftTimes>(
    groups: Record<ShiftPhase, S[]>,
    now: Date,
): ShiftSummary<S> => {
    if (groups.now.length > 0) return {kind: 'now', shift: groups.now[0]}
    if (groups.next.length > 0) {
        const shift = groups.next[0]
        const start = new Date(shift.timeFrom)
        const sameDay =
            start.getFullYear() === now.getFullYear() &&
            start.getMonth() === now.getMonth() &&
            start.getDate() === now.getDate()
        return {kind: 'next', shift, sameDay}
    }
    return {kind: 'none'}
}

/** Trennt, was zur gewählten Veranstaltung gehört, von allem anderen; die Reihenfolge bleibt. */
export const splitByEvent = <T extends {event: string}>(
    items: T[],
    eventId: string | undefined,
): {here: T[]; elsewhere: T[]} => {
    if (eventId === undefined) return {here: items, elsewhere: []}
    return {
        here: items.filter(item => item.event === eventId),
        elsewhere: items.filter(item => item.event !== eventId),
    }
}
