/**
 * Query für Katalog-Abrufe (Gebühren, Vorlagen, Bankverbindungen, Arbeitsarten …): aus einer
 * Veranstaltung heraus mit `?event=<id>`, damit der Server im Kontext dieser Veranstaltung prüft
 * (ADR-0117). Ohne den Parameter gilt der Kontext des Ausrichters – ein Konto mit Rolle nur an der
 * Veranstaltung bekäme 403. Ohne Veranstaltung (Kataloge des Ausrichters) bleibt die Query leer.
 */
export const catalogQuery = (eventId: string | null | undefined): {event?: string} =>
    eventId ? {event: eventId} : {}
