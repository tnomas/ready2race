import {EffectiveSeverity, LiveDashboardTeamDto} from '@api/types.gen.ts'

/** Was das Prüf-Zeichen einer Bootszeile meint – und damit, welches Zeichen sie trägt. */
export type RowCheckSignal = {
    kind: 'requirement' | 'other'
    severity: EffectiveSeverity
}

const open = (severity: EffectiveSeverity | undefined) =>
    severity === 'WARNING' || severity === 'CRITICAL'

/**
 * Eine offene Teilnahmebedingung bekommt ein eigenes Zeichen; alles andere (Rechnung, Arena) das
 * bisherige. Bis zum 21.11.2026 stand vor dem Aufrufen ein rotes ✗ für „Bedingung offen“ und nach
 * dem Aufrufen an derselben Stelle dasselbe ✗ für „nicht in der Arena“ (Befund R-31). Die Farbe
 * bleibt die verdichtete Schwere aus dem Backend; ältere Server liefern `requirementSeverity`
 * nicht – dann bleibt es beim gemeinsamen Zeichen.
 */
export function rowCheckSignal(
    team: Pick<LiveDashboardTeamDto, 'severity' | 'requirementSeverity'>,
): RowCheckSignal {
    return {
        kind: open(team.requirementSeverity) ? 'requirement' : 'other',
        severity: team.severity,
    }
}
