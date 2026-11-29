import {format, parseISO} from 'date-fns'

/**
 * Zahlungsziele der Veranstaltung (`paymentDueBy`, `latePaymentDueBy`) sind reine Daten
 * („2026-12-13“). `new Date(…)` liest so eine Zeichenkette als UTC-Mitternacht; in Berlin stand dann
 * „13.12.2026, 01:00“ da, westlich von UTC sogar der Vortag (Befund D-1). `parseISO` liest sie als
 * Tag in der Ortszeit, und ausgegeben wird nur das Datum.
 */
export const formatDueDate = (value: string, datePattern: string): string =>
    format(parseISO(value), datePattern)
