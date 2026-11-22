/**
 * Ergebnis der Einladungs-Seite (ADR-0124): Annahme mit neuem Konto oder Bestätigung mit dem
 * angemeldeten Konto. 409 bei der Annahme heißt „die Adresse hat schon ein Konto“ – dann anmelden und
 * bestätigen statt einer Sackgasse. 404 heißt: Einladung abgelaufen, schon benutzt, für ein anderes
 * Konto oder der Einladende hat sein Recht verloren (dann neu einladen lassen).
 */
export type InvitationOutcome =
    | 'Success'
    | 'Confirmed'
    | 'ExistingAccount'
    | 'NotFound'
    | 'Unexpected'

export const invitationOutcome = (
    step: 'accept' | 'confirm',
    errorStatus: number | undefined,
): InvitationOutcome => {
    if (errorStatus === undefined) return step === 'accept' ? 'Success' : 'Confirmed'
    if (step === 'accept' && errorStatus === 409) return 'ExistingAccount'
    if (errorStatus === 404) return 'NotFound'
    return 'Unexpected'
}
