import type {OrganizerDto, OrganizerRequest} from '@api/types.gen.ts'

/** Formularwerte der Stammdaten; leere Felder stehen für „wie die Installation“. */
export type OrganizerForm = {
    name: string
    shortName: string
    mailSenderName: string
    mailReplyTo: string
}

/** Gleiche Regel wie der Server (Check der Tabelle `organizer`). */
const SHORT_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

export const isShortNameValid = (shortName: string): boolean =>
    shortName.length <= 60 && SHORT_NAME.test(shortName)

/** Adresse der Einstiegsseite eines Ausrichters (ADR-0126). */
export const organizerEntryPath = (shortName: string): string => `/o/${shortName}`

export const organizerFormOf = (organizer: OrganizerDto): OrganizerForm => ({
    name: organizer.name,
    shortName: organizer.shortName,
    mailSenderName: organizer.mailSenderName ?? '',
    mailReplyTo: organizer.mailReplyTo ?? '',
})

/** Leere Absenderfelder gehen als `null` – dann gilt wieder der Absender der Installation. */
export const organizerRequestOf = (form: OrganizerForm): OrganizerRequest => ({
    name: form.name.trim(),
    shortName: form.shortName.trim(),
    mailSenderName: form.mailSenderName.trim() || undefined,
    mailReplyTo: form.mailReplyTo.trim() || undefined,
})

export type OrganizerField = keyof OrganizerForm

/** Was an einer Eingabe nicht stimmt, bevor sie geschrieben wird (`null`: nichts). */
export const organizerFieldProblem = (
    field: OrganizerField,
    value: string,
): 'nameRequired' | 'shortNameInvalid' | null =>
    field === 'name' && value.trim() === ''
        ? 'nameRequired'
        : field === 'shortName' && !isShortNameValid(value.trim())
          ? 'shortNameInvalid'
          : null

/**
 * Ein Feld allein speichern: Der Server nimmt die Stammdaten als Ganzes, deshalb geht der
 * gespeicherte Stand mit genau diesem Feld geändert hinaus.
 */
export const organizerFieldRequest = (
    organizer: OrganizerDto,
    field: OrganizerField,
    value: string,
): OrganizerRequest => organizerRequestOf({...organizerFormOf(organizer), [field]: value})
