package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.club.boundary.ClubComposition
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.substitution.control.SubstitutionRepo
import de.lambda9.ready2race.backend.app.substitution.entity.ParticipantForExecutionDto
import de.lambda9.ready2race.backend.database.generated.tables.records.SubstitutionViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import org.jooq.Record
import java.util.UUID

/**
 * Die startende Aufstellung eines Lauf-Teams aus flachen Crew-Zeilen (eine Zeile je Person), wie
 * die Anzeige-Abfragen sie liefern ([CompetitionMatchTeamRepo.getTeamsForMatchResult] und
 * Geschwister, `TimingTeamRepo.getByEvent`). Die Zeilen tragen dazu die Spalten
 * `participant_id`, `named_role`, `team_name`, [CompetitionMatchTeamRepo.NAMED_PARTICIPANT_ID],
 * [CompetitionMatchTeamRepo.SETUP_ROUND_ID], [CompetitionMatchTeamRepo.REGISTERING_CLUB_ID],
 * [CompetitionMatchTeamRepo.PARTICIPANT_CLUB_NAME] und die Personenfelder aus `PARTICIPANT`.
 *
 * Die Auflösung gegen die Ummeldungen der Runde ist [CompetitionExecutionService.actualLineup] - die
 * eine Ableitung; hier steht nur die Übersetzung der Zeilen (Befund R-24).
 */
object MatchLineup {

    /** Eine Person der startenden Aufstellung mit dem Verein, den sie trägt. */
    data class Member(val person: ParticipantForExecutionDto, val wornClubName: String?)

    /** Die Ummeldungen der Runde eines Laufs (aus seinen Zeilen), je Meldung. */
    fun substitutionsOfRound(records: List<Record>): App<Nothing, Map<UUID, List<SubstitutionViewRecord>>> =
        records.firstOrNull()?.get(CompetitionMatchTeamRepo.SETUP_ROUND_ID, UUID::class.java)
            ?.let { roundId ->
                SubstitutionRepo.getViewByRound(roundId).orDie()
                    .map { subs -> subs.groupBy { it.competitionRegistrationId!! } }
            }
            ?: KIO.ok(emptyMap())

    /** Die Crew-Zeilen einer Mannschaft nach den Ummeldungen ihrer Runde ([substitutions]). */
    fun of(
        registrationId: UUID,
        records: List<Record>,
        substitutions: List<SubstitutionViewRecord>,
    ): List<Member> {
        val registered = records.mapNotNull { record ->
            val participantId = record.get("participant_id", UUID::class.java) ?: return@mapNotNull null
            val roleId = record.get(CompetitionMatchTeamRepo.NAMED_PARTICIPANT_ID, UUID::class.java)
                ?: return@mapNotNull null
            ParticipantForExecutionDto(
                id = participantId,
                namedParticipantId = roleId,
                namedParticipantName = record.get("named_role", String::class.java) ?: "",
                firstName = record[PARTICIPANT.FIRSTNAME] ?: "",
                lastName = record[PARTICIPANT.LASTNAME] ?: "",
                year = record[PARTICIPANT.YEAR]!!,
                gender = record[PARTICIPANT.GENDER]!!,
                clubId = record.get(CompetitionMatchTeamRepo.REGISTERING_CLUB_ID, UUID::class.java)!!,
                // Der eigene Verein der Person (nicht der meldende); leer bei Gastruderern.
                clubName = record.get(CompetitionMatchTeamRepo.PARTICIPANT_CLUB_NAME, String::class.java) ?: "",
                competitionRegistrationId = registrationId,
                competitionRegistrationName = record.get("team_name", String::class.java),
                external = record[PARTICIPANT.EXTERNAL],
                externalClubName = record[PARTICIPANT.EXTERNAL_CLUB_NAME],
            )
        }.distinctBy { it.id to it.namedParticipantId }
        return CompetitionExecutionService.actualLineup(registered, substitutions).map { p ->
            Member(
                person = p,
                wornClubName = ClubComposition.clubWorn(
                    external = p.external,
                    externalClubName = p.externalClubName,
                    ownClubName = p.clubName.ifEmpty { null },
                ),
            )
        }
    }
}
