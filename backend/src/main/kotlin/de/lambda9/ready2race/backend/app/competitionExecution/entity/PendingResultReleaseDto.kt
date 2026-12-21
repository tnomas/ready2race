package de.lambda9.ready2race.backend.app.competitionExecution.entity

import java.time.LocalDateTime
import java.util.UUID

/**
 * Was an einer Veranstaltung auf die Freigabe wartet (ADR-0122, Befund N-22 vom 21.12.2026): die
 * beendeten Läufe, deren Ergebnis öffentlich noch als „Ergebnis folgt“ steht. Ohne den Schalter
 * `resultsRequireRelease` ist [requireRelease] `false` und [pending] leer.
 */
data class PendingResultReleaseDto(
    val requireRelease: Boolean,
    val pending: List<PendingResultReleaseMatchDto>,
)

data class PendingResultReleaseMatchDto(
    val competitionId: UUID,
    val competitionIdentifier: String,
    val competitionName: String,
    val competitionShortName: String?,
    /** Kennung des Laufs (Setup-Lauf). */
    val matchId: UUID,
    val roundName: String,
    val matchName: String?,
    val finishedAt: LocalDateTime,
)

/** Antwort auf „Alle beendeten Läufe freigeben“: wie viele Ergebnisse dadurch öffentlich wurden. */
data class ReleasedResultsDto(
    val released: Int,
)
