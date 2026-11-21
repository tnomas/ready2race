import {format, parseISO} from 'date-fns'

/**
 * Ein Veranstaltungstag als Text: Datum im Format der Sprache ([dateFormat], `t('format.date')`),
 * mit Namen dahinter. Bis zum 21.11.2026 stand das Datum roh als „2026-11-21“ da (Befund R-4).
 */
export function eventDayName(date: string, name: string | undefined, dateFormat: string) {
    const shown = format(parseISO(date), dateFormat)
    return name ? `${shown} | ${name}` : shown
}
