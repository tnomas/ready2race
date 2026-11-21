package de.lambda9.ready2race.backend.app.eventRegistration.entity

import de.lambda9.ready2race.backend.app.club.boundary.ClubComposition
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRegistrationResultViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RegisteredCompetitionTeamRecord
import java.time.LocalDateTime
import java.util.UUID

data class EventRegistrationResultData(
    val competitionRegistrations: List<CompetitionRegistrationData>,
    /** Wann dieses Dokument erzeugt wurde („Stand“). */
    val asOf: LocalDateTime? = null,
    /** Wann zuletzt fixiert wurde (Meldungsnummern vergeben). */
    val finalizedAt: LocalDateTime? = null,
) {

    data class CompetitionRegistrationData(
        val identifier: String,
        val name: String,
        val shortName: String?,
        val teams: List<TeamRegistrationData>,
    )

    data class TeamRegistrationData(
        val name: String?,
        /** Meldungsnummer im Wettkampf (ab der Fixierung). */
        val teamNumber: Int? = null,
        val isLate: Boolean = false,
        /** Abgemeldet (`competition_deregistration`), vor dem Start oder ab einer Runde. */
        val deregistered: Boolean = false,
        val clubId: UUID,
        val clubName: String,
        val actualClubName: String?,
        val ratingCategory: RatingCategoryRegistrationData?,
        val participants: List<ParticipantRegistrationData>,
    )

    data class RatingCategoryRegistrationData(
        val id: UUID,
        val name: String,
    )

    data class ParticipantRegistrationData(
        val role: String,
        val firstname: String,
        val lastname: String,
        val year: Int,
        val gender: Gender,
        val externalClubName: String?,
        /** Der Verein, den die Person trägt (Gastruderer: Freitext, sonst ihr eigener Verein). */
        val clubWorn: String? = null,
    )

    companion object {

        fun fromPersisted(
            result: EventRegistrationResultViewRecord,
            deregisteredIds: Set<UUID> = emptySet(),
            asOf: LocalDateTime? = null,
            finalizedAt: LocalDateTime? = null,
            filterTeams: (RegisteredCompetitionTeamRecord) -> Boolean = { true },
        ): EventRegistrationResultData = EventRegistrationResultData(
            asOf = asOf,
            finalizedAt = finalizedAt,
            competitionRegistrations = result.competitions!!.map { competition ->
                CompetitionRegistrationData(
                    identifier = competition!!.identifier!!,
                    name = competition.name!!,
                    shortName = competition.shortName,
                    teams = competition.teams!!.filter { filterTeams(it!!) }.map { team ->
                        TeamRegistrationData(
                            name = team!!.teamName,
                            teamNumber = team.teamNumber,
                            isLate = team.isLate == true,
                            deregistered = team.id in deregisteredIds,
                            clubId = team.clubId!!,
                            clubName = team.clubName!!,
                            // Die Vereine der Athleten in Bootsreihenfolge, nicht der meldende Verein (R-15).
                            actualClubName = ClubComposition.printedLine(
                                team.participants!!.map { ClubComposition.clubWorn(it!!.external, it.externalClubName, it.clubName) },
                                team.clubName!!,
                            ),
                            ratingCategory = team.ratingCategory?.let {
                                RatingCategoryRegistrationData(
                                    id = it.id,
                                    name = it.name,
                                )
                            },
                            participants = team.participants!!.map {
                                ParticipantRegistrationData(
                                    role = it!!.role!!,
                                    firstname = it.firstname!!,
                                    lastname = it.lastname!!,
                                    year = it.year!!,
                                    gender = it.gender!!,
                                    externalClubName = it.externalClubName,
                                    clubWorn = ClubComposition.clubWorn(it.external, it.externalClubName, it.clubName),
                                )
                            }
                        )
                    }
                )
            }
        )
    }
}
