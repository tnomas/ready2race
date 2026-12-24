/**
 * Übernahme eines vom Ausrichter angelegten Anbieters (ADR-0142): die Entscheidungen der Oberfläche.
 */

export type ClaimOutcome =
    | 'claimed'
    | 'notFound'
    | 'accountHasProvider'
    | 'nameTaken'
    | 'unexpected'

/** Antwort auf „Anbieter übernehmen“ hinter dem Link. */
export const claimOutcome = (
    status: number | undefined,
    errorCode: string | undefined,
): ClaimOutcome => {
    if (status === undefined) return 'claimed'
    if (status === 404) return 'notFound'
    if (status === 409 && errorCode === 'MATERIAL_ACCOUNT_HAS_PROVIDER') return 'accountHasProvider'
    if (status === 409 && errorCode === 'MATERIAL_PROVIDER_NAME_TAKEN') return 'nameTaken'
    return 'unexpected'
}

/** Rückruf-Adresse des Links; der Server hängt den Token an (`/materialProviderClaim/$claimToken`). */
export const providerClaimCallbackUrl = (origin: string, basepath: string | undefined): string =>
    origin + (basepath ? `/${basepath}` : '') + '/materialProviderClaim/'

type MergeFacts = {sharedEvents: readonly string[]; clashingItems: readonly string[]}

/** Lässt sich zusammenführen? Beides kann nur ein Mensch entscheiden, der Server bricht mit 409 ab. */
export const canMerge = (preview: MergeFacts): boolean =>
    preview.sharedEvents.length === 0 && preview.clashingItems.length === 0
