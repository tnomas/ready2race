import type {PlatformAssignmentDto} from '@api/types.gen.ts'

/** Reine Regeln von „Plattform › Konten › plattformweite Zuweisungen“ (ADR-0127). */

/** Darf der Betrachter diese Zuweisung herabstufen? Die eigene nie (Vergaberegel 2). */
export const demotable = (
    row: Pick<PlatformAssignmentDto, 'userId'>,
    viewerId: string,
    canWrite: boolean,
) => canWrite && row.userId !== viewerId

/** Was das Herabstufen bewirkt: Betreiber-Rolle → Leitung des Ausrichters, sonst dieselbe Rolle. */
export const demoteEffectKey = (
    row: Pick<PlatformAssignmentDto, 'operatorRole'>,
): 'platform.assignments.demote.effectOperator' | 'platform.assignments.demote.effectSame' =>
    row.operatorRole
        ? 'platform.assignments.demote.effectOperator'
        : 'platform.assignments.demote.effectSame'

export type DemoteErrorKey =
    | 'platform.assignments.error.lastOperator'
    | 'platform.assignments.error.self'
    | 'platform.assignments.error.subset'
    | 'platform.assignments.error.wouldWiden'
    | 'platform.assignments.error.unexpected'

export const demoteErrorKey = (errorCode?: string): DemoteErrorKey => {
    switch (errorCode) {
        case 'LAST_OPERATOR':
            return 'platform.assignments.error.lastOperator'
        case 'SELF_ASSIGNMENT':
            return 'platform.assignments.error.self'
        case 'CANNOT_ASSIGN_ROLES':
        case 'PRIVILEGES_BEYOND_OWN':
            return 'platform.assignments.error.subset'
        case 'DEMOTE_WOULD_WIDEN':
            return 'platform.assignments.error.wouldWiden'
        default:
            return 'platform.assignments.error.unexpected'
    }
}
