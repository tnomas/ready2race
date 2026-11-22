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
