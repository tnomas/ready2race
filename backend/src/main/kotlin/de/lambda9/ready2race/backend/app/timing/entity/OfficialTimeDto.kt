package de.lambda9.ready2race.backend.app.timing.entity

import java.time.LocalDateTime
import java.util.UUID

/**
 * One row of the Leitstand's result table.
 *
 * [startMillis] / [finishMillis] are resolved from the team's currently assigned, non-retracted
 * marks (not stored) so the board can show what a recompute would use, next to what the stored
 * official time actually says.
 *
 * [effectiveMillis] is the value a push writes: `(overrideMillis ?: computedMillis) + penaltyMillis`,
 * or null when there is no base time or when [resultStatus] is not
 * [OfficialTimeResultStatus.NONE].
 */
data class OfficialTimeDto(
    val competitionMatchTeam: UUID,
    val event: UUID,
    val startMillis: Long?,
    val finishMillis: Long?,
    val computedMillis: Long?,
    val overrideMillis: Long?,
    val penaltyMillis: Long,
    /** Freitext-Grund zur Strafe; wird mit der Rückschreibung als `penalty_note` ans Team übertragen. */
    val penaltyNote: String?,
    val resultStatus: OfficialTimeResultStatus,
    val effectiveMillis: Long?,
    val dirty: Boolean,
    val pushedAt: LocalDateTime?,
    /**
     * Der Platz, wie er aktuell am Lauf steht (`competition_match_team.place`) - von der Übernahme
     * aus den Zeiten abgeleitet (Gleichstände teilen sich den Platz: 1, 1, 3) oder von Hand
     * gesetzt. Vorläufig, solange der Lauf läuft: er wandert mit jedem weiteren Zieleinlauf.
     */
    val place: Int?,
    /**
     * Das Ergebnis, wie es am Lauf steht (`competition_match_team`): Zeit, Strafe, Ausfall. Weicht
     * es von [effectiveMillis] ab, hat es jemand außerhalb der Zeitnahme gesetzt - meist das
     * Regattabüro (Korrektur in der Klärung, Strafzeit). Null ohne Lauf-Team. Befund R-32: die Liste
     * im Leitstand zeigte bis zum 21.11.2026 nur den Zeitnahme-Stand.
     */
    val teamResult: OfficialTimeTeamResultDto? = null,
)

/** Das Ergebnis am Lauf, gelesen wie die Übernahme es liest (`TimingOfficialTimeService.resolveTeamState`). */
data class OfficialTimeTeamResultDto(
    /** Zeit am Lauf in Millisekunden; enthält eine Strafe bereits (sie wird ausgewiesen, nie verrechnet). */
    val timeMillis: Long?,
    val penaltySeconds: Int?,
    val penaltyNote: String?,
    val failed: Boolean,
    val failedReason: String?,
)
