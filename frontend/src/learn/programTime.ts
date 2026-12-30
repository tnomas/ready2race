import {format, isSameDay} from 'date-fns'

/** Gleiche Zeitangaben für Übungen und echte Konflikte. Ohne Dauer nur den Start zeigen. */
export function programTime(date: string, minutes: string, seconds: string) {
    return ({start, end}: {start: number; end: number}) => {
        const time = new Date(start).getSeconds() || new Date(end).getSeconds() ? seconds : minutes
        const stamp = date + ' ' + time
        const from = format(start, stamp)
        return end > start ? from + ' – ' + format(end, isSameDay(start, end) ? time : stamp) : from
    }
}
