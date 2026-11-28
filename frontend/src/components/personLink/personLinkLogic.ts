import {ParticipantLinkState, Privilege} from '@api/types.gen.ts'
import {updateClubGlobal, updateClubOwn} from '@authorization/privileges.ts'

/**
 * Verbindung Person–Konto (ADR-0129): die Entscheidungen der Oberfläche an einer Stelle.
 */

export type ClubLinkActions = {
    /** Einladung senden bzw. erneut senden; `null`: nichts zu senden. */
    invite: 'invite' | 'resend' | null
    /** Verbindung lösen bzw. offene Einladung zurückziehen; `null`: nichts zu lösen. */
    release: 'release' | 'withdraw' | null
}

/**
 * Was der Verein an der Person anbietet. Ohne E-Mail an der Person kann er nicht einladen (der Server
 * antwortet sonst 422); eine verbundene Person lädt niemand erneut ein.
 */
export const clubLinkActions = (
    state: ParticipantLinkState,
    hasEmail: boolean,
): ClubLinkActions => {
    switch (state) {
        case 'NONE':
        case 'RELEASED':
            return {invite: hasEmail ? 'invite' : null, release: null}
        case 'INVITED':
            return {invite: hasEmail ? 'resend' : null, release: 'withdraw'}
        case 'LINKED':
            return {invite: null, release: 'release'}
    }
}

/**
 * Bietet die Personenliste „Verbindung zum Konto“ an? Nur wer die Person pflegt: Vereinsvertretung des
 * Stammvereins (UPDATE CLUB OWN) oder Betreiber (GLOBAL), wie der Server es verlangt. Ein Ausrichter-Konto,
 * das den Verein nur liest, bekäme sonst einen Dialog, der mit 403 endet.
 */
export const canManageAccountLink = (checkPrivilege: (privilege: Privilege) => boolean): boolean =>
    checkPrivilege(updateClubGlobal) || checkPrivilege(updateClubOwn)

export type ConfirmOutcome = 'linked' | 'notFound' | 'personTaken' | 'accountTaken' | 'unexpected'

/** Antwort auf „Verbinden“ hinter dem Einladungslink. */
export const confirmOutcome = (
    status: number | undefined,
    errorCode: string | undefined,
): ConfirmOutcome => {
    if (status === undefined) return 'linked'
    if (status === 404) return 'notFound'
    if (status === 409 && errorCode === 'PARTICIPANT_ALREADY_LINKED') return 'personTaken'
    if (status === 409 && errorCode === 'ACCOUNT_ALREADY_LINKED_IN_CLUB') return 'accountTaken'
    return 'unexpected'
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `?person=` der Ergebnisseite: „Mein Event“ einer verbundenen Person; alles andere fällt weg. */
export const parsePersonSearch = (value: unknown): string | undefined =>
    typeof value === 'string' && UUID.test(value) ? value : undefined

/** Rückruf-Adresse der Einladung; der Server hängt den Token an (Seite `/personLink/$linkToken`). */
export const personLinkCallbackUrl = (origin: string, basepath: string | undefined): string =>
    origin + (basepath ? `/${basepath}` : '') + '/personLink/'
