import {DuplicateEventRequest} from '@api/types.gen.ts'

/** Was der Dialog „Veranstaltung duplizieren“ abfragt (ADR-0135). */
export type DuplicateEventForm = {
    name: string
    /** `YYYY-MM-DD` oder leer: Termine bleiben stehen. */
    firstDay: string
    test: boolean
    withRegistrations: boolean
}

/**
 * Der Request zum Duplizieren. Meldungen reisen nur in eine Testveranstaltung: Ein stehengebliebener
 * Haken zählt nicht, sobald „Als Testveranstaltung“ aus ist (der Server lehnt das sonst mit 400 ab).
 */
export const duplicateEventRequest = (form: DuplicateEventForm): DuplicateEventRequest => ({
    name: form.name.trim(),
    firstDay: form.firstDay === '' ? undefined : form.firstDay,
    test: form.test,
    withRegistrations: form.test && form.withRegistrations,
})

export const canDuplicate = (form: DuplicateEventForm): boolean => form.name.trim() !== ''

/**
 * Der vorgeschlagene Name folgt dem Schalter, solange ihn niemand selbst geändert hat: Wer den
 * Vorschlag überschrieben hat, behält seinen Text.
 */
export const nameAfterToggle = (
    current: string,
    suggestions: {copy: string; test: string},
    test: boolean,
): string =>
    current === suggestions.copy || current === suggestions.test
        ? test
            ? suggestions.test
            : suggestions.copy
        : current
