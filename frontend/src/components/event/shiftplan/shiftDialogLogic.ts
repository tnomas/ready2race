/**
 * Der Schichtplan öffnet „Schicht anlegen“ mit einer Vorbelegung (Zeit, Art) ohne Kennung. Für den
 * Dialog ist das eine neue Schicht – Titel „anlegen“, Meldung „angelegt“, Anlegen über POST; nur eine
 * Schicht mit Kennung wird bearbeitet (Befund D-8).
 */
export const existingShift = <T extends {id: string}>(entity: T | undefined): T | undefined =>
    entity?.id ? entity : undefined
