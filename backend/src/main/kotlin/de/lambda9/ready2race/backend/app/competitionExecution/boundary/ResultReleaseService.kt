package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.competition.boundary.CompetitionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID

/**
 * „Ergebnis freigeben“ und „Freigabe zurücknehmen“ (ADR-0122). Ob ein Ergebnis öffentlich ist,
 * entscheidet allein [de.lambda9.ready2race.backend.app.competitionExecution.control.ResultRelease];
 * hier wird nur der Stempel geschrieben. Freigegeben wird ein beendeter Lauf; jede Mutation bumpt
 * den [EventChangeMarker], damit öffentliche Anzeigen nachladen.
 */
object ResultReleaseService {

    fun release(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val match = !matchOf(eventId, competitionId, matchId)
        !KIO.failOn(match.finishedAt == null) { CompetitionExecutionError.MatchNotFinished }

        // Die Freigabe ist die Änderung, mit der das Ergebnis öffentlich wird: Sie stempelt auch
        // updated_at. Daran hängen „das jüngste Ergebnis“ und das Fenster der Stream-Grafik
        // „Ergebnis“ (StreamSceneResolver.autoResult) – sonst wäre es bei später Freigabe schon
        // abgelaufen, und das Ergebnis käme nie von selbst auf Sendung.
        val now = LocalDateTime.now()
        !CompetitionMatchRepo.update(matchId) {
            resultReleasedAt = now
            resultReleasedBy = userId
            updatedAt = now
        }.orDie()
        EventChangeMarker.bump(eventId)
        noData
    }

    fun revoke(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !matchOf(eventId, competitionId, matchId)
        !CompetitionMatchRepo.revokeResultRelease(matchId).orDie()
        EventChangeMarker.bump(eventId)
        noData
    }

    private fun matchOf(eventId: UUID, competitionId: UUID, matchId: UUID) = KIO.comprehension {
        !CompetitionService.requireInEvent(eventId, competitionId)
        val match = (!CompetitionSetupService.getSetupRoundsWithMatches(competitionId))
            .flatMap { it.matches }
            .firstOrNull { it.competitionSetupMatch == matchId }
        if (match == null) KIO.fail(CompetitionExecutionError.MatchNotFound) else KIO.ok(match)
    }
}
