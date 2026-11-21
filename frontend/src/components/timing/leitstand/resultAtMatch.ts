import {OfficialTimeDto, OfficialTimeTeamResultDto, TimingPrecision} from '@api/types.gen.ts'
import {formatOfficialTime} from './format.ts'

/**
 * Weicht das Ergebnis am Lauf vom Zeitnahme-Stand ab? Dann hat es jemand außerhalb der Zeitnahme
 * gesetzt – meist das Regattabüro (Korrektur in der Klärung, Strafzeit) –, und die Liste im
 * Leitstand zeigt es neben der eigenen Zeile (Befund R-32). Gilt am Lauf ist das, was öffentlich
 * steht.
 *
 * Verglichen wird, was angezeigt wird: die Zeit in der eingestellten Genauigkeit (die Übernahme
 * schneidet genau so ab), die Strafe in Sekunden und der Ausfall. Steht am Lauf noch nichts (nie
 * übernommen), gibt es nichts abzuweichen. Ältere Server liefern `teamResult` nicht – dann `null`.
 */
export function resultAtMatchDeviation(
    official: OfficialTimeDto,
    precision: TimingPrecision,
): OfficialTimeTeamResultDto | null {
    const atMatch = official.teamResult
    if (atMatch === undefined || atMatch === null) return null
    const penaltyAtMatch = atMatch.penaltySeconds ?? 0
    const nothingAtMatch =
        atMatch.timeMillis === undefined && !atMatch.failed && penaltyAtMatch === 0
    if (nothingAtMatch) return null

    const show = (millis: number | undefined) =>
        millis === undefined ? null : formatOfficialTime(millis, precision)
    const officialFailed = official.resultStatus !== 'NONE'
    const timeDiffers =
        !atMatch.failed &&
        !officialFailed &&
        show(atMatch.timeMillis) !== show(official.effectiveMillis)
    const penaltyDiffers = penaltyAtMatch !== Math.round(official.penaltyMillis / 1000)
    const failedDiffers = atMatch.failed !== officialFailed
    return timeDiffers || penaltyDiffers || failedDiffers ? atMatch : null
}
