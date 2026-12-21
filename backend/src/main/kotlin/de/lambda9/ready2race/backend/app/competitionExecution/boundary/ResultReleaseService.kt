package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.competition.boundary.CompetitionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.ResultRelease
import de.lambda9.ready2race.backend.app.competitionExecution.entity.PendingResultReleaseDto
import de.lambda9.ready2race.backend.app.competitionExecution.entity.PendingResultReleaseMatchDto
import de.lambda9.ready2race.backend.app.competitionExecution.entity.ReleasedResultsDto
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.tailwind.core.extensions.kio.onNullFail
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

    /**
     * Was wartet auf die Freigabe? Für den Hinweis im Renntag und in den Ergebnissen (Befund N-22
     * vom 21.12.2026: öffentlich hing „Ergebnis folgt“, und im Büro sah es niemand).
     */
    fun pending(eventId: UUID): App<ServiceError, ApiResponse.Dto<PendingResultReleaseDto>> = KIO.comprehension {
        val event = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }
        val requireRelease = event.resultsRequireRelease == true
        val pending = if (requireRelease) !ResultRelease.pendingOfEvent(eventId).orDie() else emptyList()
        KIO.ok(
            ApiResponse.Dto(
                PendingResultReleaseDto(
                    requireRelease = requireRelease,
                    pending = pending.map {
                        PendingResultReleaseMatchDto(
                            competitionId = it.competitionId,
                            competitionIdentifier = it.competitionIdentifier,
                            competitionName = it.competitionName,
                            competitionShortName = it.competitionShortName,
                            matchId = it.matchId,
                            roundName = it.roundName,
                            matchName = it.matchName,
                            finishedAt = it.finishedAt,
                        )
                    },
                )
            )
        )
    }

    /**
     * „Alle beendeten Läufe freigeben“: ein Handgriff statt eines je Lauf auf der Seite jedes
     * Wettkampfs. Gibt genau frei, was [pending] nennt - dieselbe Bedingung in
     * [ResultRelease.releaseFinishedOfEvent] -, und antwortet mit der Zahl. Ohne den Schalter gibt
     * es nichts freizugeben (0), weil ohnehin alles öffentlich ist.
     */
    fun releaseAll(eventId: UUID, userId: UUID): App<ServiceError, ApiResponse.Dto<ReleasedResultsDto>> =
        KIO.comprehension {
            val event = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }
            val released = if (event.resultsRequireRelease == true) {
                !ResultRelease.releaseFinishedOfEvent(eventId, userId, LocalDateTime.now(), becomesPublic = true).orDie()
            } else 0
            if (released > 0) {
                EventChangeMarker.bump(eventId)
            }
            KIO.ok(ApiResponse.Dto(ReleasedResultsDto(released)))
        }

    private fun matchOf(eventId: UUID, competitionId: UUID, matchId: UUID) = KIO.comprehension {
        !CompetitionService.requireInEvent(eventId, competitionId)
        val match = (!CompetitionSetupService.getSetupRoundsWithMatches(competitionId))
            .flatMap { it.matches }
            .firstOrNull { it.competitionSetupMatch == matchId }
        if (match == null) KIO.fail(CompetitionExecutionError.MatchNotFound) else KIO.ok(match)
    }
}
