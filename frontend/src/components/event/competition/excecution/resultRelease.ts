import {CompetitionMatchDto} from '@api/types.gen.ts'
import {MatchChip} from '@components/event/match/matchStatusChip.ts'

/**
 * Ergebnis-Freigabe (ADR-0122) auf den Arbeitsplätzen. Ob ein Ergebnis öffentlich ist, entscheidet
 * der Server an einer Stelle (`ResultRelease`); hier steht nur, was die Lauf-Karte zeigt und
 * anbietet. Ohne den Schalter der Veranstaltung (`resultsRequireRelease`, fehlt bei einem älteren
 * Server) gibt es weder Vermerk noch Aktion – alles wie bisher.
 */
export type ResultReleaseState = 'NONE' | 'PENDING' | 'RELEASED'

export const resultReleaseState = (
    match: Pick<CompetitionMatchDto, 'finishedAt' | 'resultReleasedAt'>,
    releaseRequired: boolean | undefined,
): ResultReleaseState => {
    if (!releaseRequired || match.finishedAt == null) return 'NONE'
    return match.resultReleasedAt != null ? 'RELEASED' : 'PENDING'
}

/** Vermerk an der Lauf-Karte: „nicht freigegeben“ bzw. „freigegeben“. */
export const resultReleaseChip = (state: ResultReleaseState): MatchChip | null => {
    switch (state) {
        case 'PENDING':
            return {labelKey: 'event.competition.execution.release.pending', color: 'warning'}
        case 'RELEASED':
            return {labelKey: 'event.competition.execution.release.released', color: 'success'}
        case 'NONE':
            return null
    }
}

/** Die Menüaktion, die die Karte anbietet – nur mit UPDATE RESULT. */
export const resultReleaseAction = (
    state: ResultReleaseState,
    canRelease: boolean,
): 'releaseResult' | 'revokeRelease' | null => {
    if (!canRelease) return null
    switch (state) {
        case 'PENDING':
            return 'releaseResult'
        case 'RELEASED':
            return 'revokeRelease'
        case 'NONE':
            return null
    }
}
