package de.lambda9.ready2race.backend.app.competitionExecution.control

import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import org.jooq.Condition
import org.jooq.impl.DSL
import java.time.LocalDateTime
import java.util.UUID

/**
 * Die eine Stelle für „Ergebnis öffentlich freigegeben“ (ADR-0122, Entscheidung vom 21.11.2026:
 * Freigabe optional). Ohne den Schalter `event.results_require_release` gilt jedes Ergebnis als
 * freigegeben – alles bleibt wie bisher. Mit Schalter erst, wenn jemand mit UPDATE RESULT es
 * freigegeben hat (`competition_match.result_released_at`).
 *
 * Wer sie liest: [CompetitionMatchRepo.getMatchResults] (öffentliche Ergebnisseite, letzte
 * Ergebnisse, Boards, Stream-Grafiken) und die View `competition_having_results`, die dieselbe
 * Bedingung ausschreibt. Arbeitsplätze lesen die Läufe direkt und sehen das Ergebnis immer, mit dem
 * Vermerk aus [CompetitionMatchDto.resultReleasedAt][de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchDto].
 */
object ResultRelease {

    /** Reine Regel, gleichlautend mit [publiclyReleased]. */
    fun isPubliclyReleased(requireRelease: Boolean, releasedAt: LocalDateTime?): Boolean =
        !requireRelease || releasedAt != null

    /** SQL-Form für Abfragen, die `COMPETITION_MATCH` im Zugriff haben. */
    fun publiclyReleased(eventId: UUID): Condition =
        COMPETITION_MATCH.RESULT_RELEASED_AT.isNotNull.or(
            DSL.notExists(
                DSL.selectOne().from(EVENT)
                    .where(EVENT.ID.eq(eventId))
                    .and(EVENT.RESULTS_REQUIRE_RELEASE.isTrue)
            )
        )
}
