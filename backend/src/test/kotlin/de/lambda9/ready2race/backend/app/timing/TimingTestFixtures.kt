package de.lambda9.ready2race.backend.app.timing

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.club.control.ClubRepo
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionProperties.control.CompetitionPropertiesRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.competitionSetup.control.CompetitionSetupMatchRepo
import de.lambda9.ready2race.backend.app.competitionSetup.control.CompetitionSetupRepo
import de.lambda9.ready2race.backend.app.competitionSetup.control.CompetitionSetupRoundRepo
import de.lambda9.ready2race.backend.app.competitionSetup.entity.CompetitionSetupPlacesOption
import de.lambda9.ready2race.backend.app.eventRegistration.control.EventRegistrationRepo
import de.lambda9.ready2race.backend.app.timing.boundary.TimingService
import de.lambda9.ready2race.backend.app.timing.entity.AssignTimeMarkRequest
import de.lambda9.ready2race.backend.app.timing.entity.CreateTimeMarkRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingStationRequest
import de.lambda9.ready2race.backend.app.timing.entity.TimingStationType
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.tables.records.ClubRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionMatchRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionMatchTeamRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionPropertiesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionRegistrationRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupMatchRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupRoundRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRegistrationRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID

// Insert a minimal event + app user directly via repos and return their ids.
fun createTestEventWithAdmin(): App<Any?, Pair<UUID, UUID>> = KIO.comprehension {
    val now = LocalDateTime.now()
    val userId = UUID.randomUUID()
    !AppUserRepo.create(
        de.lambda9.ready2race.backend.database.generated.tables.records.AppUserRecord(
            id = userId,
            email = "timing-test-${UUID.randomUUID()}@example.com",
            password = "irrelevant",
            firstname = "Timing",
            lastname = "Tester",
            language = "de",
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val eventId = UUID.randomUUID()
    !EventRepo.create(
        de.lambda9.ready2race.backend.database.generated.tables.records.EventRecord(
            organizer = FIRST_ORGANIZER,
            id = eventId,
            name = "Timing Test Event",
            createdAt = now,
            createdBy = userId,
            updatedAt = now,
            updatedBy = userId,
        )
    ).orDie()

    KIO.ok(eventId to userId)
}

fun addTestStation(
    eventId: UUID,
    userId: UUID,
    type: TimingStationType = TimingStationType.FINISH,
    linkedStation: UUID? = null,
): App<Any?, UUID> = KIO.comprehension {
    val response = !TimingService.addStation(
        TimingStationRequest(
            name = "Station-${UUID.randomUUID()}",
            type = type,
            sorting = 0,
            linkedStation = linkedStation,
        ),
        userId,
        eventId,
    )
    KIO.ok((response as ApiResponse.Created).id)
}

// Builds the minimal FK chain needed to reach a competition_match_team row for
// a given event, inserting directly via JOOQ table helpers instead of going
// through the full competition-creation service stack (setup templates,
// challenge configs, registration validation, etc. are all irrelevant here).
// Chain: club -> event_registration -> competition -> competition_properties
//        -> competition_setup -> competition_setup_round -> competition_setup_match
//        -> competition_match -> competition_registration -> competition_match_team
fun createTestMatchTeam(eventId: UUID): App<Any?, UUID> =
    createTestMatchTeams(eventId, 1).map { it.first() }

fun createTestMatchTeams(eventId: UUID, teamCount: Int): App<Any?, List<UUID>> =
    createTestMatchFixture(eventId, teamCount).map { it.teamIds }

/**
 * Alle Kettenglieder, die [createTestMatchTeams] anlegt - für Tests, die außer den Teams auch den
 * Wettkampf, die Runde oder den Lauf selbst brauchen (Zeitnahmetyp-Zuordnung, Startliste).
 */
data class MatchFixture(
    val competitionId: UUID,
    val competitionPropertiesId: UUID,
    val roundId: UUID,
    val setupMatchId: UUID,
    val teamIds: List<UUID>,
)

fun createTestMatchFixture(
    eventId: UUID,
    teamCount: Int = 1,
    identifier: String = "TST-${UUID.randomUUID()}",
    shortName: String? = null,
): App<Any?, MatchFixture> = KIO.comprehension {
    val now = LocalDateTime.now()

    val clubId = UUID.randomUUID()
    !ClubRepo.create(
        ClubRecord(
            id = clubId,
            name = "Timing Test Club-${UUID.randomUUID()}",
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val eventRegistrationId = UUID.randomUUID()
    !EventRegistrationRepo.create(
        EventRegistrationRecord(
            id = eventRegistrationId,
            event = eventId,
            club = clubId,
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val competitionId = UUID.randomUUID()
    !CompetitionRepo.create(
        CompetitionRecord(
            id = competitionId,
            event = eventId,
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val competitionPropertiesId = UUID.randomUUID()
    !CompetitionPropertiesRepo.create(
        CompetitionPropertiesRecord(
            id = competitionPropertiesId,
            competition = competitionId,
            identifier = identifier,
            name = "Timing Test Competition",
            shortName = shortName,
        )
    ).orDie()

    !CompetitionSetupRepo.create(
        CompetitionSetupRecord(
            competitionProperties = competitionPropertiesId,
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val roundId = UUID.randomUUID()
    !CompetitionSetupRoundRepo.create(
        listOf(
            CompetitionSetupRoundRecord(
                id = roundId,
                competitionSetup = competitionPropertiesId,
                name = "Round 1",
                required = true,
                useDefaultSeeding = true,
                placesOption = CompetitionSetupPlacesOption.ASCENDING.name,
            )
        )
    ).orDie()

    val setupMatchId = UUID.randomUUID()
    !CompetitionSetupMatchRepo.create(
        listOf(
            CompetitionSetupMatchRecord(
                id = setupMatchId,
                competitionSetupRound = roundId,
                weighting = 1,
                executionOrder = 1,
            )
        )
    ).orDie()

    !CompetitionMatchRepo.create(
        listOf(
            CompetitionMatchRecord(
                competitionSetupMatch = setupMatchId,
                createdAt = now,
                updatedAt = now,
            )
        )
    ).orDie()

    val competitionRegistrationId = UUID.randomUUID()
    !CompetitionRegistrationRepo.create(
        CompetitionRegistrationRecord(
            id = competitionRegistrationId,
            eventRegistration = eventRegistrationId,
            competition = competitionId,
            club = clubId,
            createdAt = now,
            updatedAt = now,
        )
    ).orDie()

    val matchTeamIds = List(teamCount) { UUID.randomUUID() }
    !CompetitionMatchTeamRepo.create(
        matchTeamIds.mapIndexed { index, id ->
            CompetitionMatchTeamRecord(
                id = id,
                competitionMatch = setupMatchId,
                competitionRegistration = competitionRegistrationId,
                startNumber = index + 1,
                createdAt = now,
                updatedAt = now,
            )
        }
    ).orDie()

    KIO.ok(
        MatchFixture(
            competitionId = competitionId,
            competitionPropertiesId = competitionPropertiesId,
            roundId = roundId,
            setupMatchId = setupMatchId,
            teamIds = matchTeamIds,
        )
    )
}

/**
 * An ACTIVE time mark on [stationId] that is assigned to [teamId] - the shape the official-time
 * layer consumes (only assigned, non-retracted marks count as start/finish).
 */
fun addAssignedMark(
    eventId: UUID,
    userId: UUID,
    stationId: UUID,
    teamId: UUID,
    timestampMillis: Long,
): App<Any?, UUID> = KIO.comprehension {
    val markId = UUID.randomUUID()
    !TimingService.createTimeMark(CreateTimeMarkRequest(markId, stationId, timestampMillis), userId, eventId)
    !TimingService.assignTimeMark(AssignTimeMarkRequest(teamId), userId, markId, eventId)
    KIO.ok(markId)
}
