import {CreateEventRequest, MatchResultType} from '@api/types.gen.ts'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'

/** Was der knappe Anlegen-Dialog abfragt (ADR-0116). */
export type EventCreateForm = {
    name: string
    description: string
    location: string
    challengeEvent: boolean
    challengeResultType: MatchResultType
}

/**
 * Der Request zum Anlegen einer Veranstaltung. Der Server verlangt neben den Feldern des Dialogs
 * auch `showBreaksOnPublicBoards`, `publicResultsVisibility` und `allowCrossClubRegistration`
 * (Kotlin-Pflichtfelder ohne Vorgabe, im generierten Typ optional) — ohne sie antwortet er 400.
 * Gesetzt werden die zurückhaltenden Werte; geändert wird danach am Ort der Einstellung.
 */
export const createEventRequest = (form: EventCreateForm): CreateEventRequest => ({
    name: form.name,
    description: takeIfNotEmpty(form.description),
    location: takeIfNotEmpty(form.location),
    // Unveröffentlicht anlegen; veröffentlicht wird in „Veranstaltung einrichten".
    published: false,
    challengeEvent: form.challengeEvent,
    challengeResultType: form.challengeEvent ? form.challengeResultType : undefined,
    allowSelfSubmission: false,
    submissionNeedsVerification: false,
    allowParticipantSelfRegistration: false,
    showBreaksOnPublicBoards: false,
    publicResultsVisibility: 'FINISHED_ONLY',
    allowCrossClubRegistration: false,
})
