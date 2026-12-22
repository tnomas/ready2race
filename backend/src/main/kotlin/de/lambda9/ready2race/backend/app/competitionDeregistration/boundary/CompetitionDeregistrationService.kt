package de.lambda9.ready2race.backend.app.competitionDeregistration.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionError
import de.lambda9.ready2race.backend.app.competitionDeregistration.control.CompetitionDeregistrationRepo
import de.lambda9.ready2race.backend.app.competitionDeregistration.control.toRecord
import de.lambda9.ready2race.backend.app.competitionDeregistration.entity.CompetitionDeregistrationError
import de.lambda9.ready2race.backend.app.competitionDeregistration.entity.CompetitionDeregistrationRequest
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService.getCurrentAndNextRound
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionExecutionError
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationError
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.timing.boundary.TimingMatchService
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.kio.onTrueFail
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.*

object CompetitionDeregistrationService {

    /**
     * Meldet ein Boot ab. Abgemeldet wird eine Meldung, deren Meldefrist vorbei ist (Entscheidung
     * vom 21.11.2026): nach Meldeschluss jede Meldung, in der Nachmeldephase also die regulären;
     * eine Nachmeldung erst nach dem Ende der Nachmeldung. Solange eine Meldung noch änderbar ist,
     * zieht der Verein sie durch Löschen zurück – dann entfällt auch ihre Gebühr. Eine Abmeldung
     * dagegen lässt die Meldung stehen (Boot „abgemeldet“, ohne Platz) und ändert keine Gebühr:
     * Melde- und Nachmeldegebühr bleiben, wie nach Meldeschluss schon bisher.
     *
     * Das Vereinskonto (OWN) meldet nur Boote des eigenen Vereins ab.
     */
    fun createCompetitionDeregistration(
        user: AppUserWithPrivilegesRecord,
        scope: Privilege.Scope,
        competitionId: UUID,
        competitionRegistrationId: UUID,
        request: CompetitionDeregistrationRequest,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        // Die Meldung muss zu DIESEM Wettkampf gehören. Sonst rechnete der Rest mit den Runden
        // eines fremden (womöglich rundenlosen) Wettkampfs: "nicht in der aktuellen Runde" und
        // "Wertung begonnen" griffen nicht, und die Abmeldung wäre ohne Runde gespeichert für
        // immer entsperrt.
        val registration = !CompetitionRegistrationRepo.findByIdAndCompetitionId(competitionRegistrationId, competitionId).orDie()
            .onNullFail { CompetitionRegistrationError.NotFound }
        !OwnAccess.requireClub(user, scope, registration.club)

        !CompetitionDeregistrationRepo.exists(competitionRegistrationId).orDie().onTrueFail {
            CompetitionDeregistrationError.AlreadyExists
        }

        val rounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        val (currentRound, _) = getCurrentAndNextRound(rounds)

        val match = currentRound?.matches
            ?.find { match -> match.teams.any { it.competitionRegistration == competitionRegistrationId } }

        // Team is not present in current round (if the first round is already created)
        !KIO.failOn(currentRound != null && match == null) {
            CompetitionDeregistrationError.NotInCurrentRound
        }

        // The current match of this team is already being scored - any boat with a place or an
        // elimination fixes the field, so from here on a withdrawal belongs in the results
        !KIO.failOn(
            CompetitionDeregistrationLogic.scoringHasStarted(
                match?.teams.orEmpty().map { CompetitionDeregistrationLogic.teamIsScored(it.place, it.failed) }
            )
        ) {
            CompetitionDeregistrationError.ResultsAlreadyExists
        }

        // If registration is still open - and the boat is not yet part of a round: with rounds the
        // registration can no longer be deleted, so withdrawing is the only way left
        val competition = !CompetitionRepo.getById(competitionId).orDie()
            .onNullFail { CompetitionError.CompetitionNotFound }
        val openForRegistrationType = !EventService.getOpenForRegistrationType(competition.event!!)
        !KIO.failOn(
            CompetitionDeregistrationLogic.stillChangeable(
                phase = openForRegistrationType,
                isLate = registration.isLate == true,
                roundsExist = currentRound != null,
            )
        ) {
            CompetitionDeregistrationError.RegistrationStillOpen
        }

        val record = !request.toRecord(user.id!!, competitionRegistrationId, currentRound?.setupRoundId)
        !CompetitionDeregistrationRepo.create(record).orDie()

        announce(competition.event!!)
        noData
    }

    fun removeCompetitionDeregistration(
        user: AppUserWithPrivilegesRecord,
        scope: Privilege.Scope,
        competitionId: UUID,
        competitionRegistrationId: UUID
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val registration = !CompetitionRegistrationRepo.findByIdAndCompetitionId(competitionRegistrationId, competitionId).orDie()
            .onNullFail { CompetitionRegistrationError.NotFound }
        !OwnAccess.requireClub(user, scope, registration.club)

        val deregistration = !CompetitionDeregistrationRepo.get(competitionRegistrationId).orDie()
            .onNullFail { CompetitionDeregistrationError.NotFound }

        val rounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        val (currentRound, _) = getCurrentAndNextRound(rounds)

        if (currentRound != null) {
            val sortedRounds = CompetitionExecutionService.sortRounds(rounds).map { it.setupRoundId }
            val previousRounds = sortedRounds
                .filterIndexed { index, _ -> index < sortedRounds.indexOf(currentRound.setupRoundId) }

            // Fail if there was a new round created since the creation of this deregistration
            !KIO.failOn(deregistration.competitionSetupRound == null || previousRounds.contains(deregistration.competitionSetupRound)) {
                CompetitionDeregistrationError.IsLocked
            }
        }

        !CompetitionDeregistrationRepo.delete(competitionRegistrationId).orDie()

        val competition = !CompetitionRepo.getById(competitionId).orDie()
            .onNullFail { CompetitionError.CompetitionNotFound }
        announce(competition.event!!)

        noData
    }

    /**
     * Die Abmeldung speist Laufzustand, die „abgemeldet"-Anzeige auf Boards und „Mein Event"
     * und die Startlisten der Posten - also Marker bumpen (Boards, Stream, Info-Kanal) und den
     * Zeitnahme-Kanal anstoßen. Beides wirkt erst nach dem Commit.
     */
    private fun announce(eventId: UUID) {
        EventChangeMarker.bump(eventId)
        TimingMatchService.broadcastMatchesChanged(eventId)
    }

}