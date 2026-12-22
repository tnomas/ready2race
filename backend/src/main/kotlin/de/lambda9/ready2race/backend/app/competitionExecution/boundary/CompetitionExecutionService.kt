package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.auth.control.ClubFilter
import de.lambda9.ready2race.backend.app.material.control.MaterialAssignmentRepo
import de.lambda9.ready2race.backend.app.material.control.toMaterialForTeamDto
import de.lambda9.ready2race.backend.app.competition.boundary.CompetitionService

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.competition.control.toDto
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionError
import de.lambda9.ready2race.backend.app.competition.entity.EventDataForCompetitionResultsData
import de.lambda9.ready2race.backend.app.competitionDeregistration.control.CompetitionDeregistrationRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.*
import de.lambda9.ready2race.backend.app.competitionExecution.entity.*
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationNamedParticipantRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.competitionSetup.boundary.CompetitionSetupService
import de.lambda9.ready2race.backend.app.competitionSetup.control.*
import de.lambda9.ready2race.backend.app.competitionSetup.entity.CompetitionSetupPlacesOption
import de.lambda9.ready2race.backend.app.documentTemplate.control.DocumentTemplateRepo
import de.lambda9.ready2race.backend.app.documentTemplate.control.toPdfTemplate
import de.lambda9.ready2race.backend.app.documentTemplate.entity.DocumentType
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.liveDashboard.boundary.LiveDashboardService
import de.lambda9.ready2race.backend.app.liveDashboard.entity.OpenResultHandling
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.ready2race.backend.app.eventDocument.control.EventDocumentRepo
import de.lambda9.ready2race.backend.app.eventExportBundle.control.EventExportBundleItemRepo
import de.lambda9.ready2race.backend.app.eventExportBundle.entity.EventExportBundleItemKind
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.eventParticipant.control.EventParticipantRepo
import de.lambda9.ready2race.backend.app.eventParticipant.entity.EventParticipantError
import de.lambda9.ready2race.backend.app.eventSchedule.boundary.ScheduleChainService
import de.lambda9.ready2race.backend.app.eventSchedule.control.EventScheduleRepo
import de.lambda9.ready2race.backend.app.matchResultImportConfig.control.MatchResultImportConfigRepo
import de.lambda9.ready2race.backend.app.matchResultImportConfig.entity.MatchResultImportConfigError
import de.lambda9.ready2race.backend.app.matchStatus.boundary.MatchByeService
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.raceclocker.boundary.RaceClockerPollLogic
import de.lambda9.ready2race.backend.app.raceclocker.boundary.RaceClockerPollService
import de.lambda9.ready2race.backend.app.raceclocker.control.RaceClockerFeed
import de.lambda9.ready2race.backend.app.raceclocker.control.RaceClockerPollRepo
import de.lambda9.ready2race.backend.app.raceclocker.boundary.RaceClockerRaceResolution
import de.lambda9.ready2race.backend.app.raceclocker.control.RaceClockerResultsXls
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerError
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerFeedRow
import de.lambda9.ready2race.backend.app.raceclocker.entity.RaceClockerMatchTarget
import de.lambda9.ready2race.backend.calls.comprehension.CallComprehensionScope
import de.lambda9.ready2race.backend.app.startListConfig.control.StartListConfigRepo
import de.lambda9.ready2race.backend.app.startListConfig.entity.StartListConfigError
import de.lambda9.ready2race.backend.app.ratingcategory.boundary.RankedCategory
import de.lambda9.ready2race.backend.app.ratingcategory.boundary.RatingCategoryRanking
import de.lambda9.ready2race.backend.app.substitution.boundary.SubstitutionService
import de.lambda9.ready2race.backend.app.substitution.control.SubstitutionRepo
import de.lambda9.ready2race.backend.app.substitution.control.applyNewRound
import de.lambda9.ready2race.backend.app.substitution.control.participantInForExecution
import de.lambda9.ready2race.backend.app.substitution.entity.ParticipantForExecutionDto
import de.lambda9.ready2race.backend.app.timecode.control.TimecodeRepo
import de.lambda9.ready2race.backend.app.timecode.control.toRecord
import de.lambda9.ready2race.backend.app.timing.boundary.TimingMatchService
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.calls.responses.noDataResponse
import de.lambda9.ready2race.backend.csv.CSV
import de.lambda9.ready2race.backend.data.Timecode
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.*
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_FOR_EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_TRACKING
import de.lambda9.ready2race.backend.file.File
import de.lambda9.ready2race.backend.hr
import de.lambda9.ready2race.backend.hrTime
import de.lambda9.ready2race.backend.kio.onFalseFail
import de.lambda9.ready2race.backend.kio.onNullDie
import de.lambda9.ready2race.backend.kio.onTrueFail
import de.lambda9.ready2race.backend.parsing.Parser
import de.lambda9.ready2race.backend.pdf.FontStyle
import de.lambda9.ready2race.backend.pdf.Padding
import de.lambda9.ready2race.backend.pdf.PageTemplate
import de.lambda9.ready2race.backend.pdf.document
import de.lambda9.ready2race.backend.singletonOrFallback
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.timecodePattern
import de.lambda9.ready2race.backend.validation.validators.CollectionValidators.noDuplicates
import de.lambda9.ready2race.backend.validation.validators.Validator
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.allOf
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.anyOf
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.collection
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.isNull
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.notNull
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.oneOf
import de.lambda9.ready2race.backend.xls.CellParser.Companion.int
import de.lambda9.ready2race.backend.xls.CellParser.Companion.maybe
import de.lambda9.ready2race.backend.xls.CellParser.Companion.string
import de.lambda9.ready2race.backend.xls.CellParser.Companion.uuid
import de.lambda9.ready2race.backend.xls.XLS
import de.lambda9.ready2race.backend.xls.XLSReadError
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unit
import de.lambda9.tailwind.core.extensions.kio.*
import io.github.oshai.kotlinlogging.KotlinLogging
import org.apache.pdfbox.Loader
import org.apache.pdfbox.multipdf.PDFMergerUtility
import org.apache.pdfbox.pdmodel.PDDocument
import java.awt.Color
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.UUID
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.collections.sortedBy
import de.lambda9.ready2race.backend.validation.fold

object CompetitionExecutionService {

    private val logger = KotlinLogging.logger {}

    /** Separates competition short name and rating category where both share one export column. */
    private const val RATING_SEPARATOR = "·"

    /**
     * Die Läufe der Veranstaltung, wahlweise gefiltert nach [activated]: true liefert die an den
     * Start gerufenen, false die übrigen. Ob ein aufgerufener Lauf auch schon unterwegs ist, sagt
     * dieser Filter bewusst nicht - dafür gibt es den abgeleiteten Zustand.
     */
    fun getMatchesByEvent(
        eventId: UUID,
        activated: Boolean? = null,
        withoutPlaces: Boolean? = null
    ): App<ServiceError, ApiResponse.ListDto<MatchForRunningStatusDto>> = KIO.comprehension {
        val matches = !CompetitionMatchRepo.getMatchesByEvent(eventId, activated, withoutPlaces).orDie()
        KIO.ok(ApiResponse.ListDto(matches))
    }

    fun createNewRound(
        eventId: UUID,
        competitionId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !CompetitionService.requireInEvent(eventId, competitionId)
        !EventService.checkIsChallengeEvent(eventId)
            .onTrueFail { CompetitionExecutionChallengeError.NotAChallengeEvent }

        // Mit "Meldungsnummern nach Bootsnummern vergeben" fixiert: jedes Boot startet in jedem Lauf
        // unter seiner Meldungsnummer (ADR-0111). Ohne den Schalter bleibt es bei Setzposition bzw.
        // Rang. Einmal je Aufruf gelesen - die Automatik ruft für mehrere Runden hintereinander.
        // Der Schalter der Veranstaltung gilt nur hier, beim Anlegen: Jeder angelegte Lauf trägt die
        // Regel als Stempel (competition_match.team_numbers_as_start_numbers), und wer später über
        // einen bestehenden Lauf entscheidet (RaceClocker-Abruf, Freilos-Setzungszahl), liest den
        // Stempel - ein Refinalisieren mit anderem Haken ändert schon angelegte Läufe nicht.
        val teamNumbersAsStartNumbers =
            (!EventRepo.get(eventId).orDie())?.teamNumbersAsStartNumbers == true
        val highestTeamNumber =
            if (teamNumbersAsStartNumbers) !CompetitionRegistrationRepo.getHighestTeamNumber(competitionId).orDie() else null

        /**
         * Startnummern der eben gebauten Lauf-Teams mit Schalter auf die Meldungsnummer setzen, je
         * Lauf eindeutig ([StartNumberAssignment]); ohne Schalter bleiben sie, wie gebaut.
         * [teamNumberOf] liefert die Meldungsnummer zur Meldung des Lauf-Teams.
         */
        fun withTeamNumbersAsStartNumbers(
            records: List<CompetitionMatchTeamRecord>,
            teamNumberOf: (UUID) -> Int?,
        ): List<CompetitionMatchTeamRecord> {
            if (!teamNumbersAsStartNumbers) return records
            records.groupBy { it.competitionMatch!! }.values.forEach { matchRecords ->
                // In der Reihenfolge der bisherigen Startnummer (Setzliste bzw. Rang): bei doppelter
                // Meldungsnummer behält das besser gesetzte Boot sie.
                val ordered = matchRecords.sortedBy { it.startNumber }
                val numbers = StartNumberAssignment.fromTeamNumbers(
                    ordered.map { it.id!! to teamNumberOf(it.competitionRegistration!!) },
                    highestTeamNumber,
                )
                ordered.forEach { it.startNumber = numbers.getValue(it.id!!) }
            }
            return records
        }

        var createFollowingRound = true
        // Zeitstrahl: Setup-Match-Ids aller in diesem Aufruf erzeugten Läufe, über alle
        // Runden/Iterationen hinweg — Grundlage für den Slot-Write-Through nach der Schleife.
        val createdSetupMatchIds = mutableListOf<UUID>()
        // Ab dem zweiten Durchlauf ist schon eine Runde geschrieben. Scheitert die Prüfung der
        // nächsten dann, endet die Schleife - statt mit einem Fehler, der die geschriebene Runde
        // ohne Slot-Stempel, Bump und Zeitnahme-Push zurückließe, sobald ein Aufrufer ihn
        // abfängt (die Folgerunden-Automatik tut das; ohne Savepoint bleibt die Runde stehen).
        var firstPass = true
        while (createFollowingRound) {
            val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

            val (currentRound, nextRound) = getCurrentAndNextRound(setupRounds)

            // Number of teams placed into the round being created - used to resolve the bracket size N below.
            var justPlacedCount = 0

            // Setzungszahlen der fahrenden (nicht `out`) Boote je erzeugtem Setup-Lauf — die
            // Grundlage der Freilos-Benennung unten ([byeNumbersForRound]). Beide Pfade erheben
            // sie, weil die Setzung einmal aus der Setzliste kommt (erste Runde) und einmal aus
            // dem Setup-Platz (Folgerunde).
            var racingSeedsByMatch: Map<UUID, List<Int?>> = emptyMap()

            // Die Setup-Lauf-Ids der Runde, die dieser Durchlauf erzeugt - Grundlage des Vermerks
            // unten. `createdSetupMatchIds` sammelt über alle Durchläufe hinweg und taugt dafür nicht.
            var createdThisRound: List<UUID> = emptyList()

            if (currentRound == null) {
                // First Round

                val registrations = !CompetitionRegistrationRepo.getByCompetitionId(competitionId).orDie()

                !checkRoundCreation(true, setupRounds, null, nextRound, registrations)

                val deregisteredRegistrationIds =
                    !CompetitionDeregistrationRepo.getByRegistrations(registrations.map { it.id }).orDie()
                        .map { list -> list.map { it.competitionRegistration } }

                val nextRoundSetupMatches =
                    nextRound!!.setupMatches.sortedBy { it.weighting }

                val sortedRegistrations = registrations
                    .filter {
                        it.teamNumber != null  // Registrations without teamNumber are ignored. A confirmation Dialog makes aware of this behaviour
                    }
                    .sortedWith(
                        compareBy(
                            { deregisteredRegistrationIds.contains(it.id) },  // false (active) before true (deregistered)
                            { it.teamNumber }  // then sort by teamNumber within each group
                        ))


                val matchRecords = nextRoundSetupMatches
                    .filterIndexed { index, _ -> index < sortedRegistrations.size }
                    .map {
                        (!it.applyCompetitionMatch(userId, null)).apply {
                            this.teamNumbersAsStartNumbers = teamNumbersAsStartNumbers
                        }
                    }
                !CompetitionMatchRepo.create(matchRecords).orDie()
                createdSetupMatchIds += matchRecords.map { it.competitionSetupMatch!! }
                createdThisRound = matchRecords.map { it.competitionSetupMatch!! }


                // Gesetzt werden nur die finalisierten Meldungen - Setzliste und Freilos-Erkennung
                // müssen mit genau dieser Zahl rechnen. Mit allen Meldungen gerechnet bekam ein
                // allein fahrendes Boot keinen automatischen Platz, galt aber als Freilos: keine
                // Ergebniseingabe, keine Folgerunde.
                val placedCount = sortedRegistrations.size
                val seedingList = getSeedingList(nextRoundSetupMatches.map { it.teams }, placedCount)


                val teamNumberByRegistration = sortedRegistrations.associate { it.id!! to it.teamNumber }
                val newTeamRecords = withTeamNumbersAsStartNumbers(sortedRegistrations.mapIndexed { index, reg ->
                    val matchIndex = seedingList.indexOfFirst { it.contains(index + 1) }

                    val automaticFirstPlace =
                        !nextRound.required && seedingList[matchIndex].filter { it <= placedCount }.size == 1

                    CompetitionMatchTeamRecord(
                        id = UUID.randomUUID(),
                        competitionMatch = matchRecords[matchIndex].competitionSetupMatch,
                        competitionRegistration = reg.id,
                        startNumber = seedingList[matchIndex].indexOfFirst { it == index + 1 } + 1,
                        place = if (automaticFirstPlace) 1 else null,
                        out = deregisteredRegistrationIds.contains(reg.id),
                        failed = false,
                        failedReason = null,
                        createdAt = LocalDateTime.now(),
                        createdBy = userId,
                        updatedAt = LocalDateTime.now(),
                        updatedBy = userId,
                    )
                }) { teamNumberByRegistration[it] }
                !CompetitionMatchTeamRepo.create(newTeamRecords).orDie()
                justPlacedCount = newTeamRecords.count { !it.out!! }

                // Die Setzung eines Boots der ersten Runde ist seine Position in der Setzliste
                // (index + 1: aktive Meldungen nach teamNumber, Abmeldungen dahinter) —
                // newTeamRecords ist parallel zu sortedRegistrations gebaut, der Index passt.
                racingSeedsByMatch = newTeamRecords
                    .mapIndexed { index, record -> record to index + 1 }
                    .filter { (record, _) -> !record.out!! }
                    .groupBy({ (record, _) -> record.competitionMatch!! }, { (_, seed) -> seed as Int? })

                if (newTeamRecords.size > nextRoundSetupMatches.size || nextRound.required || nextRound.nextRound == null
                ) {
                    createFollowingRound = false
                }

            } else {
                // Following Round

                if (firstPass) {
                    !checkRoundCreation(true, setupRounds, currentRound, nextRound, null)
                } else if ((!checkRoundCreation(false, setupRounds, currentRound, nextRound, null)).isNotEmpty()) {
                    break
                }

                // --- Collect current round data

                val nextRoundSetupMatches =
                    nextRound!!.setupMatches.sortedBy { it.weighting }

                // Ein Rundenergebnis fehlt nur, wenn ein Lauf voller ist, als die Rechnung
                // hergibt - das war schon immer ein Defekt und bleibt einer.
                val currentTeamsWithOutcome =
                    teamsWithRoundOutcome(currentRound, nextRound).map { (team, outcome) -> team to outcome!! }

                // --- Create next round

                val matchRecords = nextRoundSetupMatches
                    .filterIndexed { index, _ -> index < currentTeamsWithOutcome.size }
                    .map {
                        (!it.applyCompetitionMatch(userId, null)).apply {
                            this.teamNumbersAsStartNumbers = teamNumbersAsStartNumbers
                        }
                    }
                !CompetitionMatchRepo.create(matchRecords).orDie()
                createdSetupMatchIds += matchRecords.map { it.competitionSetupMatch!! }
                createdThisRound = matchRecords.map { it.competitionSetupMatch!! }

                val nextRoundSetupParticipants =
                    !CompetitionSetupParticipantRepo.get(nextRoundSetupMatches.map { it.id }).orDie()

                val currentTeamsToParticipantId = currentTeamsWithOutcome.map { cTeam ->
                    cTeam.first to nextRoundSetupParticipants.find { p -> p.seed == cTeam.second } // Match Outcomes with ParticipantSeeds
                }.filter { team -> team.second != null } // Filter teams that have not made it to next round


                val teamNumberByRegistration =
                    currentTeamsToParticipantId.associate { it.first.competitionRegistration to it.first.teamNumber }
                val newTeamRecords = withTeamNumbersAsStartNumbers(currentTeamsToParticipantId.map { team ->

                    val prevTeam = team.first
                    val nextRoundTeam = team.second!!

                    val automaticFirstPlace =
                        !nextRound.required && !prevTeam.deregistered && !prevTeam.out && !prevTeam.failed &&
                            currentTeamsToParticipantId.filter {
                                it.second!!.competitionSetupMatch == nextRoundTeam.competitionSetupMatch && !it.first.out && !it.first.failed && !it.first.deregistered
                            }.size == 1

                    CompetitionMatchTeamRecord(
                        id = UUID.randomUUID(),
                        competitionMatch = nextRoundTeam.competitionSetupMatch!!,
                        competitionRegistration = prevTeam.competitionRegistration,
                        startNumber = nextRoundTeam.ranking,
                        place = if (automaticFirstPlace) 1 else null,
                        out = prevTeam.deregistered || prevTeam.out || prevTeam.failed,
                        failed = false,
                        failedReason = null,
                        createdAt = LocalDateTime.now(),
                        createdBy = userId,
                        updatedAt = LocalDateTime.now(),
                        updatedBy = userId,
                    )
                }) { teamNumberByRegistration[it] }
                !CompetitionMatchTeamRepo.create(newTeamRecords).orDie()
                justPlacedCount = newTeamRecords.count { !it.out!! }

                // In einer Folgerunde ist die Setzung der `seed` des Setup-Platzes, den das Boot
                // besetzt — genau die Zahl, die MatchByeRepo später über ranking == startNumber
                // zurückliest ("Freilos 1" auf Karte und Chip meint dann dieselbe Zahl wie hier).
                // Mit Startnummer = Meldungsnummer trägt die Startnummer keine Position mehr; der
                // Rückweg träfe einen fremden Setup-Platz. MatchByeRepo liest für gestempelte Läufe
                // deshalb gar keine Zahl (Chip "Freilos" ohne Zahl); der hier materialisierte Name
                // ("Freilos <Setzung>") bleibt richtig, weil er aus dieser Rechnung stammt.
                racingSeedsByMatch = currentTeamsToParticipantId
                    .filter { (prevTeam, _) -> !prevTeam.deregistered && !prevTeam.out && !prevTeam.failed }
                    .groupBy({ it.second!!.competitionSetupMatch!! }, { it.second!!.seed })

                // Carry over all substitutions to the new round
                val currentRoundSubstitutions = !SubstitutionRepo.getByRound(currentRound.setupRoundId).orDie()
                val substitutionsRelevantForNextRound = currentRoundSubstitutions.map { record ->
                    !record.applyNewRound(nextRound.setupRoundId)
                }
                !SubstitutionRepo.insert(substitutionsRelevantForNextRound).orDie()

                if (newTeamRecords.filter { !it.out!! }.size > nextRoundSetupMatches.size || nextRound.required || nextRound.nextRound == null
                ) {
                    createFollowingRound = false
                }
            }

            // Apply the per-participant-count name / execution-order overrides to the round just created.
            // N (bracket size) is fixed at the qualification -> bracket transition: the number of teams entering the
            // first non-qualification round. Teams eliminated during qualification are carried into the bracket only
            // as out byes, so they must be excluded from N (justPlacedCount already counts active teams only).
            // Drop-outs later in the bracket likewise become byes and do not change N.
            if (nextRound != null && !nextRound.isQualification) {
                val bracketStart = sortRounds(setupRounds).firstOrNull { !it.isQualification }
                val n = when {
                    bracketStart == null -> 0
                    bracketStart.setupRoundId == nextRound.setupRoundId -> justPlacedCount
                    else -> bracketStart.matches.sumOf { match -> match.teams.count { !it.out } }
                }
                if (n > 0) {
                    val namings =
                        !CompetitionSetupMatchNamingRepo.getForRoundAndCount(nextRound.setupRoundId, n).orDie()
                    namings.forEach { naming ->
                        nextRound.setupMatches.find { it.weighting == naming.matchWeighting }?.let { setupMatch ->
                            !CompetitionSetupMatchRepo.updateNameAndOrder(
                                setupMatch.id,
                                naming.name,
                                naming.executionOrder
                            ).orDie()
                        }
                    }
                }
            }

            // Freilos-Namen materialisieren (Anforderung vom 12.08.2026) - NACH der unveränderten
            // Benennungs-Anwendung oben und an der LAUF-INSTANZ statt der Setup-Vorlage: Ein Lauf,
            // in dem nur ein Boot fährt, heißt überall "Freilos <Setzungszahl>" (gelesen als
            // coalesce(competition_match.bye_name, competition_setup_match.name), V202608121300),
            // statt einen Pseudo-Namen aus Satz oder Vorlage zu zeigen. Weil die Instanz mit der
            // Runde stirbt, heilt Löschen und Neu-Erzeugen - der Arbeitsfluss bei jeder (auch
            // zurückgenommenen) An- oder Abmeldung - den Namen von selbst; die Benennungs-Logik
            // selbst bleibt vollständig unberührt. Der Text ist bewusst deutsch und unübersetzt:
            // ein Datum wie die Satz-Namen ("VF1") selbst, die Oberflächen übersetzen den
            // Freilos-Chip daneben weiterhin je Sprache.
            if (nextRound != null && createdThisRound.isNotEmpty()) {
                val byeNames = byeNumbersForRound(nextRound, racingSeedsByMatch)
                    .mapValues { (_, number) -> "Freilos $number" }
                if (byeNames.isNotEmpty()) {
                    !CompetitionMatchRepo.setByeNames(byeNames).orDie()
                }
            }

            // Stand die Runde schon einmal, sind diese Paarungen eine Neuberechnung - und die
            // Orga-Ansichten sollen das sehen. Dass es sie schon einmal gab, weiß nur die
            // Setup-Runde: Sie überlebt das Löschen der Runde, die Läufe tun es nicht
            // (siehe V202608091501).
            if (nextRound != null && createdThisRound.isNotEmpty()) {
                val markedAt = LocalDateTime.now()
                if (nextRound.materializedAt != null) {
                    !CompetitionMatchRepo.markPairingsRecalculated(createdThisRound, markedAt).orDie()
                } else {
                    !CompetitionSetupRoundRepo.markMaterialized(nextRound.setupRoundId, markedAt).orDie()
                }
            }

            firstPass = false
        }

        // Zeitstrahl: geplante Slot-Zeiten auf die soeben erzeugten Läufe stempeln …
        !EventScheduleRepo.stampSlotTimesForSetupMatches(createdSetupMatchIds, userId).orDie()
        // … und die wartende Kette wieder anstoßen: wenn nichts läuft, aktiviert sich der nächste
        // fällige Slot jetzt selbst — das ist der zweite Auslöser des wartenden Breakpoints.
        !ScheduleChainService.resumeIfParked(eventId, userId)

        // Neue Läufe erscheinen im Block „nächste Läufe" der öffentlichen Anzeigen.
        EventChangeMarker.bump(eventId)

        // … und in der Startliste der Zeitnahme-Posten. Das ist der wichtigste der Auslöser: eine
        // Folgerunde entsteht am Renntag mitten im Betrieb (von Hand oder durch die Automatik in
        // AutoRoundProgressionService, die genau hier hereinläuft), und die offenen Boards am Steg
        // sahen ihre neuen Läufe bis dahin erst nach einem Neuladen.
        TimingMatchService.broadcastMatchesChanged(eventId)

        noData
    }

    /**
     * Der Stand der Durchführung: Runden, Läufe, Ergebnisse, Steg-Scans.
     *
     * Antwortet mit ETag, weil die Durchführungsseite diesen Endpunkt im eingestellten Takt abruft
     * (siehe `event.execution_auto_refresh`). Ein unveränderter Stand kommt dann als 304 ohne
     * Rumpf zurück, und die Seite rührt ihren State nicht an - das ist der Unterschied zwischen
     * einem Abgleich, der nebenbei läuft, und einem, der alle fünf Sekunden das Rendern auslöst.
     * Gespart wird die Übertragung, nicht die Abfrage.
     */
    fun getProgress(
        eventId: UUID,
        competitionId: UUID,
    ): App<ServiceError, ApiResponse.ETagged<CompetitionExecutionProgressDto>> =
        KIO.comprehension {
            val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

            val currentAndNextRound = getCurrentAndNextRound(setupRounds)

            val registrations = !CompetitionRegistrationRepo.getByCompetitionId(competitionId).orDie()


            val canNotCreateRoundReasons = !checkRoundCreation(
                false,
                setupRounds,
                currentAndNextRound.first,
                currentAndNextRound.second,
                registrations,
            )

            // Welche Läufe und Plätze der Grund TIED_PLACES meint - die Oberfläche nennt sie.
            val tiedPlaces = !tiedPlacesBlockingNextRound(currentAndNextRound.first, currentAndNextRound.second)

            val sortedRounds = sortRounds(setupRounds)

            val event = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }

            // Letzter Steg-Scan je Person dieses Wettkampfs — Grundlage des Arena-Chips. Dieselbe
            // Reduktion wie im Schiedsrichter-Dashboard (LiveDashboardService): die Abfrage liefert
            // alle Scans flach, der letzte je Person zählt. Bleibt die Karte leer, läuft die
            // Veranstaltung ohne Check-in und der Chip entfällt (teamsInArena = null).
            val lastScanByParticipant = !CompetitionMatchRepo.getScansByCompetition(eventId, competitionId).orDie()
                .map { scans ->
                    scans.groupBy { it[PARTICIPANT_TRACKING.PARTICIPANT]!! }
                        .mapValues { (_, rows) ->
                            val last = rows.maxBy { it[PARTICIPANT_TRACKING.SCANNED_AT]!! }
                            last[PARTICIPANT_TRACKING.SCAN_TYPE]!! to last[PARTICIPANT_TRACKING.SCANNED_AT]!!
                        }
                }

            // Vor dem out-Filter unten geholt: die abgemeldete Gegnerzeile fällt dort heraus, und
            // genau sie trägt die Ursache des Freiloses.
            val byeByMatch = !MatchByeService.byeByMatch(eventId, competitionId)

            // Das zugeteilte Boot je Lauf-Team aus derselben Sicht wie alle übrigen Anzeigen -
            // keine zweite Ableitung von Grundzuteilung und Ausnahme je Lauf.
            val materialByMatchTeam = !MaterialAssignmentRepo.effectiveForMatchTeams(
                sortedRounds.flatMap { round -> round.matches.flatMap { match -> match.teams.map { it.id } } }
            ).orDie().map { rows -> rows.associate { it.competitionMatchTeam!! to it.toMaterialForTeamDto() } }

            sortedRounds.filter { it.matches.isNotEmpty() }.traverse { round ->
                // Abgemeldete Boote stehen mit (Entscheidung vom 21.11.2026), `out`-Platzhalter ohne
                // Abmeldung nicht - dieselbe Regel wie CompetitionDeregistrationRepo.listedInMatch.
                round.copy(matches = round.matches.map { match ->
                    match.copy(teams = match.teams.filter { it.listedInMatch })
                })
                    .toCompetitionRoundDto(lastScanByParticipant, byeByMatch, materialByMatchTeam)
            }.map {
                ApiResponse.ETagged(
                    CompetitionExecutionProgressDto(
                        rounds = it,
                        canNotCreateRoundReasons,
                        isChallengeEvent = event.challengeEvent!!,
                        tiedPlaces = tiedPlaces,
                    )
                )
            }
        }

    /**
     * Wie dieser Wettkampf zur Folgerunden-Automatik steht. Der wirksame Wert wird hier gerechnet
     * und nicht im Frontend, damit die Vererbungsregel an genau einer Stelle steht.
     */
    fun getRoundProgressionConfig(
        eventId: UUID,
        competitionId: UUID,
    ): App<ServiceError, ApiResponse.Dto<RoundProgressionConfigDto>> = KIO.comprehension {
        val eventDefault = !EventRepo.getAutoCreateFollowingRounds(eventId).orDie()
        val override = !CompetitionRepo.getAutoCreateFollowingRounds(competitionId).orDie()

        KIO.ok(
            ApiResponse.Dto(
                RoundProgressionConfigDto(
                    autoCreateFollowingRounds = override,
                    eventAutoCreateFollowingRounds = eventDefault,
                    effective = AutoRoundProgressionLogic.effectiveAutoCreate(eventDefault, override),
                )
            )
        )
    }

    fun updateRoundProgressionConfig(
        competitionId: UUID,
        userId: UUID,
        request: RoundProgressionConfigRequest,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !CompetitionRepo.updateAutoCreateFollowingRounds(
            competitionId,
            request.autoCreateFollowingRounds,
            userId,
        ).orDie().onNullFail { CompetitionError.CompetitionNotFound }

        noData
    }

    /**
     * Die Freilos-Nummern der soeben erzeugten Läufe einer Runde: Setup-Lauf-Id -> Nummer.
     *
     * Ein Freilos ist ein Lauf, in dem genau ein Boot fährt, in einer nicht verpflichtenden
     * Runde - dieselbe Regel, nach der [MatchStatusLogic.deriveBye] die Anzeigen speist und nach
     * der `automaticFirstPlace` in [createNewRound] den automatischen ersten Platz vergibt.
     * [racingSeedsByMatch] trägt je erzeugtem Setup-Lauf die Setzungszahlen seiner fahrenden
     * Boote; nicht erzeugte Läufe (weniger Meldungen als Läufe) fehlen in der Karte und bekommen
     * keine Nummer.
     *
     * Die Nummer ist bevorzugt die Setzungszahl des fahrenden Boots: "Freilos 1" ist das Freilos
     * des bestgesetzten Boots - dieselbe Zahl, die `MatchByeDto.seed` auf Chip und Freilos-Satz
     * zeigt. Fehlt eine Setzung oder käme eine Nummer doppelt vor (defensiv - bei der Erzeugung
     * ist die Setzung auf beiden Pfaden bekannt und je Runde eindeutig), werden stattdessen ALLE
     * Freilose der Runde fortlaufend 1..k in weighting-Reihenfolge nummeriert: lieber lückenlos
     * und deterministisch als halb Setzung, halb geraten.
     */
    internal fun byeNumbersForRound(
        round: CompetitionSetupRoundWithMatches,
        racingSeedsByMatch: Map<UUID, List<Int?>>,
    ): Map<UUID, Int> {
        if (round.required) return emptyMap()

        val byes = round.setupMatches
            .sortedBy { it.weighting }
            .filter { racingSeedsByMatch[it.id]?.size == 1 }

        val seeds = byes.map { racingSeedsByMatch.getValue(it.id!!).single() }
        val allSeedsUsable = seeds.all { it != null } && seeds.distinct().size == seeds.size

        return byes.mapIndexed { index, setupMatch ->
            setupMatch.id!! to if (allSeedsUsable) seeds[index]!! else index + 1
        }.toMap()
    }

    fun sortRounds(
        setupRounds: List<CompetitionSetupRoundWithMatches>
    ): List<CompetitionSetupRoundWithMatches> {
        val sortedRounds: MutableList<CompetitionSetupRoundWithMatches> = mutableListOf()
        fun addRoundToSortedList(r: CompetitionSetupRoundWithMatches?) {
            if (r != null) {
                sortedRounds.add(0, r)

                addRoundToSortedList(setupRounds.firstOrNull { it.nextRound == r.setupRoundId })
            }
        }
        addRoundToSortedList(setupRounds.firstOrNull { it.nextRound == null })
        return sortedRounds
    }

    /**
     * Das Rundenergebnis ("roundOutcome") je Lauf-Team der aktuellen Runde - die Zahl, über die
     * die Rundenanlage ein Boot auf einen Setzplatz der Folgerunde abbildet (`seed` des
     * Setup-Platzes). Innerhalb eines Laufs zählt der Platz, bei gleichem oder fehlendem Platz die
     * Startnummer; genau deshalb darf ein Gleichstand keinen Setzplatz berühren
     * ([RoundPlacesLogic.tiesTouchingNextRound]).
     *
     * `null`, wenn die Verteilung für diesen Platz kein Ergebnis hergibt. Die Rundenanlage und die
     * Prüfung davor rufen beide hier, damit sie nie verschieden rechnen.
     */
    internal fun teamsWithRoundOutcome(
        currentRound: CompetitionSetupRoundWithMatches,
        nextRound: CompetitionSetupRoundWithMatches,
    ): List<Pair<CompetitionMatchTeamWithRegistration, Int?>> {
        val currentRoundMatches = currentRound.setupMatches
            .sortedBy { it.weighting }
            .map { setupMatch ->
                setupMatch to currentRound.matches.find { match -> match.competitionSetupMatch == setupMatch.id }
            }

        val currentRoundOutcomes =
            getSeedingList(
                currentRoundMatches.map { it.second?.teams?.size },
                nextRound.setupMatches.sumOf { it.teams ?: 0 }
            )

        return currentRoundMatches.filter { it.second != null }.mapIndexed { matchIdx, match ->
            match.second!!.teams
                .sortedWith(compareBy<CompetitionMatchTeamWithRegistration> { team ->
                    team.place ?: Int.MAX_VALUE
                }.thenBy { team -> team.startNumber }) // This is required for teams that are deregistered but would still move on to the next round (f.e. losers bracket / both teams deregistered)
                .mapIndexed { teamIdx, team ->
                    team to currentRoundOutcomes.getOrNull(matchIdx)?.getOrNull(teamIdx)
                }
        }.flatten()
    }

    /**
     * Die Gleichstände der aktuellen Runde, die das Regattabüro auflösen muss, bevor die nächste
     * Runde entsteht (ADR-0140). Leer, solange es keine aktuelle oder keine nächste Runde gibt.
     */
    fun tiedPlacesBlockingNextRound(
        currentRound: CompetitionSetupRoundWithMatches?,
        nextRound: CompetitionSetupRoundWithMatches?,
    ): App<Nothing, List<TiedPlacesDto>> = KIO.comprehension {
        if (currentRound == null || nextRound == null) return@comprehension KIO.ok(emptyList())
        // Erst die billige Frage: Ohne geteilten Platz braucht es die Setzplätze nicht.
        val anyTie = currentRound.matches.any { match ->
            RoundPlacesLogic.scoringTeams(match).mapNotNull { it.place }.let { it.size != it.distinct().size }
        }
        if (!anyTie) return@comprehension KIO.ok(emptyList())

        val seeds = !CompetitionSetupParticipantRepo.get(nextRound.setupMatches.map { it.id }).orDie()
            .map { participants -> participants.mapNotNull { it.seed }.toSet() }

        KIO.ok(
            RoundPlacesLogic.tiesTouchingNextRound(
                matches = currentRound.matches,
                outcomeByTeam = teamsWithRoundOutcome(currentRound, nextRound).associate { (team, outcome) -> team.id to outcome },
                nextRoundSeeds = seeds,
            )
        )
    }

    private fun checkRoundCreation(
        failOnError: Boolean,
        rounds: List<CompetitionSetupRoundWithMatches>,
        currentRound: CompetitionSetupRoundWithMatches?,
        nextRound: CompetitionSetupRoundWithMatches?,
        registrations: List<CompetitionRegistrationRecord>?
    ): App<CompetitionExecutionError, List<CompetitionExecutionCanNotCreateRoundReason>> = KIO.comprehension {
        val reasons = mutableListOf<Pair<CompetitionExecutionCanNotCreateRoundReason, CompetitionExecutionError>>()

        val nextRoundSetupMatches = nextRound?.setupMatches


        if (rounds.isEmpty()) {
            reasons.add(CompetitionExecutionCanNotCreateRoundReason.NO_ROUNDS_IN_SETUP to CompetitionExecutionError.NoRoundsInSetup)
        } else {
            if (nextRound == null) {
                reasons.add(CompetitionExecutionCanNotCreateRoundReason.ALL_ROUNDS_CREATED to CompetitionExecutionError.AllRoundsCreated)
            }

            if (nextRoundSetupMatches?.isEmpty() == true)
                reasons.add(CompetitionExecutionCanNotCreateRoundReason.NO_SETUP_MATCHES to CompetitionExecutionError.NoSetupMatchesInRound)

        }


        if (currentRound == null) {
            if (registrations.isNullOrEmpty())
                reasons.add(CompetitionExecutionCanNotCreateRoundReason.NO_REGISTRATIONS to CompetitionExecutionError.NoRegistrations)
            else {
                // Platz brauchen nur die Meldungen, die gesetzt werden (mit Startnummer); vor der
                // Finalisierung zählen alle, damit die Warnung nicht erst danach auftaucht.
                val toPlace = registrations.count { it.teamNumber != null }.takeIf { it > 0 } ?: registrations.size
                if (nextRoundSetupMatches != null) {
                    if (nextRoundSetupMatches.find { it.teams == null } == null && nextRoundSetupMatches.sumOf {
                            it.teams ?: 0
                        } < toPlace) {
                        reasons.add(CompetitionExecutionCanNotCreateRoundReason.NOT_ENOUGH_TEAM_SPACE to CompetitionExecutionError.NotEnoughTeamSpace)

                    }
                }

                if (registrations.none { it.teamNumber != null })
                    reasons.add(CompetitionExecutionCanNotCreateRoundReason.REGISTRATIONS_NOT_FINALIZED to CompetitionExecutionError.RegistrationsNotFinalized)
            }


        } else {

            val placesAreMissing = currentRound.matches.any { match -> !RoundPlacesLogic.placesAreSet(match) }

            if (placesAreMissing)
                reasons.add(CompetitionExecutionCanNotCreateRoundReason.NOT_ALL_PLACES_SET to CompetitionExecutionError.NotAllPlacesSet)

            // Ein Gleichstand ist eine gültige Platzfolge (1, 2, 2). Er hält die Runde nur auf, wo
            // er über einen Setzplatz der Folgerunde entscheiden würde - das entscheidet das
            // Regattabüro im Ergebnisdialog, nicht die Startnummer (ADR-0140).
            val tied = !tiedPlacesBlockingNextRound(currentRound, nextRound)
            if (tied.isNotEmpty())
                reasons.add(CompetitionExecutionCanNotCreateRoundReason.TIED_PLACES to CompetitionExecutionError.TiedPlaces(tied))
        }

        if (failOnError && reasons.isNotEmpty()) {
            return@comprehension KIO.fail(reasons.first().second)
        } else {
            KIO.ok(
                reasons.map { it.first }
            )
        }
    }

    fun updateMatchData(
        eventId: UUID,
        matchId: UUID,
        userId: UUID,
        request: UpdateCompetitionMatchRequest
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupMatch =
            !CompetitionSetupMatchRepo.get(matchId).orDie().onNullFail { CompetitionExecutionError.MatchNotFound }
        val setupRound = !CompetitionSetupRoundRepo.get(setupMatch.competitionSetupRound).orDie()
            .onNullFail { CompetitionExecutionError.RoundNotFound }

        val teamRecords = !CompetitionMatchTeamRepo.getByMatch(matchId).orDie()
        val (expectedTeams, outTeams) = teamRecords.partition { !it.out!! }

        if (!setupRound.required && teamRecords.size == 1) {
            return@comprehension KIO.fail(CompetitionExecutionError.MatchIsBye)
        }

        val slotTime = !EventScheduleRepo.getSlotBySetupMatch(matchId).orDie()
        if (slotTime != null && request.startTime != slotTime) {
            return@comprehension KIO.fail(CompetitionExecutionError.StartTimeManagedBySchedule)
        }

        !CompetitionMatchRepo.update(matchId) {
            startTime = request.startTime
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        // Die Durchführung listet abgemeldete `out`-Zeilen mit; die Oberfläche schickt sie also
        // mit. Ihre Startnummer vergibt weiter der Server hinter den fahrenden Booten.
        val outRegistrations = outTeams.map { it.competitionRegistration }.toSet()
        val requestTeams = request.teams.filter { it.registrationId !in outRegistrations }
        if (expectedTeams.size != requestTeams.size) {
            return@comprehension KIO.fail(CompetitionExecutionError.TeamsNotMatching)
        }
        expectedTeams.forEach { tr ->
            if (requestTeams.filter { it.registrationId == tr.competitionRegistration }.size != 1)
                return@comprehension KIO.fail(CompetitionExecutionError.TeamsNotMatching)
        }

        !teamRecords.traverse { team ->
            CompetitionMatchTeamRepo.update(team) {
                startNumber = (team.startNumber * -1)
            }.orDie()
        }

        val highestStartNumber = requestTeams.maxOfOrNull { it.startNumber } ?: 0
        val outStartNumbers =
            outTeams.sortedBy { it.startNumber }.mapIndexed { index, team -> team.id to index + highestStartNumber + 1 }
                .toMap()

        !teamRecords.traverse { team ->
            CompetitionMatchTeamRepo.update(team) {
                startNumber =
                    if (team.out!!) {
                        outStartNumbers[team.id]!!
                    } else {
                        requestTeams.find { it.registrationId == team.competitionRegistration }!!.startNumber // Can be guaranteed by previous checks
                    }
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }.orDie().onNullFail { CompetitionExecutionError.MatchTeamNotFound }
        }

        // Bahnentausch und Startzeit stehen auf den öffentlichen Anzeigen.
        EventChangeMarker.bump(eventId)

        // Beides steht auch in der Posten-Startliste: die Startzeit bestimmt dort die Reihenfolge
        // (TimingStartOrderLogic), die Startnummern die Zeilen, die der Posten abhakt.
        TimingMatchService.broadcastMatchesChanged(eventId)

        noData
    }

    private fun checkUpdateMatchResult(
        competitionId: UUID,
        matchId: UUID,
        /**
         * A single team in a round that is not required is a bye - it moves on without racing, so there
         * is no result to record. Callers that can say something more useful about that than "locked"
         * pass their own error.
         */
        byeError: ServiceError = CompetitionExecutionError.MatchIsBye,
    ): App<ServiceError, CompetitionMatchWithTeams> = KIO.comprehension {

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

        checkUpdateMatchResult(setupRounds, matchId, byeError)
    }

    /**
     * Dieselbe Prüfung mit bereits geholter Turnierstruktur.
     *
     * Für den automatischen Abruf (`RaceClockerPollService`): Er beobachtet mehrere Läufe desselben
     * Wettkampfs gleichzeitig und holt [CompetitionSetupService.getSetupRoundsWithMatches] - zwei
     * Abfragen plus den ganzen Baum aus Runden, Läufen und Mannschaften - deshalb einmal je Takt und
     * Wettkampf statt einmal je Lauf. Die Sperre auf die aktuelle Runde bleibt dabei genau dieselbe
     * wie beim Knopf; sie darf der Job nicht umgehen.
     */
    fun checkUpdateMatchResult(
        setupRounds: List<CompetitionSetupRoundWithMatches>,
        matchId: UUID,
        byeError: ServiceError = CompetitionExecutionError.MatchIsBye,
    ): App<ServiceError, CompetitionMatchWithTeams> = KIO.comprehension {

        !KIO.failOn(setupRounds.flatMap { it.setupMatches.toList() }
            .find { it.id == matchId } == null) { CompetitionExecutionError.MatchNotFound }

        val currentRound = getCurrentAndNextRound(setupRounds).first
            ?: return@comprehension KIO.fail(CompetitionExecutionError.NoRoundsInSetup)

        val match = currentRound.matches.find { it.competitionSetupMatch == matchId }
            ?: return@comprehension KIO.fail(CompetitionExecutionError.MatchResultsLocked)

        // Ein Freilos mit "muss gefahren werden" nimmt Ergebnisse an wie jeder Lauf - die Zeit
        // wird genommen (und "außer Konkurrenz" gezeigt), nur das Weiterkommen hängt nicht an ihr.
        !KIO.failOn(!currentRound.required && match.teams.size == 1 && !match.byeMustRace) { byeError }


        KIO.ok(match)
    }

    /**
     * Setzt alle Plätze eines Laufs zurück, damit eine neue Ergebnis-Eingabe nicht auf alten
     * Werten aufsetzt.
     *
     * Rührt `activated_at` NICHT MEHR an (C1): egal ob die Ergebnisse aus der manuellen
     * Eingabe, einem Datei-Upload oder dem RaceClocker-Pull vollständig sind, der Lauf bleibt
     * aktiv, bis ein aktives Beenden ihn stempelt (`LiveDashboardService.finishMatch` bzw.
     * `EventScheduleService.finishSlot`). Vorher deaktivierte diese Funktion einen Lauf mit
     * vollständigen Ergebnissen still, ohne `finished_at` zu setzen und ohne die Kette zu ziehen -
     * genau das Loch, das C1 schließt ("Ergebnisse vollständig — wartet auf Beenden").
     */
    private fun prepareForNewPlaces(
        matchId: UUID,
        userId: UUID,
        timing: TimingAttribution?,
    ): App<Nothing, Unit> = KIO.comprehension {

        // Hält fest, wessen Zeitnahme die Ergebnisse dieses Laufs zuletzt geliefert hat - die
        // Nennung auf den öffentlichen Ergebnissen hängt daran. `activated_at`/`currently_running`
        // bleiben unberührt - siehe Erklärung oben. Geschrieben wird nur bei echter Änderung: Der
        // automatische RaceClocker-Abruf läuft im Sekundentakt durch diese Funktion, und ein
        // `updated_at` bei jedem Takt würde die „zuletzt aktualisiert"-Reihenfolge der
        // öffentlichen Ergebnisse durcheinanderbringen.
        !CompetitionMatchRepo.update(matchId) {
            if (timingProviderName != timing?.name || timingProviderUrl != timing?.url) {
                timingProviderName = timing?.name
                timingProviderUrl = timing?.url
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }
        }.orDie()

        !CompetitionMatchTeamRepo.updateManyByMatch(matchId) {
            place = null
        }.orDie()

        unit
    }

    /**
     * Hält den automatischen RaceClocker-Abruf für diesen Lauf an.
     *
     * Wer von Hand einträgt oder eine Datei hochlädt, hat das letzte Wort: Der Job setzt bei jedem
     * Takt alle Plätze des Laufs zurück und schreibt nur die Boote wieder, die im Feed ein Ergebnis
     * haben - ein Handeintrag für ein Boot, das RaceClocker nicht kennt, wäre nach spätestens einem
     * Takt weg. Freigegeben wird der Lauf in der Oberfläche ([resumeRaceClockerAutoPull]).
     *
     * Der manuelle Pull pausiert bewusst NICHT: Er ist derselbe Weg wie die Automatik, nur von Hand
     * ausgelöst, und darf sie nicht abwürgen.
     *
     * Öffentlich, weil auch der Zeitnahme-Push (`TimingOfficialTimeService.pushOfficialTimes`) ein
     * Handschreibpfad auf dieselben Felder ist und dieselbe Regel braucht.
     *
     * Pausiert wird nur dort, wo es eine Automatik gibt. Sonst sammelte jede Veranstaltung ohne
     * RaceClocker - und das sind nach der Migration erst einmal alle - an jedem von Hand
     * eingetragenen Lauf einen Vermerk ein, den die Oberfläche als „Automatischer Abruf pausiert"
     * anzeigt und der sich auf nichts bezieht. Die Prüfung steht im Repo des Jobs, damit die
     * Bedingung an genau einer Stelle formuliert ist.
     */
    fun pauseRaceClockerAutoPull(matchId: UUID): App<Nothing, Unit> = KIO.comprehension {
        val configured = !RaceClockerPollRepo.isAutoPullConfigured(matchId).orDie()
        if (!configured) return@comprehension unit

        !CompetitionMatchRepo.update(matchId) {
            if (raceclockerAutoPausedAt == null) {
                raceclockerAutoPausedAt = LocalDateTime.now()
            }
        }.orDie()

        unit
    }

    fun updateMatchResult(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
        request: UpdateCompetitionMatchResultRequest,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !CompetitionService.requireInEvent(eventId, competitionId)
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        // Erst sperren, dann lesen: Speichern zwei Fenster im selben Moment, wartet das zweite hier
        // auf den Commit des ersten und prüft seinen Stand gegen dessen Ergebnis - ohne die Sperre
        // läse es noch den alten Stand und überschriebe nach dem Commit doch.
        !CompetitionMatchRepo.lock(matchId).orDie()
        val match = !checkUpdateMatchResult(competitionId, matchId)
        // Zwei Leute am selben Ergebnis: Beruht die Eingabe auf einem Stand, der nicht mehr am
        // Lauf steht, wird nicht überschrieben (MatchResultVersion). Vor jedem Schreiben geprüft.
        !KIO.failOn(request.basedOnVersion != null && request.basedOnVersion != MatchResultVersion.of(match.teams)) {
            CompetitionExecutionError.MatchResultChanged
        }
        !pauseRaceClockerAutoPull(matchId)

        !prepareForNewPlaces(matchId, userId, timing = null)
        // Korrektur nach der Freigabe: Freigabe zurück (ADR-0122).
        !CompetitionMatchRepo.revokeResultRelease(matchId).orDie()

        val noPlaces = request.teamResults.filter { !it.failed }.any { it.place == null }

        // Validate places when provided
        if (!noPlaces) {
            val placed = request.teamResults.filter { !it.failed }

            // Ein geteilter Platz ist nur als totes Rennen erlaubt: alle Boote auf dem Platz
            // tragen dieselbe Zeit (oder alle keine). Verschiedene Zeiten sind ein Tippfehler.
            placed.groupBy { it.place!! }.forEach { (place, teams) ->
                if (teams.size > 1) {
                    val times = teams.map { team ->
                        team.timeString?.let { (!Parser.timecode(it) { task -> task.orDie() }).millis }
                    }.toSet()
                    !KIO.failOn(times.size > 1) { CompetitionExecutionError.DuplicatePlaces(place = place) }
                }
            }

            // Lückenlos im Sinne der Wettkampfwertung: Auf ein totes Rennen um Platz 1 folgt
            // Platz 3. Jeder vergebene Platz muss also gleich der Anzahl der Boote vor ihm plus 1 sein.
            val places = placed.map { it.place!! }.sorted()
            places.distinct().forEach { place ->
                val expected = places.count { it < place } + 1
                !KIO.failOn(expected != place) {
                    CompetitionExecutionError.PlacesNotContinuous(expected = expected, actual = place)
                }
            }
        }

        val calculatedPlaces: List<Pair<UUID, Timecode?>> =
            request.teamResults.filter { !it.failed }
                .map { result ->
                    result.registrationId to result.timeString?.let { timestring -> (!Parser.timecode(timestring) { it.orDie() }).withoutEmptyHours() }
                }
                .sortedBy { it.second?.millis }

        !request.teamResults.traverse { result ->
            KIO.comprehension {

                val record =
                    !CompetitionMatchTeamRepo.getByMatchAndRegistrationId(matchId, result.registrationId).orDie()
                        .onNullFail { CompetitionExecutionError.MatchTeamNotFound }
                !TimecodeRepo.delete(record.id).orDie()
                val timecode = if (!result.failed && result.timeString != null) {
                    !TimecodeRepo.create(
                        calculatedPlaces.find { (id) -> id == result.registrationId }!!.second!!.toRecord(record.id)
                    ).orDie()
                } else null

                CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, result.registrationId) {
                    this.place = if (noPlaces) {
                        (calculatedPlaces.indexOfFirst { (id, _) -> id == result.registrationId } + 1).takeIf { it > 0 }
                    } else {
                        result.place
                    }
                    this.placesCalculated = noPlaces
                    this.timecode = timecode
                    this.failed = result.failed
                    this.failedReason = result.failedReason
                    // Nur ausgewiesen, nie verrechnet: die erfasste Zeit gilt wie eingetragen.
                    // Achtung für später: sobald eine externe Zeitmessung (RaceClocker) Strafen
                    // liefert, ist sie die Quelle der Wahrheit und überschreibt diesen Wert - eine
                    // hier eingetragene Strafe geht dann verloren. Wer beide Wege erlauben will,
                    // braucht vorher eine Regel, welche Quelle gewinnt.
                    this.penaltySeconds = result.penaltySeconds
                    this.penaltyNote = result.penaltyNote
                    updatedBy = userId
                    updatedAt = LocalDateTime.now()
                }.orDie().onNullFail { CompetitionExecutionError.MatchTeamNotFound }

            }
        }

        // Ein Lauf kann beendet sein und erst mit dieser Eingabe vollständig gewertet werden -
        // dann ist das Ergebnis der letzte fehlende Baustein der Runde.
        !AutoRoundProgressionService.progressIfRoundComplete(eventId, competitionId, userId)

        // Handeingaben sind genau die Korrekturen, die sofort auf die Anzeigen sollen.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Wo dieser Lauf in RaceClocker zu finden ist: Wellenname und aufgelöstes Rennen.
     *
     * Die Auflösung ist dieselbe wie im automatischen Abruf: beide fragen
     * [RaceClockerRaceResolution] mit dem vollen Pfad, bis hinunter zur Partie. Beide Wege müssen
     * dasselbe Rennen treffen - sonst schriebe der Abruf von Hand die Ergebnisse aus einem anderen
     * Rennen als der Takt, und auffallen würde das am Renntag.
     *
     * Lässt sich keines auflösen, bleibt [RaceClockerMatchTarget.race] null: Der Knopf meldet
     * daraufhin [RaceClockerError.UrlMissing], der Datei-Weg braucht ohnehin nur den Wellennamen.
     *
     * Öffentlich, obwohl keine Route sie ruft: Der Test der beiden Wege muss genau das aufrufen
     * können, was der Endpunkt aufruft - sonst prüfte er eine im Test nachgebaute Verdrahtung.
     */
    fun raceClockerTarget(eventId: UUID, matchId: UUID): App<ServiceError, RaceClockerMatchTarget> =
        KIO.comprehension {
            val row = !CompetitionMatchRepo.getForRaceClockerPull(matchId).orDie()
                .onNullFail { CompetitionExecutionError.MatchNotFound }
            val resolution = !RaceClockerRaceResolution.forEvent(eventId)

            KIO.ok(
                RaceClockerMatchTarget(
                    waveName = row.waveName,
                    race = resolution.raceFor(row.competitionId, row.roundId, row.matchId),
                )
            )
        }

    /**
     * Der Notfallweg zum Live-Abruf: eine von RaceClocker heruntergeladene Ergebnis-xlsx auf einen
     * Lauf schreiben, wenn am Steg das Netz fehlt. Liest das „Results"-Blatt
     * ([RaceClockerResultsXls]) und reicht die Zeilen durch dieselbe Schreiblogik wie der Live-Abruf
     * ([applyRaceClockerRows]) — Zuordnung über die R2R-Kennung aus „Extra info", Platz aus den
     * Zeiten, Duplikat- und Reset-Prüfung inklusive.
     *
     * Der automatische Abruf wird dabei pausiert (wie beim Tabellen-Upload): Wer von Hand eine Datei
     * einspielt, hat das letzte Wort, sonst überschriebe der nächste Takt es wieder. Freigabe über
     * „Automatik wieder aufnehmen".
     *
     * Bewusste Grenze: Die xlsx trägt weder Startzeiten noch Zwischenzeiten, deshalb löscht dieser
     * Import einen zuvor vom Live-Abruf geschriebenen Boot-Start und dessen Runden — die Datei ist im
     * Moment des Imports die Quelle der Wahrheit.
     */
    fun importRaceClockerResultsFile(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        file: File,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val match = !checkUpdateMatchResult(competitionId, matchId, byeError = RaceClockerError.MatchIsBye)
        !pauseRaceClockerAutoPull(matchId)

        val target = !raceClockerTarget(eventId, matchId)

        val rows = when (val result = RaceClockerResultsXls.parse(file.bytes)) {
            is RaceClockerResultsXls.ParseResult.Ok -> result.rows
            RaceClockerResultsXls.ParseResult.Invalid ->
                !KIO.fail(CompetitionExecutionError.ResultUploadError.FileError)
        }

        !applyRaceClockerRows(match, matchId, target, rows, userId)

        !AutoRoundProgressionService.progressIfRoundComplete(eventId, competitionId, userId)

        // Datei-Import ist ein Ergebnis-Schreiber wie die Handeingabe.
        EventChangeMarker.bump(eventId)

        noData
    }

    fun updateMatchResultByFile(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        file: File,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val match = !checkUpdateMatchResult(competitionId, matchId)
        !pauseRaceClockerAutoPull(matchId)

        // Das Format gehört zur Veranstaltung (Zeitnahme-Tab), nicht zur einzelnen Anfrage und
        // nicht mehr zum Wettkampf: Alle Wettkämpfe einer Regatta importieren dieselben Spalten
        // (dieselbe Regel wie beim Startlisten-Export).
        val event = !EventRepo.get(eventId).orDie()
            .onNullFail { EventError.NotFound }
        val configId = !KIO.failOnNull(event.resultImportConfig) {
            MatchResultImportConfigError.NotConfigured
        }
        val config = !MatchResultImportConfigRepo.get(configId).orDie()
            .onNullFail { MatchResultImportConfigError.NotFound }

        !prepareForNewPlaces(matchId, userId, timing = TimingAttribution.of(config.attributionName, config.attributionUrl))
        // Korrektur nach der Freigabe: Freigabe zurück (ADR-0122).
        !CompetitionMatchRepo.revokeResultRelease(matchId).orDie()

        val identifierColumn = config.colTeamRegistrationId

        val iStream = file.bytes.inputStream()

        val teams = !XLS.read(iStream) {
            val place = !optionalCell(config.colTeamPlace, maybe(int))
            // The timing tooling (e.g. Webscorer) writes a no-result status (DNF / DNS / DSQ / ...) into
            // the time column in place of a finish time. A non-blank time cell that does not parse as a
            // timecode is therefore treated as the no-result reason rather than as a time.
            val timeCell = (!optionalCell(config.colTeamTime, string))?.takeIf { it.isNotBlank() }
            val timeIsValid = timeCell != null && timecodePattern.matches(timeCell)
            ParsedTeamResult(
                registrationId = !cell(identifierColumn, uuid),
                startNumber = !optionalCell(config.colTeamStartNumber, int),
                place = place,
                time = timeCell?.takeIf { timeIsValid },
                noResultReason = timeCell?.takeUnless { timeIsValid },
                // Der Tabellen-Upload trägt bewusst keine Zeitstrafen: Strafen kommen aus der
                // Zeitmessung (RaceClocker) oder werden im Ergebnis-Formular erfasst.
                penaltySeconds = null,
                penaltyNote = null,
            )
        }.mapError {
            when (it) {
                is XLSReadError.CellError.ColumnUnknown -> CompetitionExecutionError.ResultUploadError.ColumnUnknown(it.expected)
                is XLSReadError.CellError.ParseError.CellBlank -> CompetitionExecutionError.ResultUploadError.CellBlank(
                    it.row,
                    it.col
                )

                is XLSReadError.CellError.ParseError.WrongCellType -> CompetitionExecutionError.ResultUploadError.WrongCellType(
                    it.row,
                    it.col,
                    it.actual.name,
                    it.expected.name
                )

                is XLSReadError.CellError.ParseError.UnparsableStringValue -> CompetitionExecutionError.ResultUploadError.UnparsableString(
                    it.row,
                    it.col,
                    it.value
                )

                XLSReadError.FileError -> CompetitionExecutionError.ResultUploadError.FileError
                XLSReadError.NoHeaders -> CompetitionExecutionError.ResultUploadError.NoHeaders
            }
        }

        !noDuplicates(teams.mapNotNull { it.startNumber }).fold(
            onValid = { unit },
            onInvalid = {
                when (it) {
                    is ValidationResult.Invalid.Duplicates -> KIO.fail(
                        CompetitionExecutionError.ResultUploadError.Invalid.DuplicatedStartNumbers(
                            it
                        )
                    )

                    else -> KIO.fail(CompetitionExecutionError.ResultUploadError.Invalid.Unexpected(it))
                }
            }
        )

        !noDuplicates(teams.map { it.registrationId }).fold(
            onValid = { unit },
            onInvalid = {
                when (it) {
                    is ValidationResult.Invalid.Duplicates -> KIO.fail(
                        CompetitionExecutionError.ResultUploadError.Invalid.DuplicatedTeams(
                            it
                        )
                    )

                    else -> KIO.fail(CompetitionExecutionError.ResultUploadError.Invalid.Unexpected(it))
                }
            }
        )

        val places = teams.map { it.place }

        !noDuplicates(places).fold(
            onValid = { unit },
            onInvalid = {
                when (it) {
                    is ValidationResult.Invalid.Duplicates -> KIO.fail(
                        CompetitionExecutionError.ResultUploadError.Invalid.DuplicatedPlaces(
                            it
                        )
                    )

                    else -> KIO.fail(CompetitionExecutionError.ResultUploadError.Invalid.Unexpected(it))
                }
            }
        )

        !allOf(
            anyOf(
                collection(
                    oneOf(
                        Validator.select(notNull, ParsedTeamResult::place),
                        Validator.select(notNull, ParsedTeamResult::noResultReason)
                    )
                ),
                collection(
                    Validator.select(isNull, ParsedTeamResult::place)
                ),
            ),
            anyOf(
                collection(
                    oneOf(
                        Validator.select(notNull, ParsedTeamResult::time),
                        Validator.select(notNull, ParsedTeamResult::noResultReason)
                    )
                ),
                collection(
                    Validator.select(isNull, ParsedTeamResult::time)
                ),
            )
        )(teams).fold(
            onValid = { unit },
            onInvalid = {
                KIO.fail(CompetitionExecutionError.ResultUploadError.Invalid.DataInListIncomplete(it))
            }
        )

        !collection(
            oneOf(
                anyOf(
                    Validator.select(notNull, ParsedTeamResult::place),
                    Validator.select(notNull, ParsedTeamResult::time)
                ),
                Validator.select(notNull, ParsedTeamResult::noResultReason)
            )
        )(teams).fold(
            onValid = { unit },
            onInvalid = {
                KIO.fail(CompetitionExecutionError.ResultUploadError.Invalid.ResultNotFailedAndNoData(it))
            }
        )

        // TODO: disabled for now, because it helps with parallel matches (can upload results to multiple matches with the same file)
        //!KIO.failOn(teams.size != match.teams.size) { CompetitionExecutionError.ResultUploadError.WrongTeamCount(teams.size, match.teams.size) }

        // TODO: disabled for now, because it forbids upload of same results for parallel races
        /*places.filterNotNull().sorted().forEachIndexed { index, place ->
            val expected = index + 1
            !KIO.failOn(expected != place) { CompetitionExecutionError.ResultUploadError.Invalid.PlacesUncontinuous(place, expected) }
        }*/
        !applyParsedTeamResults(match, matchId, teams, userId)

        // Ein Lauf kann beendet sein und erst mit dieser Eingabe vollständig gewertet werden -
        // dann ist das Ergebnis der letzte fehlende Baustein der Runde.
        !AutoRoundProgressionService.progressIfRoundComplete(eventId, competitionId, userId)

        // Datei-Import ist ein Ergebnis-Schreiber wie die Handeingabe.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Writes externally timed results onto a match. Shared by the spreadsheet upload and the
     * RaceClocker pull; both arrive here with the same [ParsedTeamResult] shape.
     *
     * Expects [prepareForNewPlaces] to have run already.
     */
    private fun applyParsedTeamResults(
        match: CompetitionMatchWithTeams,
        matchId: UUID,
        teams: List<ParsedTeamResult>,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        // TODO: instead for now, we sort the places and give first place to smallest place in expected start numbers maintaining teams with place == null
        val validTeams =
            teams.filter { team -> match.teams.any { team.registrationId == it.competitionRegistration && !it.deregistered } }
        val (teamWithoutPlace, teamWithPlace) = validTeams.partition { it.place == null }
        val correctedTeams = teamWithoutPlace + teamWithPlace.sortedBy { it.place!! }
            .mapIndexed { idx, res -> res.copy(place = idx + 1) }


        val calculatedPlaces: List<Pair<UUID, Timecode?>> =
            correctedTeams.filter { it.noResultReason == null }
                .map { result ->
                    result.registrationId to result.time?.let { timeString -> (!Parser.timecode(timeString) { it.orDie() }) }
                }.sortedBy { it.second?.millis }

        val noPlaces = correctedTeams.filter { it.noResultReason == null }.any { it.place == null }

        // Write back the (potentially externally changed) start numbers. The stable team identifier is
        // the source of truth for matching, so we adopt whatever start numbers the external timing tooling
        // assigned.
        if (correctedTeams.isNotEmpty() && correctedTeams.all { it.startNumber != null }) {
            !writeStartNumbers(matchId, correctedTeams.associate { it.registrationId to it.startNumber!! }, userId)
        }

        correctedTeams.traverse { result ->

            KIO.comprehension {
                val registrationId = result.registrationId

                val record =
                    !CompetitionMatchTeamRepo.getByMatchAndRegistrationId(matchId, registrationId).orDie()
                        .onNullFail { CompetitionExecutionError.MatchTeamNotFound }
                !TimecodeRepo.delete(record.id).orDie()
                val timecode = if (result.time != null) {
                    !TimecodeRepo.create(
                        calculatedPlaces.find { (id) -> id == result.registrationId }!!.second!!.toRecord(record.id)
                    ).orDie()
                } else null

                // TODO: better error for frontend

                CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, registrationId) {
                    this.place = if (noPlaces) {
                        (calculatedPlaces.indexOfFirst { (id, _) -> id == result.registrationId } + 1).takeIf { it > 0 }
                    } else {
                        result.place
                    }
                    this.placesCalculated = noPlaces
                    this.failed = result.noResultReason != null
                    this.failedReason = result.noResultReason
                    this.timecode = timecode
                    // Nur ausweisen: die Zeit enthält die Strafe bereits, sie wird nicht verrechnet.
                    this.penaltySeconds = result.penaltySeconds
                    this.penaltyNote = result.penaltyNote
                    updatedBy = userId
                    updatedAt = LocalDateTime.now()
                }.orDie().onNullFail { CompetitionExecutionError.MatchTeamNotFound }
            }
        }.noDataResponse()


    }

    /**
     * Pulls the results of a single match from RaceClocker's public results feed.
     *
     * Counterpart to [updateMatchResultByFile]: same destination, but the data is fetched instead of
     * uploaded. Rows are tied to teams by an identifier that travelled out in the start list and comes
     * back in RaceClocker's "Extra info" (see [assignFeedRows]) - the bib cannot serve as the key,
     * since it is only a lane number within a match and repeats across heats.
     *
     * Nothing is written until every check has passed, so a rejected pull leaves the match untouched
     * and can simply be repeated once RaceClocker has been corrected. Das Schreiben selbst steht in
     * [applyRaceClockerRows]; hier bleibt nur das Holen. Die Trennung ist der Punkt: Der automatische
     * Abruf (`RaceClockerPollService`) holt denselben Feed einmal je Rennen für alle Läufe gemeinsam
     * und ruft dann dieselbe Anwendungslogik auf. Läge sie hier im Endpunkt, gäbe es zwei Wege,
     * Ergebnisse zu schreiben, und sie würden auseinanderlaufen.
     */
    suspend fun CallComprehensionScope.updateMatchResultFromRaceClocker(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val match = !checkUpdateMatchResult(competitionId, matchId, byeError = RaceClockerError.MatchIsBye)

        val target = !raceClockerTarget(eventId, matchId)

        // Genau ein Rennen je Lauf - lässt sich keines auflösen, gibt es nichts zu holen.
        val rawUrl = target.resultsUrl ?: return KIO.fail(RaceClockerError.UrlMissing)

        val url = !RaceClockerFeed.normalizeUrl(rawUrl)
        val rows = !RaceClockerFeed.fetch(RaceClockerFeed.feedUrl(url))

        val response = !applyRaceClockerRows(match, matchId, target, rows, userId)

        // Der manuelle Pull schreibt denselben Stand wie die Automatik — und soll ihn genauso
        // sofort auf den Anzeigen zeigen.
        EventChangeMarker.bump(eventId)

        return KIO.ok(response)
    }

    /**
     * Gibt einen pausierten Lauf wieder für den automatischen Abruf frei. Löscht zugleich den
     * letzten Fehler - was beim nächsten Takt passiert, ist die Antwort, die jetzt zählt.
     */
    fun resumeRaceClockerAutoPull(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }
        !checkUpdateMatchResult(competitionId, matchId, byeError = RaceClockerError.MatchIsBye)

        !CompetitionMatchRepo.update(matchId) {
            raceclockerAutoPausedAt = null
            raceclockerPollError = null
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        // Der Job merkt sich je Lauf den zuletzt geschriebenen Stand und schreibt nichts, solange
        // der Feed unverändert ist. Nach einer Handeingabe beschreibt dieser Merkposten nicht mehr,
        // was in der Datenbank steht - ohne das Vergessen liefe der nächste Takt in die Abkürzung,
        // die Oberfläche meldete einen gesunden Abruf, und RaceClocker übernähme den Lauf erst
        // wieder, wenn sich dort irgendwann eine Zeile ändert. Wer "Automatik wieder aufnehmen"
        // drückt, will genau das Gegenteil: den nächsten Takt voll durchlaufen sehen.
        RaceClockerPollService.forget(matchId)

        // Bewusst kein EventChangeMarker.bump: Pause-Vermerk und Fehlerspalte zeigt kein
        // öffentliches Board, und der nächste Takt bumpt selbst, sobald er wirklich schreibt.
        noData
    }

    /**
     * Schreibt einen bereits geholten RaceClocker-Feed auf einen Lauf: Zuordnung, Duplikatprüfung,
     * `started_at`, Bahnen, Zeiten und Plätze.
     *
     * Ohne HTTP und ohne `CallComprehensionScope`, damit der Hintergrund-Job sie aufrufen kann. Was
     * hier fehlschlägt, ist derselbe Fehler wie beim Knopf — der Job schreibt ihn nur in eine Spalte,
     * statt ihn zu beantworten.
     */
    fun applyRaceClockerRows(
        match: CompetitionMatchWithTeams,
        matchId: UUID,
        target: RaceClockerMatchTarget,
        rows: List<RaceClockerFeedRow>,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        // Freigabe (ADR-0122): Der Abruf läuft im Takt durch jeden Lauf und schreibt dabei auch
        // Unverändertes neu. Nur ein Ergebnis, das danach anders dasteht, ist eine Korrektur und
        // nimmt die Freigabe zurück – sonst kassierte der nächste Takt jede Freigabe wieder.
        val before = !resultFingerprint(matchId)
        val response = !applyRaceClockerRowsUnchecked(match, matchId, target, rows, userId)
        if (!resultFingerprint(matchId) != before) {
            !CompetitionMatchRepo.revokeResultRelease(matchId).orDie()
        }
        KIO.ok(response)
    }

    /** Was am Lauf als Ergebnis steht: je Boot Platz, Zeit, Ausscheidung und Strafe. */
    private fun resultFingerprint(matchId: UUID): App<Nothing, List<Any?>> = KIO.comprehension {
        val teams = !CompetitionMatchTeamRepo.getByMatch(matchId).orDie()
        val times = (!TimecodeRepo.getByIds(teams.mapNotNull { it.timecode }).orDie())
            .associate { it.id to it.time }
        KIO.ok(
            teams.sortedBy { it.id }.map {
                listOf(it.id, it.place, times[it.timecode], it.failed, it.failedReason, it.penaltySeconds, it.penaltyNote)
            }
        )
    }

    private fun applyRaceClockerRowsUnchecked(
        match: CompetitionMatchWithTeams,
        matchId: UUID,
        target: RaceClockerMatchTarget,
        rows: List<RaceClockerFeedRow>,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val teams = match.teams.filter { !it.deregistered }
        val rowsByTeam = assignFeedRows(rows, teams, target.waveName)

        if (rowsByTeam.isEmpty()) return@comprehension KIO.fail(RaceClockerError.MatchNotInFeed(target.candidateUrls, target.candidateRaceNames))

        // RaceClocker only ever inserts, it never updates: importing the same start list twice leaves
        // duplicate crews behind. Picking one of them silently would be a coin flip, so we refuse and
        // let the user clean up there.
        val duplicates = rowsByTeam.filterValues { it.size > 1 }
        if (duplicates.isNotEmpty()) {
            return@comprehension KIO.fail(
                RaceClockerError.DuplicateTeams(target.waveName, duplicates.values.map { it.first().name })
            )
        }

        // Lanes are taken from every assigned row, not just the timed ones: a heat is usually pulled
        // while boats are still on the water, and numbering only the finishers would push the rest
        // out of their lanes.
        //
        // Sie stehen deshalb vor BEIDEN Riegeln darunter - dem Reset-Zweig und dem Ergebnis-Riegel.
        // Eine Bahn hängt an der Startliste, nicht an einer Zeit: Sobald in RaceClocker umsortiert
        // wird, gilt die neue Reihenfolge, und genau davor - Lauf am Start, jede Zeile auf
        // `Not started` - will der Schiedsrichter sie auf dem Board sehen. Stand die Vergabe hinter
        // den Riegeln, kam ein Bahnentausch nie an, solange kein Boot durchs Ziel war (beobachtet am
        // 09.08.2026 an der CRF-Testregatta: der Abruf meldete still "keine Ergebnisse" und ließ die
        // Bahnen stehen). Für den Reset-Zweig gilt dasselbe: Eine zurückgesetzte Welle wird oft
        // zugleich neu sortiert, und C30 verlangt nur, dass der Reset die Bahnen nicht *löscht* -
        // aus dem Feed geschrieben sind sie bei unveränderter Reihenfolge dieselben.
        !applyLanesFromFeed(matchId, rowsByTeam.mapValues { (_, matchedRows) -> matchedRows.single() }, userId)

        // Zwischenzeiten stehen wie die Bahnen vor beiden Riegeln: Sie kommen, während die Boote
        // noch fahren, und eine in RaceClocker korrigierte Marke soll ankommen, ohne dass ein Boot
        // erst im Ziel sein muss. Je Takt werden die Runden eines Boots vollständig ersetzt.
        !applyLapsFromFeed(matchId, rowsByTeam.mapValues { (_, matchedRows) -> matchedRows.single() }, userId)

        // Neustart in RaceClocker: keine Zeile trägt mehr eine gemessene Startzeit oder ein Ergebnis.
        // Der Zeitnehmer setzt eine Welle zurück, wenn ein Start ungültig war; der Feed sagt danach,
        // dieser Lauf sei nie gefahren, und ready2race übernimmt diese Aussage - sonst stünden Zeiten
        // und Plätze des ungültigen Laufs weiter da, während RaceClocker längst neu misst.
        //
        // Die Bedingung ist bewusst dieselbe wie beim Aktivieren ([RaceClockerPollLogic.startDetected]),
        // nur andersherum gelesen: Was einen Lauf starten lässt, hält ihn auch gestartet. Ohne die
        // Startzeit im Zweig träfe der Reset den Normalfall "alle noch auf dem Wasser" - dort trägt
        // ebenfalls keine Zeile ein Ergebnis - und nähme einem laufenden Rennen die bereits
        // eingelaufenen Boote wieder weg.
        if (!RaceClockerPollLogic.startDetected(rowsByTeam.values.flatten())) {
            return@comprehension resetRaceClockerResults(matchId, rowsByTeam.keys, userId)
        }

        // Einzelne Rücknahme: Die Welle läuft weiter (Start erkannt), aber eine zugeordnete Zeile
        // hat kein verwertbares Ergebnis mehr, obwohl bei uns eines steht - der Zeitnehmer hat eine
        // versehentlich genommene Zeit in RaceClocker wieder entfernt (beobachtet am 10.08.2026).
        // Solange der Abruf läuft, ist RaceClocker die Quelle der Wahrheit - die Zeit geht mit.
        //
        // Ausgeschiedene Boote ([failed]) bleiben ausdrücklich stehen: Eine vom Schiedsrichter von
        // Hand eingetragene Ausscheidung hat im Feed nie ein Ergebnis, und genau sie schützt der
        // Riegel weiter unten seit jeher. Der Preis: Eine in RaceClocker zurückgenommene DNF-Wertung
        // muss auch bei uns von Hand zurückgenommen werden.
        val removedResults = rowsByTeam.filterValues { !it.single().hasResult }.keys
        !retractRemovedResults(matchId, removedResults, userId)

        // Crews without a usable result are skipped rather than treated as an error, so the pull can
        // be repeated as the heat progresses. "Ohne Ergebnis" heißt hier: weder Zeit noch echte
        // Ausscheidung - RaceClocker schreibt in dieselbe Spalte auch Verlaufszustände (`Not started`,
        // `In race...`), und ein solcher Text als Ausscheidungsgrund würde ein noch fahrendes Boot als
        // ausgeschieden markieren (siehe [RaceClockerFeedRow.noResultReason]). Ein bloßes
        // `result != null` reicht dafür nicht.
        //
        // Übersprungene Zeilen bleiben in der DB unangetastet: eine vom Schiedsrichter von Hand
        // eingetragene Ausscheidung darf ein Nachziehen des Laufs nicht wieder löschen.
        val withResult = rowsByTeam.mapNotNull { (registrationId, matchedRows) ->
            matchedRows.single().takeIf { it.hasResult }?.let { registrationId to it }
        }
        // Noch kein Ergebnis im Feed ist der Normalfall eines Laufs am Start und kein Fehler mehr:
        // Die Bahnen oben SIND das Ergebnis dieses Abrufs. Ein `KIO.fail` würde sie hier wieder
        // verwerfen - der Hintergrund-Job umschließt diese Funktion mit `transact()`, und der
        // Endpunkt hängt in der Transaktion von `respondComprehension`.
        if (withResult.isEmpty()) return@comprehension noData

        // Externe Zeitnahme ist Quelle der Wahrheit: die früheste von RaceClocker gemessene
        // Startzeit unter den zugeordneten Booten überschreibt started_at bedingungslos, auch wenn
        // dort schon ein manueller Stempel steht (z. B. von LiveDashboardService.markMatchStarted) -
        // gleiche Regel wie beim Penalty-Überschreiben oben.
        // Der Tag kommt NICHT vom geplanten Renntag: läuft ein Rennen an einem anderen Tag als
        // geplant, stünde der Stempel Tage daneben (siehe RaceClockerPollLogic.stampOnNearestDay -
        // dieselbe Regel wie beim vorgezogenen Stempel im Poll-Job).
        val earliestStart = RaceClockerFeedRow.earliestStart(rowsByTeam.values.flatten())
        if (earliestStart != null) {
            !CompetitionMatchRepo.update(matchId) {
                startedAt = RaceClockerPollLogic.stampOnNearestDay(earliestStart, LocalDateTime.now())
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }.orDie()
        }

        // Die Ergebnisse dieses Laufs kommen aus RaceClocker - die Nennung steht damit fest und
        // zeigt auf die Ergebnisseite des Rennens, aus dem sie geholt wurden.
        !prepareForNewPlaces(matchId, userId, timing = TimingAttribution.raceClocker(target.resultsUrl))

        val parsed = withResult.map { (registrationId, row) ->
            ParsedTeamResult(
                registrationId = registrationId,
                // Lanes were written above from the feed's list positions; leaving this null keeps
                // [applyParsedTeamResults] from renumbering them off the bib, which stays with a boat
                // when it is moved and therefore no longer describes where it starts.
                startNumber = null,
                // Places are derived from the times further down - RaceClocker's "Rank" is a list
                // position, not a finishing rank.
                place = null,
                time = row.time,
                noResultReason = row.noResultReason,
                penaltySeconds = row.penaltySeconds,
                penaltyNote = row.penaltyNote,
            )
        }

        !applyParsedTeamResults(match, matchId, parsed, userId)

        // Ein Lauf kann beendet sein und erst mit dieser Eingabe vollständig gewertet werden -
        // dann ist das Ergebnis der letzte fehlende Baustein der Runde. Weder Event- noch
        // Wettkampf-Id stehen hier als Parameter zur Verfügung - die Aufrufer sind der
        // RaceClocker-Job (`RaceClockerPollService`) und der manuelle Pull
        // (`updateMatchResultFromRaceClocker`), beide kennen nur den Lauf - deshalb die Variante,
        // die Wettkampf und Veranstaltung selbst nachschlägt.
        !AutoRoundProgressionService.progressAfterMatch(matchId, userId)

        noData
    }

    /**
     * Nimmt einem Lauf alles zurück, was aus einem gefahrenen Rennen stammt: Zeit, Platz,
     * Ausscheidung, Strafzeit und den Ist-Start.
     *
     * Angefasst werden nur die Mannschaften, deren Zeilen im Feed stehen ([registrationIds]) - ein
     * Boot, das RaceClocker gar nicht kennt, hat sein Ergebnis von Hand bekommen und geht diesen Weg
     * nichts an.
     *
     * Die Bahnen bleiben stehen: Die Zeilen stehen weiterhin im Feed, nur ohne Zeiten, und bis der
     * Zeitnehmer sie umsortiert, ist die Aufstellung des neuen Versuchs dieselbe. `activated_at`
     * bleibt ebenfalls unangetastet - ein Schiedsrichter hat den Lauf an den Start gerufen, und dass
     * die Zeitnahme neu aufsetzt, nimmt ihm diese Entscheidung nicht ab.
     */
    /**
     * Nimmt Zeiten und Plätze einzelner Boote zurück, deren Feed-Zeile kein verwertbares Ergebnis
     * mehr trägt - das Gegenstück zu [resetRaceClockerResults] für den Fall, dass nur EINE Zeit in
     * RaceClocker entfernt wurde, während die Welle weiterläuft.
     *
     * Ausgeschiedene Boote ([CompetitionMatchTeamRecord.failed]) bleiben unangetastet - eine von
     * Hand eingetragene Ausscheidung hat im Feed nie ein Ergebnis und wäre sonst bei jedem Abruf
     * wieder weg. Boote ohne gespeicherte Zeit und ohne Platz sind der Normalfall "noch auf dem
     * Wasser" und werden gar nicht erst angefasst.
     */
    private fun retractRemovedResults(
        matchId: UUID,
        registrationIds: Set<UUID>,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val now = LocalDateTime.now()

        !registrationIds.toList().traverse { registrationId ->
            KIO.comprehension {
                val record = !CompetitionMatchTeamRepo.getByMatchAndRegistrationId(matchId, registrationId).orDie()
                    .onNullFail { CompetitionExecutionError.MatchTeamNotFound }

                val hasStoredResult =
                    record.timecode != null || record.place != null || record.penaltySeconds != null
                if (record.failed == true || !hasStoredResult) return@comprehension noData

                !TimecodeRepo.delete(record.id).orDie()

                logger.info {
                    "RaceClocker hat das Ergebnis von Boot $registrationId in Lauf $matchId zurückgenommen."
                }

                !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, registrationId) {
                    place = null
                    placesCalculated = false
                    timecode = null
                    penaltySeconds = null
                    penaltyNote = null
                    updatedBy = userId
                    updatedAt = now
                }.orDie()

                noData
            }
        }

        noData
    }

    private fun resetRaceClockerResults(
        matchId: UUID,
        registrationIds: Set<UUID>,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val now = LocalDateTime.now()

        !registrationIds.toList().traverse { registrationId ->
            KIO.comprehension {
                val record = !CompetitionMatchTeamRepo.getByMatchAndRegistrationId(matchId, registrationId).orDie()
                    .onNullFail { CompetitionExecutionError.MatchTeamNotFound }

                // Der Fremdschlüssel steht auf `on delete set null`; die Spalte wird unten trotzdem
                // ausdrücklich geleert, damit hier nicht zwei Stellen dasselbe zusagen müssen.
                !TimecodeRepo.delete(record.id).orDie()

                // Ein Lauf, der laut Feed nie gefahren ist, hat auch keine Zwischenzeiten mehr.
                !CompetitionMatchTeamLapRepo.deleteByTeam(record.id!!).orDie()

                CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, registrationId) {
                    place = null
                    placesCalculated = false
                    failed = false
                    failedReason = null
                    timecode = null
                    penaltySeconds = null
                    penaltyNote = null
                    startedAt = null
                    updatedBy = userId
                    updatedAt = now
                }.orDie()
            }
        }

        !CompetitionMatchRepo.update(matchId) {
            startedAt = null
            updatedBy = userId
            updatedAt = now
        }.orDie()

        logger.info { "RaceClocker hat den Lauf $matchId zurückgesetzt - Zeiten, Plätze und Ist-Start gelöscht." }

        noData
    }

    /**
     * Writes the lanes a match currently has in RaceClocker onto its teams.
     *
     * The timekeeper swaps lanes on site, and everything attached to an entry travels with it when it
     * is moved - only the list position changes. [RaceClockerFeedRow.lanesByRow] turns those positions
     * into 1..n, and this writes them to the start numbers.
     *
     * Start numbers are negated first to avoid transient violations of the unique
     * (competition_match, start_number) index while reassigning; teams that the feed does not cover
     * keep a unique number after the highest imported one.
     */
    /**
     * Schreibt den gemessenen Start des einzelnen Boots und seine Zwischenzeiten (Split-Spalten)
     * aus dem Feed.
     *
     * Der Boot-Start trägt die "wer ist schon unterwegs?"-Anzeige beim Zeitfahren (Einzelstarts):
     * dort startet jedes Boot einzeln, und `competition_match.started_at` sagt nur, dass IRGENDWER
     * gestartet ist. Zwischenzeiten werden je Marke als kumulierte Fahrzeit seit dem gemessenen
     * Start der ZEILE gespeichert - bei Wellenstarts ist das der Wellenstart, bei Einzelstarts der
     * eigene. Läuft eine Marke über Mitternacht, korrigiert ein Tagessprung die Differenz -
     * dieselbe Datumsregel wie `RaceClockerPollLogic.stampOnNearestDay`.
     *
     * Beides wird je Takt vollständig aus dem Feed ersetzt: eine in RaceClocker zurückgenommene
     * Startzeit oder Marke verschwindet auch hier wieder.
     */
    private fun applyLapsFromFeed(
        matchId: UUID,
        rowByRegistration: Map<UUID, RaceClockerFeedRow>,
        userId: UUID,
    ): App<Nothing, Unit> = KIO.comprehension {
        val allMatchTeamRecords = !CompetitionMatchTeamRepo.getByMatch(matchId).orDie()
        val now = LocalDateTime.now()

        !allMatchTeamRecords.traverse { team ->
            KIO.comprehension {
                val row = rowByRegistration[team.competitionRegistration]
                    ?: return@comprehension KIO.unit
                val start = row.start

                val newStartedAt = start?.let { RaceClockerPollLogic.stampOnNearestDay(it, now) }
                if (team.startedAt != newStartedAt) {
                    !CompetitionMatchTeamRepo.update(team) {
                        startedAt = newStartedAt
                        updatedBy = userId
                        updatedAt = now
                    }.orDie()
                }

                // Upsert statt Löschen + Einfügen: `created_at` ist der Zeitpunkt, zu dem eine
                // Marke ZUERST da war, und genau daran hängt die Reihenfolge des Rundenbands im
                // Livestream. Beim vollständigen Ersetzen trug jede Runde den Zeitstempel des
                // letzten Takts - alle gleich, bei jedem Takt neu.
                if (start != null) {
                    val records = row.laps.mapIndexed { index, lap ->
                        var millis = java.time.Duration.between(start, lap.time).toMillis()
                        if (millis < 0) millis += java.time.Duration.ofDays(1).toMillis()
                        CompetitionMatchTeamLapRecord(
                            id = UUID.randomUUID(),
                            competitionMatchTeam = team.id!!,
                            position = index + 1,
                            name = lap.name,
                            lapMillis = millis,
                            createdAt = now,
                            createdBy = userId,
                        )
                    }
                    !CompetitionMatchTeamLapRepo.upsert(records).orDie()
                    // Was der Feed nicht mehr führt, verschwindet - eine zurückgenommene Marke
                    // bliebe sonst stehen.
                    !CompetitionMatchTeamLapRepo.deleteBeyond(team.id!!, records.map { it.position!! }).orDie()
                } else {
                    !CompetitionMatchTeamLapRepo.deleteByTeam(team.id!!).orDie()
                }

                KIO.unit
            }
        }

        KIO.unit
    }

    private fun applyLanesFromFeed(
        matchId: UUID,
        rowByRegistration: Map<UUID, RaceClockerFeedRow>,
        userId: UUID,
    ): App<Nothing, Unit> = KIO.comprehension {
        // Mit "Meldungsnummern nach Bootsnummern" fixiert ist die Startnummer die Bootsnummer, kein
        // Bahnplatz: Sie reist mit dem Boot wie die Bib in RaceClocker. Ein Umsortieren dort ändert
        // dann keine Startnummer - Listenpositionen hineinzuschreiben machte aus #7 wieder #1 und
        // jedes Leihboot "abweichend" (ADR-0111). Zeiten, Zwischenzeiten und Start laufen weiter.
        // Entschieden wird am Lauf (Stempel der Rundenanlage), nicht am aktuellen Schalter der
        // Veranstaltung: Ein Refinalisieren nach der Rundenanlage ändert die Regel bestehender Läufe
        // nicht - sonst schriebe der nächste Takt mitten im Renntag doch wieder 1..n hinein.
        if (!CompetitionMatchRepo.teamNumbersAsStartNumbers(matchId).orDie()) return@comprehension KIO.unit

        val lanes = RaceClockerFeedRow.lanesByRow(rowByRegistration)
        if (lanes.isEmpty()) return@comprehension KIO.unit

        writeStartNumbers(matchId, lanes, userId)
    }

    /**
     * Sets the start numbers of a match from [startNumberByRegistration].
     *
     * They are negated first to avoid transient violations of the unique (competition_match,
     * start_number) index while reassigning. Teams the caller does not cover (e.g. deregistered or
     * out teams) keep a unique number after the highest given one.
     */
    private fun writeStartNumbers(
        matchId: UUID,
        startNumberByRegistration: Map<UUID, Int>,
        userId: UUID,
    ): App<Nothing, Unit> = KIO.comprehension {
        val allMatchTeamRecords = !CompetitionMatchTeamRepo.getByMatch(matchId).orDie()

        !allMatchTeamRecords.traverse { team ->
            CompetitionMatchTeamRepo.update(team) {
                startNumber = team.startNumber * -1
            }.orDie()
        }

        var fallbackStartNumber = startNumberByRegistration.values.maxOrNull() ?: 0
        !allMatchTeamRecords.sortedBy { it.startNumber }.traverse { team ->
            val newStartNumber = startNumberByRegistration[team.competitionRegistration]
                ?: (++fallbackStartNumber)
            CompetitionMatchTeamRepo.update(team) {
                startNumber = newStartNumber
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }.orDie()
        }

        KIO.unit
    }

    /**
     * Delegiert an [RaceClockerAssignmentLogic.assignFeedRows] - reine, ohne Datenbank testbare Logik,
     * extrahiert nach dem Muster von AthleteBoardLogic/EventScheduleLogic.
     */
    private fun assignFeedRows(
        rows: List<RaceClockerFeedRow>,
        teams: List<CompetitionMatchTeamWithRegistration>,
        waveName: String?,
    ): Map<UUID, List<RaceClockerFeedRow>> = RaceClockerAssignmentLogic.assignFeedRows(rows, teams, waveName)

    /**
     * Welche Feed-Zeilen zu diesem Lauf gehören - flach, ohne Zuordnung zur Mannschaft. Der
     * automatische Abruf braucht das vor dem Schreiben: um zu erkennen, ob die Welle überhaupt im
     * Feed steht, ob sie gestartet ist und ob sich seit dem letzten Takt etwas geändert hat.
     */
    fun assignedRowsFor(
        rows: List<RaceClockerFeedRow>,
        teams: List<CompetitionMatchTeamWithRegistration>,
        waveName: String?,
    ): List<RaceClockerFeedRow> = assignFeedRows(rows, teams, waveName).values.flatten()

    /**
     * Der „Läuft"-Klick des Regattabüros: hält den Ist-Start fest, identisch zu
     * `LiveDashboardService.markMatchStarted` (idempotent, aktiviert nebenbei). Er liegt zusätzlich
     * auf der Durchführungs-Route, weil der Ist-Start keine Schiedsrichter-Exklusivität ist —
     * das Büro stellt denselben Sachverhalt fest, nur von seinem Arbeitsplatz aus.
     */
    fun markMatchStarted(
        eventId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }
        !CompetitionMatchGuards.requireMatchOfEvent(eventId, matchId) { CompetitionExecutionError.MatchNotFound }
        // „Läuft" auf einem beendeten Lauf setzte activated_at und holte ihn als RUNNING zurück.
        !CompetitionMatchGuards.requireMatchNotFinished(matchId) { CompetitionExecutionError.MatchAlreadyFinished }

        !CompetitionMatchRepo.update(matchId) {
            if (startedAt == null) {
                startedAt = LocalDateTime.now()
            }
            if (activatedAt == null) {
                activatedAt = LocalDateTime.now()
            }
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        // „Läuft" soll sofort auf den Anzeigen stehen, nicht erst nach Ablauf der Cache-TTL.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Beendet den Lauf von der Durchführungsseite aus — in JEDEM chainProgressionMode, genau wie
     * der Zeitplan-Weg
     * ([de.lambda9.ready2race.backend.app.eventSchedule.boundary.EventScheduleService.finishSlot]).
     *
     * Das Beenden des Schiedsrichter-Dashboards ist im REGATTABUERO-Modus gesperrt
     * ([LiveDashboardService.finishMatch]) — die Durchführungsseite ist aber gerade das Werkzeug
     * des Regattabüros, und der Hinweistext der Einstellung verspricht ihm das Eingreifen
     * unabhängig vom Modus. Bis zum 12.08.2026 hatte diese Seite gar keinen eigenen Beenden-Weg
     * (Nutzer-Feedback aus dem Veranstaltungs-Modus): Ohne verknüpften Zeitplan-Slot blieb nur
     * das Dashboard, und das lehnt im REGATTABUERO-Modus ab. Kette, offene Ergebnisse und
     * Change-Marker übernimmt der gemeinsame Trichter
     * [LiveDashboardService.finishMatchInternal].
     */
    fun finishMatch(
        eventId: UUID,
        matchId: UUID,
        userId: UUID,
        openResults: OpenResultHandling? = null,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }
        !CompetitionMatchRepo.exists(matchId).orDie().onNullFail { CompetitionExecutionError.MatchNotFound }

        val mode = !EventRepo.getChainProgressionMode(eventId).orDie()
        !LiveDashboardService.finishMatchInternal(eventId, matchId, userId, openResults, mode)

        noData
    }

    /**
     * Nimmt das Beenden eines Laufs zurück (`finished_at` weg) — der Weg zurück aus einem
     * versehentlichen Beenden-Klick, auch für ein versehentlich quittiertes Freilos.
     *
     * Erlaubt nur in der jüngsten Runde: dieselbe Sperre wie bei Ergebniskorrekturen. Ist aus dem
     * Beenden bereits eine Folgerunde entstanden, muss die wie bei jeder Korrektur zuerst gelöscht
     * werden — die Rücknahme rollt bewusst nichts davon zurück, sie nimmt nur den Stempel.
     * Aktivierung und Ist-Start bleiben ebenfalls stehen: Was tatsächlich passiert ist, bleibt
     * festgehalten; der Lauf kehrt in den Zustand „läuft/wartet auf Beenden" zurück.
     */
    fun reopenMatch(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        !KIO.failOn(setupRounds.flatMap { it.setupMatches.toList() }.none { it.id == matchId }) {
            CompetitionExecutionError.MatchNotFound
        }

        // Nicht checkUpdateMatchResult: Das würde Freilose abweisen, und gerade deren Quittierung
        // soll rücknehmbar sein. Die Rundensperre selbst ist dieselbe.
        val currentRound = getCurrentAndNextRound(setupRounds).first
            ?: return@comprehension KIO.fail(CompetitionExecutionError.NoRoundsInSetup)
        val match = currentRound.matches.find { it.competitionSetupMatch == matchId }
            ?: return@comprehension KIO.fail(CompetitionExecutionError.MatchResultsLocked)

        !KIO.failOn(match.finishedAt == null) { CompetitionExecutionError.MatchNotFinished }

        !CompetitionMatchRepo.update(matchId) {
            finishedAt = null
            // Nicht mehr beendet, also auch nicht mehr freigegeben (ADR-0122).
            resultReleasedAt = null
            resultReleasedBy = null
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        logger.info { "Beenden von Lauf $matchId zurückgenommen." }

        // Der Lauf wandert auf den Anzeigen aus den Ergebnissen zurück.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Setzt einen einzelnen Lauf in den Zustand „nie gefahren" zurück, ohne seine Zeilen zu
     * löschen - die Alternative zum Löschen der ganzen Runde, wenn nur EIN Lauf neu gefahren
     * werden muss.
     *
     * Der Punkt ist der Erhalt der UUIDs: `deleteCurrentRound` legt beim Neuerstellen neue
     * `competition_match_team`-Zeilen an, und deren Kennungen stecken in RaceClocker-Extra-infos,
     * exportierten Startlisten und allen Verweisen darauf. Dieser Weg behält die Zeilen und leert
     * nur, was aus dem gefahrenen Rennen stammt.
     *
     * Geleert wird der Ausführungszustand:
     * - `competition_match`: `activated_at`, `started_at`, `finished_at` und
     *   `raceclocker_poll_error`. `raceclocker_auto_paused_at` wird dagegen GESETZT statt geleert
     *   - der Reset pausiert den automatischen Abruf (Begründung unten am Update).
     *   `raceclocker_polled_at` bleibt: es beschreibt den Job, nicht den Lauf.
     * - `competition_match_team`: Platz, Ausscheidung ([CompetitionMatchTeamRecord.failed] samt
     *   Grund), Zeit (Timecode-Zeile wird gelöscht), Strafzeit, Boot-Start und alle Rundenzeiten -
     *   genau die Felder, die [updateMatchResult] und [applyParsedTeamResults] schreiben.
     *
     * Stehen bleibt die Struktur: Aufstellung, Bahnen (`start_number`), geplante Startzeit und
     * `pairings_recalculated_at`. Auch [CompetitionMatchTeamRecord.out] bleibt - es markiert das
     * Ausscheiden aus einer FRÜHEREN Runde (gesetzt bei der Rundenerzeugung aus
     * `deregistered || out || failed` der Vorrunde), ist also kein Ergebnis dieses Laufs.
     *
     * Erlaubt nur, solange die Folgerunde noch keine erzeugten Läufe hat - dieselbe Stromrichtung
     * wie [deleteCurrentRound]. Danach hat das Ergebnis die nächste Runde gesät, und der Weg führt
     * wie bei jeder Korrektur über das Löschen der Folgerunde ([ResetBlockedByNextRound]).
     *
     * Bewusst ohne [checkUpdateMatchResult]: Das würde Freilose abweisen (wie bei [reopenMatch]),
     * und auch ein versehentlich quittiertes Freilos soll sich zurücksetzen lassen.
     */
    fun resetMatch(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        !KIO.failOn(setupRounds.flatMap { it.setupMatches.toList() }.none { it.id == matchId }) {
            CompetitionExecutionError.MatchNotFound
        }

        val currentRound = getCurrentAndNextRound(setupRounds).first
            ?: return@comprehension KIO.fail(CompetitionExecutionError.NoRoundsInSetup)
        currentRound.matches.find { it.competitionSetupMatch == matchId }
            ?: return@comprehension KIO.fail(CompetitionExecutionError.ResetBlockedByNextRound)

        val now = LocalDateTime.now()
        val teams = !CompetitionMatchTeamRepo.getByMatch(matchId).orDie()

        !teams.traverse { team ->
            KIO.comprehension {
                // Der Fremdschlüssel steht auf `on delete set null`; die Spalte wird unten trotzdem
                // ausdrücklich geleert - dasselbe Muster wie in [resetRaceClockerResults].
                !TimecodeRepo.delete(team.id).orDie()
                // BEWUSST ohne Gegenmittel im Timing-Modul: Bei INTERN gezeiteten Veranstaltungen
                // schreibt [TimingSplitService] die hier gelöschten Zwischenzeiten aus den Marken
                // wieder her, sobald die nächste Neuberechnung läuft. Das ist gewollt, nicht
                // übersehen. "Lauf zurücksetzen" räumt das ERGEBNIS ab, nicht die MESSUNG - die
                // Marken bleiben aktiv und zugeordnet, und sie sind die Wahrheit. Wer die Messung
                // verwerfen will, nimmt den Versuch zurück ([TimingService.retractMatchAttempt]);
                // genau der fasst das Timing-Modul an. Wer nur die Wertung aufräumt, soll die
                // gemessenen Zwischenzeiten behalten. (Für RaceClocker liegt der Fall anders -
                // dort ist der Feed die Quelle, deshalb das Pausieren weiter unten.)
                !CompetitionMatchTeamLapRepo.deleteByTeam(team.id).orDie()

                !CompetitionMatchTeamRepo.update(team) {
                    place = null
                    placesCalculated = false
                    failed = false
                    failedReason = null
                    timecode = null
                    penaltySeconds = null
                    penaltyNote = null
                    startedAt = null
                    updatedBy = userId
                    updatedAt = now
                }.orDie()

                unit
            }
        }

        !CompetitionMatchRepo.update(matchId) {
            activatedAt = null
            startedAt = null
            finishedAt = null
            // Ohne Ergebnis keine Freigabe (ADR-0122).
            resultReleasedAt = null
            resultReleasedBy = null
            // Der Fehlstart gehört zum Start, der hier zurückgenommen wird.
            falseStartAt = null
            // Ein zurückgesetzter Lauf muss wieder gefahren werden können - genau das ist der Fall
            // nach einem Einspruch (Streit → Reset → Wiederholung). Bliebe die Klärung stehen,
            // leitete der Lauf ohne finished_at dauerhaft CLARIFICATION ab, und `ScheduleChain`
            // zählte ihn für immer als erledigt: die Kette riefe ihn nie wieder an den Start.
            clarificationSince = null
            clarificationReason = null
            // GESETZT statt geleert: Solange RaceClocker den alten Stand noch führt, würde der
            // nächste Poll-Takt die soeben gelöschten Ergebnisse sofort wieder einspielen - der
            // Reset höbe sich selbst auf (Nutzer-Beobachtung 12.08.2026). Die Kette ist dieselbe
            // wie beim Deaktivieren eines Laufs (der Takt überspringt markiert-pausierte Läufe):
            // Reset → Abruf pausiert → Schiedsrichter räumt den Lauf in RaceClocker auf →
            // bewusstes Fortsetzen über den bestehenden Knopf ([resumeRaceClockerAutoPull]).
            raceclockerAutoPausedAt = now
            raceclockerPollError = null
            updatedBy = userId
            updatedAt = now
        }.orDie()

        // Der Job merkt sich je Lauf den zuletzt geschriebenen Stand und schreibt nichts, solange
        // der Feed unverändert ist. Nach dem Reset beschreibt dieser Merkposten nicht mehr, was in
        // der Datenbank steht - ohne das Vergessen bliebe der Lauf NACH dem bewussten Fortsetzen
        // leer, bis sich in RaceClocker irgendwann eine Zeile ändert (gleiche Falle wie bei
        // [resumeRaceClockerAutoPull]). Vor dem Fortsetzen greift es nicht: pausierte Läufe
        // erreicht der Job gar nicht erst.
        RaceClockerPollService.forget(matchId)

        logger.info { "Lauf $matchId zurückgesetzt - Ausführungszustand geleert, Aufstellung und Kennungen bleiben." }

        // Zeiten und Zustand des Laufs verschwinden von den Anzeigen.
        EventChangeMarker.bump(eventId)

        noData
    }

    fun updateMatchActivation(
        matchId: UUID,
        userId: UUID,
        request: UpdateCompetitionMatchActivationRequest,
        eventId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        !CompetitionMatchGuards.requireMatchOfEvent(eventId, matchId) { CompetitionExecutionError.MatchNotFound }
        // Ein veralteter Zeitplan- oder Durchführungs-Tab genügte, um einen beendeten Lauf als
        // „In Vorbereitung" zurückzuholen. Zurücknehmen bleibt erlaubt: es ändert an einem
        // beendeten Lauf nichts Sichtbares.
        if (request.activated) {
            !CompetitionMatchGuards.requireMatchNotFinished(matchId) { CompetitionExecutionError.MatchAlreadyFinished }
        }

        !setMatchActivation(matchId, request.activated, userId)

        // setMatchActivation selbst kennt die Veranstaltung nicht — beide Aufrufer (hier und
        // LiveDashboardService.setMatchActivated) bumpen deshalb selbst.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Ruft einen Lauf an den Start oder nimmt das zurück — die eine Stelle für beide Wege dorthin
     * (Durchführungs-Tab über [updateMatchActivation], Schiedsrichter-Dashboard über
     * `LiveDashboardService.setMatchActivated`, dazu die Legacy-Aktivierung nach dem Beenden).
     *
     * Aktivieren setzt ausschließlich `activated_at`: Der Klick stellt fest, dass der Lauf
     * drankommt, nicht dass er fährt. Der Ist-Start kommt aus der Zeitnahme oder aus
     * `LiveDashboardService.markMatchStarted`. Ein erneutes Aktivieren rückt den Zeitpunkt nicht
     * vor — "seit wann steht der Lauf am Start" soll nicht bei jedem Klick neu beginnen.
     *
     * Deaktivieren nimmt beides zurück und pausiert zugleich den automatischen RaceClocker-Abruf.
     * Ohne die Pause wäre die Rücknahme wirkungslos: Der Lauf steht im Beobachtungsfenster, der Job
     * findet die Startzeit im Feed und aktiviert ihn im nächsten Takt wieder — spätestens nach 60
     * Sekunden. Freigegeben wird er über denselben Weg wie ein von Hand eingetragener Lauf
     * ([resumeRaceClockerAutoPull]).
     *
     * Die Funktion steht hier und nicht im Live-Dashboard, weil dieser Service ohnehin die
     * Schreibpfade auf `competition_match` hält (Ergebnisse, Pause, Freigabe) und
     * [pauseRaceClockerAutoPull] samt seiner Bedingung schon hier liegt; das Dashboard importiert
     * ihn längst. Die Alternative — die Logik im Dashboard und von hier aus aufrufen — hätte die
     * Abhängigkeit nur umgedreht und die Pause von ihrer Bedingung getrennt.
     *
     * Beenden geht bewusst NICHT über diesen Weg: Dort fällt zwar auch die Aktivierung, aber der
     * Ist-Start bleibt stehen (er ist eine Tatsache) und pausiert werden darf nichts.
     *
     * Eine laufende Klärung überlebt das Deaktivieren ausdrücklich - anders als beim Zurücksetzen
     * ([resetMatch]), das den ganzen Ausführungsstand räumt. Deaktivieren nimmt nur den Ruf an den
     * Start zurück; der Einspruch ist davon unberührt und wird über seinen eigenen Knopf beendet.
     * Der Lauf bleibt dabei erreichbar: ohne `finished_at` leitet er weiter CLARIFICATION ab und
     * steht damit im Klärungs-Abschnitt des Dashboards mit „Klärung aufheben".
     */
    fun setMatchActivation(matchId: UUID, activated: Boolean, userId: UUID): App<Nothing, Unit> =
        KIO.comprehension {
            val now = LocalDateTime.now()
            !CompetitionMatchRepo.update(matchId) {
                if (activated) {
                    if (activatedAt == null) {
                        activatedAt = now
                    }
                } else {
                    activatedAt = null
                    startedAt = null
                    // Ohne Start kein Fehlstart: der Stempel gehört zum zurückgenommenen Start.
                    falseStartAt = null
                }
                updatedBy = userId
                updatedAt = now
            }.orDie()

            if (!activated) {
                !pauseRaceClockerAutoPull(matchId)

                // Ohne das Vergessen des Merkpostens überspränge der nächste Takt die Änderung: Der
                // Job hält je Lauf den zuletzt geschriebenen Stand, und der beschreibt nach der
                // Rücknahme nicht mehr, was in der Datenbank steht.
                RaceClockerPollService.forget(matchId)
            }

            unit
        }

    fun deleteCurrentRound(
        competitionId: UUID,
        eventId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !CompetitionService.requireInEvent(eventId, competitionId)
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

        val currentRound = getCurrentAndNextRound(setupRounds).first
            ?: return@comprehension KIO.fail(CompetitionExecutionError.NoRoundsInSetup)

        !SubstitutionRepo.deleteBySetupRoundId(currentRound.setupRoundId).orDie()

        val matchIds = currentRound.matches.map { it.competitionSetupMatch }

        val deleted = !CompetitionMatchRepo.delete(matchIds).orDie()

        !CompetitionMatchTeamRepo.deleteTimecodesByMatchIds(matchIds).orDie()

        if (deleted < 1) {
            KIO.fail(CompetitionExecutionError.RoundNotFound)
        } else {
            // Die gelöschten Läufe verschwinden aus „nächste Läufe" der Anzeigen …
            EventChangeMarker.bump(eventId)
            // … und aus der Posten-Startliste. Ein Board, das eine gelöschte Runde weiter anzeigt,
            // ist gefährlicher als eines, dem ein neuer Lauf fehlt: der Startposten ruft sonst
            // Boote auf, die es nicht mehr gibt.
            TimingMatchService.broadcastMatchesChanged(eventId)
            noData
        }
    }


    fun getCurrentAndNextRound(
        rounds: List<CompetitionSetupRoundWithMatches>
    ): Pair<CompetitionSetupRoundWithMatches?, CompetitionSetupRoundWithMatches?> {
        val finalRound = rounds.find { it.nextRound == null }
        var currentRound = finalRound
        for (i in rounds) {
            if (currentRound?.matches?.isEmpty() == true) {
                currentRound = rounds.find { it.nextRound == currentRound?.setupRoundId }
            }
        }

        val nextRound = if (currentRound == null) {
            rounds.find { r1 -> rounds.find { r2 -> r1.setupRoundId == r2.nextRound } == null }
        } else {
            rounds.find { it.setupRoundId == currentRound.nextRound }
        }

        return currentRound to nextRound
    }

    internal fun getSeedingList(
        currentRoundTeams: List<Int?>,
        maxTeamsNeeded: Int
    ): List<List<Int>> {
        val currentRoundHighestTeamCount =
            getHighestTeamCount(currentRoundTeams, maxTeamsNeeded)


        val currentRoundSeedings = currentRoundTeams.map { mutableListOf<Int>() }

        var seedingsTaken = 0
        for (i in 0..<currentRoundHighestTeamCount) {
            fun addToList(index: Int) {
                if ((currentRoundTeams[index]
                        ?: 0) > currentRoundSeedings[index].size || (currentRoundTeams[index] == null && seedingsTaken < maxTeamsNeeded)
                ) {
                    seedingsTaken++
                    currentRoundSeedings[index].add(seedingsTaken)
                }
            }

            if (i % 2 == 0) {
                for (s in currentRoundTeams.indices) addToList(s)
            } else {
                for (s in currentRoundTeams.size - 1 downTo 0) addToList(s)
            }
        }

        return currentRoundSeedings
    }

    /**
     * Liefert die Seeding-Liste, mit der [computeCompetitionPlaces] aus dem Platz im Lauf das
     * Rundenergebnis ("roundOutcome") macht — oder `null`, wenn die Platzvergabe der Runde ohne
     * Seeding auskommt.
     *
     * Nur ASCENDING und CUSTOM lesen die Liste; EQUAL vergibt allen einen festen Platz. Die
     * Bedingung an der Aufrufstelle war zuvor mit `!=` und `||` formuliert und damit immer wahr —
     * die Liste wurde also auch für EQUAL berechnet, dort aber nie ausgewertet. Das Ergebnis
     * ändert sich durch die Korrektur nicht, es wird nur nicht mehr unnötig gerechnet.
     *
     * ### Wie weit muss die Liste reichen?
     *
     * Beim Aufbau einer Folgerunde beantwortet [getSeedingList] die Frage "wer kommt weiter": dort
     * reicht [seedsForNextRound], die Zahl der Plätze in der Folgerunde. Bei der Platzvergabe ist
     * die Frage eine andere — hier geht es um alle Boote der Runde, gerade um die, die **nicht**
     * weiterkommen. Die Liste muss deshalb jeden Starter erreichen, also mindestens
     * [teamsInThisRound] Einträge hergeben.
     *
     * Das deckt sich mit dem Setup: die Platztabelle für CUSTOM wird im Frontend über die
     * Rundenergebnisse `1..thisRoundTeams` aufgespannt (`getNewPlaces` in `common.ts`), abzüglich
     * derer, die in die Folgerunde einziehen. Ohne Folgerunde ist dort der Platz schlicht das
     * Rundenergebnis — also die Reihenfolge im Lauf.
     *
     * Ein größeres Maximum verschiebt keine bestehende Zuordnung: die Verteilung läuft in fester
     * Schlangenreihenfolge und bricht nur früher ab. Alle Rundenergebnisse bis
     * [seedsForNextRound] landen daher an genau derselben Stelle wie bisher, es kommen nur die
     * Plätze dahinter neu dazu — "hinter allen Aufsteigern, in der Reihenfolge des Laufs".
     *
     * ### Was das repariert
     *
     * Beide bisherigen IndexOutOfBoundsExceptions beim Zugriff
     * `seedingList[matchIndex][realPlace - 1]` betrafen Massenfelder (`teams IS NULL`), weil nur
     * für sie das Maximum überhaupt begrenzend wirkt (siehe [getHighestTeamCount] und die
     * `null`-Bedingung in [getSeedingList]):
     * - **Letzte Runde**: keine Folgerunde, [seedsForNextRound] `= 0` — die Liste blieb leer
     *   (`[[]]`), obwohl im Massenfeld-Finale alle Boote einen Platz brauchen.
     * - **Qualifikation mit Nicht-Aufsteigern**: Zeitfahren als Massenfeld mit sechs Booten und
     *   vier Halbfinalplätzen ergab `[[1, 2, 3, 4]]` — die Boote auf Platz 5 und 6 fielen heraus.
     *
     * Bei fest gesetzten Bootszahlen ändert sich nichts, dort war die Liste schon immer so lang
     * wie der Lauf Boote hat. Ein Finale A/B behält damit seine Schlangenverteilung.
     */
    internal fun getPlacesSeedingList(
        placesOption: String,
        currentRoundTeams: List<Int?>,
        seedsForNextRound: Int,
        teamsInThisRound: Int,
    ): List<List<Int>>? =
        if (placesOption == CompetitionSetupPlacesOption.ASCENDING.name ||
            placesOption == CompetitionSetupPlacesOption.CUSTOM.name
        ) {
            getSeedingList(
                currentRoundTeams = currentRoundTeams,
                maxTeamsNeeded = maxOf(seedsForNextRound, teamsInThisRound),
            )
        } else null

    /**
     * Das Rundenergebnis ("roundOutcome") eines Bootes, das im Lauf [matchIndex] auf [realPlace]
     * gekommen ist.
     *
     * Die Seeding-Liste verteilt die Rundenergebnisse rechnerisch gleichmäßig auf die Läufe. Ist
     * ein Lauf tatsächlich voller als die Rechnung hergibt — mehrere Massenfelder in einer Runde
     * teilen sich das Feld, ohne dass im Setup steht, wie —, reicht sie nicht bis zu diesem Platz.
     * Dann gilt dieselbe Regel wie für die Nicht-Aufsteiger: hinter allen verteilten Ergebnissen,
     * in der Reihenfolge des Laufs. So bleibt die Platzvergabe auch dann auskunftsfähig, statt den
     * Abruf der ganzen Veranstaltung (Platzierungen, Urkunden) scheitern zu lassen.
     */
    internal fun getRoundOutcome(
        seedingList: List<List<Int>>,
        matchIndex: Int,
        realPlace: Int,
    ): Int {
        val seedingsOfMatch = seedingList.getOrNull(matchIndex) ?: emptyList()

        return seedingsOfMatch.getOrNull(realPlace - 1)
            ?: ((seedingList.flatten().maxOrNull() ?: 0) + realPlace - seedingsOfMatch.size)
    }

    private fun getHighestTeamCount(
        teams: List<Int?>,
        maxTeamsNeeded: Int
    ): Int {
        val highestDefinedTeamCount = teams.maxByOrNull { it ?: 0 } ?: 0

        val teamsForEachUndefinedTeams = if (teams.any { it == null }) {
            maxTeamsNeeded - teams.filterNotNull().sum() / teams.filter { it == null }.size
        } else 0

        return if (highestDefinedTeamCount > teamsForEachUndefinedTeams) {
            highestDefinedTeamCount
        } else {
            teamsForEachUndefinedTeams
        }
    }

    fun computeCompetitionPlaces(
        competitionId: UUID,
    ): App<ServiceError, List<TeamPlacement>> = KIO.comprehension {
        val setupRoundRecords = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

        KIO.ok(computeCompetitionPlaces(sortRounds(setupRoundRecords)))
    }

    /**
     * Dieselbe Platzvergabe, aber an bereits geladenen Runden — [setupRounds] muss durch
     * [sortRounds] gegangen sein, die Rechnung liest die Nachbarrunde über den Index.
     *
     * Es gibt sie, weil [getSetupRoundsWithMatches][CompetitionSetupService.getSetupRoundsWithMatches]
     * die teuerste Abfrage des Wettkampfbereichs ist (Runden → Läufe → Teams → Teilnehmer). Wer die
     * Runden ohnehin braucht — der Siegerehrungsbogen sucht darin den Lauf je Boot —, fuhr sie
     * sonst ein zweites Mal ein, je Wettkampf.
     */
    fun computeCompetitionPlaces(
        setupRounds: List<CompetitionSetupRoundWithMatches>,
    ): List<TeamPlacement> {

        val roundsWithTeamsToPlaces =
            setupRounds.filterIndexed { roundIdx, round -> // filters out rounds for which there was no following round created yet
                if (roundIdx < setupRounds.size - 1) {
                    setupRounds[roundIdx + 1].matches.isNotEmpty()
                } else round.matches.flatMap { it.teams }
                    .none { it.place == null && !it.deregistered && !it.out && !it.failed }
            }.mapIndexed { roundIdx, round ->

                val isLastRound = roundIdx >= setupRounds.size - 1

                val sortedRoundMatches =
                    round.matches.sortedBy { m -> round.setupMatches.first { it.id == m.competitionSetupMatch }.weighting }

                val nonAdvancingTeamsToMatchIndex = sortedRoundMatches.flatMapIndexed { matchIdx, match ->
                    match.teams.map { it to matchIdx }
                }
                    .filter { (team, _) -> // Filter out teams that will move on to the next round or have not yet a set place in the last round / are not deregistered
                        if (!isLastRound) {
                            setupRounds[roundIdx + 1].matches.toList().flatMap { m -> m.teams.toList() }
                                .find { it.competitionRegistration == team.competitionRegistration } == null
                        } else team.place != null || team.deregistered || team.out || team.failed
                    }

                val seedingList = getPlacesSeedingList(
                    placesOption = round.placesOption,
                    currentRoundTeams = round.setupMatches.sortedBy { it.weighting }.map { it.teams },
                    // 0 = keine Folgerunde, also die letzte Runde
                    seedsForNextRound = setupRounds.getOrNull(roundIdx + 1)?.setupMatches?.sumOf { it.teams ?: 0 }
                        ?: 0,
                    // Alle Startenden der Runde, auch abgemeldete/ausgeschiedene — realPlace zählt sie mit
                    teamsInThisRound = round.matches.sumOf { it.teams.size },
                )


                val teamsToPlaces = nonAdvancingTeamsToMatchIndex.map { (team, matchIndex) ->

                    val teamsInSameMatch = nonAdvancingTeamsToMatchIndex.filter { it.second == matchIndex }
                    // Place can only be null here if this team is deregistered
                    val (cancelledTeamsInSameMatch, teamsWithPlacesInSameMatch) =
                        teamsInSameMatch.partition { (t, _) -> t.deregistered || t.out || t.failed }

                    val realPlace = team.place
                        ?: (teamsWithPlacesInSameMatch.size
                            + (cancelledTeamsInSameMatch
                            .sortedBy { it.first.startNumber }
                            .map { it.first.competitionRegistration }
                            .indexOf(team.competitionRegistration))
                            + 1)


                    val teamToPlace = when (round.placesOption) {
                        CompetitionSetupPlacesOption.EQUAL.name -> {
                            val place = if (!isLastRound) {
                                setupRounds[roundIdx + 1].matches.flatMap { m -> m.teams.toList() }.size + 1 // Place is one higher than the count of participants in the next round
                            } else 1 // 1 if this is the final round
                            TeamPlacement(team, place, null, null)
                        }

                        CompetitionSetupPlacesOption.ASCENDING.name ->
                            TeamPlacement(team, getRoundOutcome(seedingList!!, matchIndex, realPlace))

                        // Jede Partie wird für sich gewertet: Finale A, B und C haben jeweils einen
                        // Ersten. Der Platz ist also der Platz IN DER PARTIE, und die Partie gehört
                        // zur Aussage dazu - ohne sie stünden mehrere „1" nebeneinander, ohne dass
                        // sich sagen ließe, woher sie kommen.
                        CompetitionSetupPlacesOption.PER_MATCH.name -> {
                            val setupMatch = round.setupMatches
                                .firstOrNull { it.id == sortedRoundMatches[matchIndex].competitionSetupMatch }
                            TeamPlacement(
                                team = team,
                                place = realPlace,
                                matchName = setupMatch?.name,
                                matchWeighting = setupMatch?.weighting,
                            )
                        }

                        else -> {
                            val roundOutcome = getRoundOutcome(seedingList!!, matchIndex, realPlace)
                            // Für ein Massenfeld lässt sich im Setup keine Platztabelle pflegen, weil die
                            // Zahl der Startenden dort erst zur Laufzeit feststeht. Fehlt der Eintrag,
                            // gilt das Rundenergebnis selbst als Platz — wie bei ASCENDING.
                            TeamPlacement(
                                team,
                                round.places.firstOrNull { it.roundOutcome == roundOutcome }?.place ?: roundOutcome,
                            )
                        }
                    }
                    teamToPlace
                }

                teamsToPlaces
            }


        return closePlaceGaps(withReasonOfElimination(setupRounds, roundsWithTeamsToPlaces.flatten()))
    }

    /**
     * Ein Boot, das in einer früheren Runde ausschied (DNF, DSQ, DNS) und in der Folgerunde nur
     * noch als `out`-Platzhalter auf einem Setzplatz steht, trägt den Grund an der Zeile der Runde
     * des Ausscheidens - der Platzhalter kennt ihn nicht. Die Platzierung liest die letzte Zeile
     * des Boots; ohne diesen Schritt stand ein disqualifiziertes Boot ohne Grund in der Liste,
     * während DNF und DNS ihren trugen (Befund N-36 vom 22.12.2026).
     */
    internal fun withReasonOfElimination(
        setupRounds: List<CompetitionSetupRoundWithMatches>,
        places: List<TeamPlacement>,
    ): List<TeamPlacement> {
        // Die Runden sind sortiert: die spätere Zeile gewinnt.
        val failedRowByRegistration = setupRounds
            .flatMap { round -> round.matches.flatMap { it.teams } }
            .filter { it.failed }
            .associateBy { it.competitionRegistration }

        return places.map { placement ->
            val team = placement.team
            if (team.out && !team.failed && !team.deregistered) {
                failedRowByRegistration[team.competitionRegistration]
                    ?.let { placement.copy(team = team.copy(failed = true, failedReason = it.failedReason)) }
                    ?: placement
            } else placement
        }
    }

    /**
     * Die eine Zählung der Plätze (ADR-0140): Ein Boot ohne Wertung - abgemeldet, ausgeschieden,
     * Platzhalter - zählt für die Plätze der anderen nicht mit. Die Rundenlogik oben rechnet mit
     * allen Booten einer Runde und vergab deshalb „Platz 5“ an das beste Boot hinter einem Finale
     * mit vier Startern, von denen eines nicht ins Ziel kam; Ergebnisliste und Platzierungsansicht
     * zählten dasselbe Boot als Viertes (Befund N-35 vom 22.12.2026).
     *
     * Gezählt wird an derselben Stelle wie überall, [RatingCategoryRanking.groupAndRank], hier über
     * das ganze Feld ohne Trennung nach Wertungskategorie: Gleichstände bleiben und reißen danach
     * eine Lücke, bei Wertung je Partie zählt jede Partie für sich. Boote ohne Wertung behalten
     * ihren rechnerischen Platz - er ordnet sie nur noch untereinander und wird nie angezeigt.
     */
    internal fun closePlaceGaps(places: List<TeamPlacement>): List<TeamPlacement> {
        val placeByTeam = RatingCategoryRanking.groupAndRank(
            items = places,
            category = { null },
            place = { it.place.takeUnless { _ -> it.unranked } },
            tieBreak = { it.team.startNumber },
            subgroup = { it.matchWeighting },
        ).flatMap { it.entries }.associate { it.item.team.id to it.categoryPlace }

        return places.map { placement -> placeByTeam[placement.team.id]?.let { placement.copy(place = it) } ?: placement }
    }

    /**
     * Ein platziertes Boot mit beiden Plätzen nebeneinander: [place] wettkampfweit aus der
     * Rundenlogik, [categoryPlace] innerhalb seiner Wertungskategorie.
     */
    data class PlaceInCategory(
        val team: CompetitionMatchTeamWithRegistration,
        val place: Int,
        val categoryPlace: Int?,
        /** Die Partie, in der der Platz gefahren wurde - nur bei Wertung je Partie gesetzt. */
        val matchName: String?,
        /** Die Setup-Reihenfolge der Partie - ordnet die Partien untereinander an. */
        val matchWeighting: Int?,
    )

    /**
     * Gliedert die Platzierungen eines Wettkampfs in Abschnitte je Wertungskategorie und zählt in
     * jedem Abschnitt neu ab 1. [computeCompetitionPlaces] selbst bleibt unberührt und liefert
     * weiter die wettkampfweite Platzierung — daran hängen die Urkunden.
     *
     * Wird je Partie gewertet, zählt jede Partie für sich: Finale A, B und C haben in jeder
     * Kategorie je einen Ersten, und der Erste aus Finale B steht hinter dem Letzten aus
     * Finale A. Beides — Anordnung und Neuzählung — erledigt `RatingCategoryRanking` über die
     * Partie-Dimension; die Anzeige stellt den Partienamen daneben.
     *
     * Abgemeldete, ausgeschiedene und disqualifizierte Boote gelten hier als ungewertet: sie haben
     * zwar einen rechnerischen Platz, aber keinen, der in einer Ergebnisliste etwas zu suchen hat.
     * Sie behalten ihren Abschnitt und stehen dort am Ende.
     */
    fun placesByRatingCategory(
        places: List<TeamPlacement>,
    ): List<RankedCategory<PlaceInCategory>> =
        RatingCategoryRanking.groupAndRank(
            items = places.map { PlaceInCategory(it.team, it.place, null, it.matchName, it.matchWeighting) },
            category = { it.team.ratingCategory },
            place = {
                if (it.team.deregistered || it.team.out || it.team.failed) null
                else it.place
            },
            tieBreak = { it.team.startNumber },
            subgroup = { it.matchWeighting },
        ).map { section ->
            section.copy(
                entries = section.entries.map { it.copy(item = it.item.copy(categoryPlace = it.categoryPlace)) }
            )
        }

    fun getCompetitionPlaces(
        eventId: UUID,
        competitionId: UUID,
        scope: Privilege.Scope?,
        // Ohne READ RESULT GLOBAL (ADR-0122): solange ein Lauf des Wettkampfs ein nicht
        // freigegebenes Ergebnis trägt, keine Platzierung – die Rundenrechnung lässt sich nicht
        // laufweise zurückhalten.
        releasedOnly: Boolean = true,
    ): App<ServiceError, ApiResponse.ListDto<CompetitionTeamPlaceDto>> = KIO.comprehension {

        !EventRepo.getScoped(eventId, scope).orDie().onNullFail { EventError.NotFound }
        // Sichtbarkeit hängt an der Veranstaltung im Pfad - ohne Bindung des Wettkampfs an sie
        // ließen sich Platzierungen einer unveröffentlichten Veranstaltung über eine
        // veröffentlichte abrufen.
        !CompetitionService.requireInEvent(eventId, competitionId)

        val unreleased = !ResultRelease.competitionHasUnreleasedResults(competitionId).orDie()
        if (releasedOnly && unreleased) {
            return@comprehension KIO.ok(ApiResponse.ListDto(emptyList()))
        }

        computeCompetitionPlaces(competitionId)
            .andThen { places ->
                // In Abschnittsreihenfolge, innerhalb des Abschnitts nach Kategorieplatz - die
                // Anzeige gruppiert die flache Liste danach wieder auf.
                placesByRatingCategory(places)
                    .flatMap { it.entries.map { entry -> entry.item } }
                    // Ohne Wertung - abgemeldet (Entscheidung vom 21.11.2026) oder mit DNF/DSQ/DNS
                    // ausgeschieden (Befund N-25 vom 21.12.2026): keine Platzzahl. Der rechnerische
                    // Platz bleibt intern für die Reihung der übrigen.
                    .traverse {
                        it.team.toCompetitionTeamPlaceDto(
                            place = it.place.takeUnless { _ -> it.team.deregistered || it.team.out || it.team.failed },
                            categoryPlace = it.categoryPlace,
                            matchName = it.matchName,
                        )
                    }
            }.map {
                ApiResponse.ListDto(
                    it
                )
            }
    }

    fun getActuallyParticipatingParticipants(
        teamParticipants: List<ParticipantForExecutionDto>,
        substitutionsForRegistration: List<SubstitutionViewRecord>,
    ): App<Nothing, List<ParticipantForExecutionDto>> =
        KIO.ok(actualLineup(teamParticipants, substitutionsForRegistration))

    /**
     * Die Aufstellung, die tatsächlich startet: die gemeldete Mannschaft nach den Ummeldungen
     * ([substitutionsForRegistration] - die der Meldung in genau dieser Runde). Die eine Ableitung
     * für jede Sicht, die Personen eines Lauf-Teams zeigt (Durchführung und alles, was auf den
     * Runden rechnet, öffentliche Live-Sicht und Ergebnis, Schiedsrichter-Dashboard, Startliste).
     */
    fun actualLineup(
        teamParticipants: List<ParticipantForExecutionDto>,
        substitutionsForRegistration: List<SubstitutionViewRecord>,
    ): List<ParticipantForExecutionDto> =
        run {
            val orderedSubs = substitutionsForRegistration.sortedBy { it.orderForRound }

            data class PersistedNamedParticipant(
                val id: UUID,
                val name: String,
            )

            val participantsStillInToRole = teamParticipants.map { p ->
                val subsRelevantForParticipant = orderedSubs.filter { sub ->
                    sub.participantIn!!.id == p.id || sub.participantOut!!.id == p.id
                }
                p to subsRelevantForParticipant
            }.filter { (participant, subs) ->
                if (subs.isEmpty()) {
                    true
                } else {
                    subs.last().participantIn!!.id == participant.id || (SubstitutionService.getSwapSubstitution(
                        subs.last(),
                        subs
                    ) != null)
                }
            }.map { (participant, subs) ->
                participant to if (subs.isEmpty()) {
                    PersistedNamedParticipant(
                        id = participant.namedParticipantId,
                        name = participant.namedParticipantName,
                    )
                } else {
                    val subNamedParticipant = if (subs.last().participantIn!!.id == participant.id) {
                        subs.last() // This is the scenario if the last sub is a sub in - it doesn't matter if that is a sub in or a swap
                    } else {
                        subs[subs.lastIndex - 1] // As checked before this is the scenario where the last sub was a swap so the namedParticipant comes from the swap substitution (second to last)
                    }
                    PersistedNamedParticipant(
                        id = subNamedParticipant.namedParticipantId!!,
                        name = subNamedParticipant.namedParticipantName!!,
                    )
                }
            }

            val subbedInParticipants = orderedSubs
                .asReversed()
                .distinctBy { it.participantIn!!.id }
                .asReversed()
                .filter { sub ->
                    val participantInId = sub.participantIn!!.id
                    // Filter subIns by participantsStillInToRole
                    if (participantsStillInToRole.none { it.first.id == participantInId }) {
                        val substitutionsRelevantForSubIn = orderedSubs.filter {
                            participantInId == it.participantOut!!.id || participantInId == it.participantIn!!.id
                        }
                        if (substitutionsRelevantForSubIn.isNotEmpty()) {
                            // If the last sub was sub.participantIn being subbed in - add it to subbedInParticipants
                            substitutionsRelevantForSubIn.last().participantIn!!.id == participantInId
                        } else {
                            false
                        }
                    } else false
                }.map {
                    it.participantInForExecution()
                }


            // NamedParticipant comes from the substitution (p.second) so it cant be mapped via the normal conversion
            val mappedParticipantsStillIn = participantsStillInToRole.map { p ->
                ParticipantForExecutionDto(
                    id = p.first.id,
                    namedParticipantId = p.second.id,
                    namedParticipantName = p.second.name,
                    firstName = p.first.firstName,
                    lastName = p.first.lastName,
                    year = p.first.year,
                    gender = p.first.gender,
                    clubId = p.first.clubId,
                    clubName = p.first.clubName,
                    competitionRegistrationId = p.first.competitionRegistrationId,
                    competitionRegistrationName = p.first.competitionRegistrationName,
                    external = p.first.external,
                    externalClubName = p.first.externalClubName,
                )
            }

            mappedParticipantsStillIn + subbedInParticipants
        }


    fun getCurrentRoundId(competitionId: UUID): App<ServiceError, UUID?> = KIO.comprehension {
        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)

        KIO.ok(getCurrentAndNextRound(setupRounds).first?.setupRoundId)
    }

    fun getStartList(
        matchId: UUID,
        startListType: StartListFileType,
        startTimeRequired: Boolean,
        // Query `showMaterial` an /startList: Boot-Spalte auch ohne Abweichung. Eine echte
        // Abweichung erscheint unabhängig davon immer - siehe StartListMaterial.kt.
        showMaterial: Boolean = false,
    ): App<ServiceError, File> = KIO.comprehension {
        val match = !CompetitionMatchRepo.getForStartList(matchId).orDie()
            .onNullFail { CompetitionExecutionError.MatchNotFound }
            .failIf({ it.teams!!.isEmpty() }) { CompetitionExecutionError.MatchTeamNotFound }
            .failIf({ startTimeRequired && it.startTime == null }) { CompetitionExecutionError.StartTimeNotSet }

        val data = !CompetitionMatchData.fromPersisted(match)

        val (bytes, extension) = when (startListType) {
            StartListFileType.PDF -> {
                val pdfTemplate = !DocumentTemplateRepo.getAssigned(DocumentType.START_LIST, match.event!!).orDie()
                    .andThenNotNull { it.toPdfTemplate() }
                buildPdf(data, pdfTemplate, forceMaterial = showMaterial) to "pdf"
            }

            StartListFileType.CSV -> {
                val target = !CompetitionMatchRepo.getStartListConfigTarget(matchId).orDie()
                    .onNullFail { CompetitionExecutionError.MatchNotFound }
                val configId = !KIO.failOnNull(target.configId) { StartListConfigError.NotConfigured }
                val config = !StartListConfigRepo.get(configId).orDie()
                    .onNullFail { StartListConfigError.NotFound }
                buildCsv(data, config, forceMaterial = showMaterial) to "csv"
            }
        }

        val fileNameDate = if (startTimeRequired) {
            data.startTime!!.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME) + "-"
        } else {
            ""
        }

        KIO.ok(
            File(
                name = "${fileNameDate}startList-${data.competition.identifier}-${data.roundName}-${data.order}${data.matchName?.let { "-$it" } ?: ""}.$extension",
                bytes = bytes,
            )
        )
    }

    fun downloadStartlist(
        eventId: UUID,
        matchId: UUID,
        type: StartListFileType,
        showMaterial: Boolean = false,
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val startListFile = !getStartList(matchId, type, startTimeRequired = true, showMaterial = showMaterial)

        KIO.ok(
            ApiResponse.File(name = startListFile.name, bytes = startListFile.bytes)
        )
    }

    /**
     * Hängt die Startlisten-Zeilen EINES Laufs an eine Sammel-CSV an - der gemeinsame Baustein von
     * [downloadRoundStartlist] (eine Runde) und [buildEventStartlists] (die ganze Veranstaltung).
     *
     * Ein Lauf ohne Mannschaften wird übersprungen (Ergebnis null) statt den Export zu reißen; ein
     * Lauf ohne geplante Startzeit reißt ihn dagegen wie beim Einzel-Export - ohne Zeit gibt es
     * keinen brauchbaren Wellennamen. Die Kopfzeile schreibt nur der erste Lauf einer Datei
     * ([writeHeader]), und auch nur, wenn das Spalten-Preset sie nicht abbestellt hat.
     */
    private fun appendMatchCsv(
        setupMatchId: UUID,
        out: ByteArrayOutputStream,
        writeHeader: Boolean,
    ): App<ServiceError, String?> = KIO.comprehension {
        val record = !CompetitionMatchRepo.getForStartList(setupMatchId).orDie()
            .onNullFail { CompetitionExecutionError.MatchNotFound }
        if (record.teams!!.isEmpty()) return@comprehension KIO.ok(null)
        !KIO.failOn(record.startTime == null) { CompetitionExecutionError.StartTimeNotSet }

        val data = !CompetitionMatchData.fromPersisted(record)

        val target = !CompetitionMatchRepo.getStartListConfigTarget(setupMatchId).orDie()
            .onNullFail { CompetitionExecutionError.MatchNotFound }
        val configId = !KIO.failOnNull(target.configId) { StartListConfigError.NotConfigured }
        val config = !StartListConfigRepo.get(configId).orDie()
            .onNullFail { StartListConfigError.NotFound }

        out.write(buildCsv(data, config, includeHeader = writeHeader && config.noHeader != true))
        KIO.ok(data.competition.identifier)
    }

    /**
     * Die Startliste einer GANZEN Runde als eine CSV - ein Schwung für den Import ins
     * Zeitnahme-System statt Lauf für Lauf. Die Wellen unterscheidet RaceClocker über die
     * Wellenname-Spalte, die jede Zeile ohnehin trägt; die Kopfzeile schreibt nur die erste
     * Partie. Bewusst nur CSV: Die PDF-Startliste ist ein Aushang je Lauf, kein Importformat.
     */
    fun downloadRoundStartlist(
        eventId: UUID,
        competitionId: UUID,
        setupRoundId: UUID,
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        val round = setupRounds.find { it.setupRoundId == setupRoundId }
            ?: return@comprehension KIO.fail(CompetitionExecutionError.RoundNotFound)

        val matches = round.matches.sortedBy { it.startTime }
        !KIO.failOn(matches.isEmpty()) { CompetitionExecutionError.MatchNotFound }

        // Freilose fahren nicht und tauchen im RaceClocker nie auf - sie gehören nicht in den
        // Sammelexport der Runde (Wunsch vom 11.08.2026). Ein einzelnes Freilos-Boot als Startliste
        // zu exportieren, hieße dem Zeitnahme-System einen Lauf anzukündigen, den es nie sieht.
        // Ausnahme "muss gefahren werden" (bye_must_race): Dieses Freilos wird gefahren und braucht
        // seine Welle im Zeitnahme-System wie jeder Lauf.
        val byeByMatch = !MatchByeService.byeByMatch(eventId, competitionId)

        val out = ByteArrayOutputStream()
        var first = true
        var identifier = ""

        !matches.traverse { m ->
            KIO.comprehension {
                val bye = byeByMatch[m.competitionSetupMatch]
                if (bye != null && !bye.mustRace) return@comprehension unit

                val appended = !appendMatchCsv(m.competitionSetupMatch, out, writeHeader = first)
                if (appended != null) {
                    identifier = appended
                    first = false
                }

                unit
            }
        }

        KIO.ok(
            ApiResponse.File(
                name = "startList-$identifier-${round.setupRoundName}.csv",
                bytes = out.toByteArray(),
            )
        )
    }

    /**
     * Der Plan des Startlisten-Sammelexports (Zeitplan-Tab): je Wettkampf die zu exportierenden
     * Läufe, ohne schon CSV zu bauen - so bleibt der Delta-Abgleich dazwischenschaltbar.
     *
     * [allRounds] = false ist der initiale Fall: je Wettkampf die ERSTE gesetzte Runde - das, was
     * vor dem ersten Start ins Zeitnahme-System importiert wird. true (Delta) nimmt alle bereits
     * gesetzten Runden; welche davon exportiert werden, entscheidet danach der Feed-Abgleich.
     *
     * [skipByes] lässt Freilose weg - außer denen mit "muss gefahren werden" (bye_must_race), die
     * IMMER exportiert werden: Sie werden gefahren und brauchen ihre Welle im Zeitnahme-System.
     *
     * [raceclockerRaceId] schränkt auf die Wettkämpfe ein, deren aufgelöstes RaceClocker-Rennen das
     * übergebene ist - für den Import Rennen für Rennen statt immer über die ganze Veranstaltung.
     * null = alle.
     */
    fun eventStartlistPlan(
        eventId: UUID,
        allRounds: Boolean,
        skipByes: Boolean,
        raceclockerRaceId: UUID? = null,
    ): App<ServiceError, List<BulkStartlistCompetition>> = KIO.comprehension {
        val competitions = !CompetitionMatchRepo.getForBulkStartlistExport(eventId).orDie()
        val byeByMatch = !MatchByeService.byeByMatch(eventId)

        val resolution = !RaceClockerRaceResolution.forEvent(eventId)

        competitions
            .map { row ->
                // Das Rennen kommt aus dem Zeitnahmeprofil-Baum. Gefragt wird hier bewusst nur die
                // WETTKAMPF-Ebene (Runde und Partie bleiben null): Der Sammelexport gruppiert je
                // Wettkampf - eine Runden- oder Partie-Zuordnung hätte in einer Wettkampf-Zeile
                // keinen Platz und bliebe in Dateiname, Delta-Abgleich und Rennen-Filter
                // unsichtbar. Wer eine Partie auf ein anderes Rennen legt, exportiert ihre
                // Startliste einzeln. Das ist eine Entscheidung, kein Versehen.
                row to resolution.raceFor(row.competitionId, null, null)
            }
            .filter { (_, race) -> raceclockerRaceId == null || race?.id == raceclockerRaceId }
            .traverse { (row, race) ->
            KIO.comprehension {
                val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(row.competitionId)
                val sorted = sortRounds(setupRounds).filter { it.matches.isNotEmpty() }
                val rounds = if (allRounds) sorted else listOfNotNull(sorted.firstOrNull())

                // Nach Startzeit sortiert: `round.matches` kommt aus einem array_agg ohne
                // Ordnung - ohne die Sortierung wäre die Reihenfolge des Plans dem Zufall der
                // Aggregation überlassen.
                val matches = rounds.flatMap { round ->
                    round.matches
                        .filter { match ->
                            val bye = byeByMatch[match.competitionSetupMatch]
                            bye == null || bye.mustRace || !skipByes
                        }
                        .map { match ->
                            BulkStartlistMatch(
                                setupMatchId = match.competitionSetupMatch,
                                startTime = match.startTime,
                                roundName = round.setupRoundName,
                                // Der Anzeigename für Vorschau und Fehlermeldungen: ein Freilos
                                // trägt seinen materialisierten Namen (V202608121300), sonst den
                                // am Setup-Lauf nachgeschlagenen.
                                matchName = match.byeName ?: round.setupMatches
                                    .find { it.id == match.competitionSetupMatch }?.name,
                                matchTeamIds = match.teams.map { it.id },
                            )
                        }
                }.sortedWith(compareBy(nullsLast()) { it.startTime })

                KIO.ok(
                    BulkStartlistCompetition(
                        competitionId = row.competitionId,
                        identifier = row.identifier,
                        shortName = row.shortName,
                        name = row.name,
                        raceUrl = race?.resultsUrl,
                        matches = matches,
                    )
                )
            }
        }
    }

    /**
     * Schränkt den Plan auf die übergebenen Läufe ein - die Schnittmenge, niemals mehr:
     * Eine mitgeschickte Id, die der Plan nicht hergibt (fremder Wettkampf, andere Veranstaltung,
     * per Freilos-/Rennen-Filter ausgeschlossen), wird stillschweigend ignoriert. Der Parameter
     * kann die Plan-Auswahl also nur VERKLEINERN, nie erweitern - sonst wäre `matchIds` ein Weg,
     * an allen Filtern (und an der Veranstaltungszugehörigkeit) vorbei zu exportieren.
     *
     * null = keine Einschränkung (der Normalfall ohne Vorschau-Abwahl).
     */
    fun restrictPlanToMatches(
        plan: List<BulkStartlistCompetition>,
        matchIds: Set<UUID>?,
    ): List<BulkStartlistCompetition> =
        if (matchIds == null) plan
        else plan.map { competition ->
            competition.copy(matches = competition.matches.filter { it.setupMatchId in matchIds })
        }

    /**
     * Der Delta-Abgleich als eigene Funktion - die EINE Stelle, die entscheidet, welche Läufe
     * „in RaceClocker fehlen": Export ([buildEventStartlists]) und Vorschau
     * ([buildEventStartlistPreview]) konsumieren sie beide, damit die Vorschau nie etwas anderes
     * verspricht, als der Export liefert.
     *
     * [feedsByUrl] == null heißt kein Delta: der Plan bleibt unangetastet. Sonst bleibt je
     * Wettkampf nur, was im Feed seines Rennens fehlt ([RaceClockerAssignmentLogic.matchInFeed]);
     * ein Wettkampf ohne angewähltes Rennen fällt komplett heraus - es gibt kein Rennen, in dem
     * seine Wellen fehlen könnten, und keins, in das sie importiert würden.
     */
    fun filterPlanAgainstFeeds(
        plan: List<BulkStartlistCompetition>,
        feedsByUrl: Map<String, List<RaceClockerFeedRow>>?,
    ): List<BulkStartlistCompetition> =
        if (feedsByUrl == null) plan
        else plan.map { competition ->
            val rows = competition.raceUrl?.let { feedsByUrl[it] }
            if (rows == null) {
                competition.copy(matches = emptyList())
            } else {
                competition.copy(
                    matches = competition.matches.filter {
                        !RaceClockerAssignmentLogic.matchInFeed(rows, it.matchTeamIds)
                    }
                )
            }
        }

    /**
     * Die Vorschau des Sammelexports: exakt die Läufe, die [buildEventStartlists] mit demselben
     * Plan und denselben Feeds exportieren würde - gleiche Bausteine ([filterPlanAgainstFeeds]),
     * keine zweite Auswahl-Logik.
     *
     * Das Flag `missingInRaceClocker` wird auch OHNE Delta-Modus korrekt berechnet, wenn Feeds
     * vorliegen - im Delta ist es trivialerweise überall true, ohne trägt es die Information,
     * welche Läufe schon drüben sind. Läufe ohne geplante Startzeit stehen mit `startTime = null`
     * in der Liste: Die Oberfläche weist sie als nicht exportierbar aus, der Export lehnt sie mit
     * [CompetitionExecutionError.StartlistMatchesWithoutStartTime] ab.
     */
    fun buildEventStartlistPreview(
        plan: List<BulkStartlistCompetition>,
        feedsByUrl: Map<String, List<RaceClockerFeedRow>>?,
        onlyMissingInRaceClocker: Boolean,
    ): List<EventStartlistPreviewMatchDto> {
        val effective = if (onlyMissingInRaceClocker) filterPlanAgainstFeeds(plan, feedsByUrl) else plan

        return effective.flatMap { competition ->
            competition.matches.map { match ->
                EventStartlistPreviewMatchDto(
                    matchId = match.setupMatchId,
                    competitionId = competition.competitionId,
                    competitionIdentifier = competition.identifier,
                    competitionShortName = competition.shortName,
                    competitionName = competition.name,
                    roundName = match.roundName,
                    matchName = match.matchName,
                    startTime = match.startTime,
                    missingInRaceClocker = competition.raceUrl
                        ?.let { feedsByUrl?.get(it) }
                        ?.let { rows -> !RaceClockerAssignmentLogic.matchInFeed(rows, match.matchTeamIds) },
                )
            }
        // Dieselbe Reihenfolge wie die große CSV: nach Startzeit über alle Wettkämpfe, Läufe ohne
        // Startzeit ans Ende - dort sammelt die Oberfläche sie ohnehin in einem eigenen Abschnitt.
        }.sortedWith(compareBy(nullsLast()) { it.startTime })
    }

    /**
     * Baut aus dem Plan die Download-Datei.
     *
     * [feedsByUrl] != null ist der Delta-Modus: je Rennen die bereits geholten Feed-Zeilen -
     * exportiert wird nur, was dort fehlt ([RaceClockerAssignmentLogic.matchInFeed]). Ein
     * Wettkampf ohne angewähltes Rennen fällt im Delta komplett heraus: Es gibt kein Rennen, in
     * dem seine Wellen fehlen könnten, und keins, in das sie importiert würden.
     *
     * Getrennt vom Holen ([downloadEventStartlists]), damit der Bau gegen Fixture-Feeds prüfbar
     * ist - dasselbe Muster wie applyRaceClockerRows gegenüber updateMatchResultFromRaceClocker.
     */
    fun buildEventStartlists(
        plan: List<BulkStartlistCompetition>,
        fileType: EventStartlistFileType,
        feedsByUrl: Map<String, List<RaceClockerFeedRow>>? = null,
        // Nur für PDF: die zugewiesene START_LIST-Vorlage der Veranstaltung - wie die Feeds vom
        // Aufrufer geholt (downloadEventStartlists), damit der Bau gegen Fixtures prüfbar bleibt.
        // null rendert die vorlagenlose Standard-Startliste, exakt wie der Einzel-Lauf-Export.
        startListTemplate: PageTemplate? = null,
        // Nur für PDF: "Amtspapier mitdrucken" - false lässt das Vorlagen-Design weg (Druck auf
        // vorgedrucktes Papier), Format und Rand der Vorlage bleiben. Mappen-Dokumente sind davon
        // unberührt, die werden IMMER unverändert übernommen.
        withBackground: Boolean = true,
        // Nur für PDF: die Regatta-Mappe in Reihenfolge - Dokumente als fertige Bytes, die
        // generierten Startlisten als Platzhalter-Teil. null = nur die generierten Startlisten
        // (das bisherige Verhalten ohne Mappe).
        bundleParts: List<StartlistBundlePart>? = null,
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        val filtered = filterPlanAgainstFeeds(plan, feedsByUrl)

        // Die effektive Mappen-Reihenfolge des PDF-Baus: ohne Mappe genau der generierte Teil.
        val parts = bundleParts ?: listOf(StartlistBundlePart.GeneratedStartlists)
        // Ist der Startlisten-Platzhalter abgewählt (Mappe ohne GeneratedStartlists), wird kein
        // Lauf gerendert - dann darf auch keiner den Export blockieren.
        val includesGenerated = fileType != EventStartlistFileType.PDF ||
            parts.any { it is StartlistBundlePart.GeneratedStartlists }

        // Startzeit-Wächter über ALLE Läufe statt Abbruch beim ersten (appendMatchCsv bliebe als
        // Rückhalt): Ein nacktes "StartTime not set" ohne Laufbezug ist am Renntag unbrauchbar
        // (HAR-Beleg 12.08.2026). Der Export blockiert weiterhin laut, statt die Läufe still
        // wegzulassen - eine unbemerkt unvollständige Startliste wäre gefährlicher als ein
        // Fehler. Wer sie bewusst weglassen will, wählt sie in der Vorschau ab (matchIds).
        // Läufe ohne Mannschaften zählen nicht: die überspringt der Bau ohnehin kommentarlos.
        val withoutStartTime = filtered.flatMap { competition ->
            competition.matches
                .filter { it.startTime == null && it.matchTeamIds.isNotEmpty() }
                .map { match ->
                    CompetitionExecutionError.StartlistMatchWithoutStartTime(
                        matchId = match.setupMatchId,
                        competitionIdentifier = competition.identifier,
                        competitionShortName = competition.shortName,
                        competitionName = competition.name,
                        roundName = match.roundName,
                        matchName = match.matchName,
                    )
                }
        // Deterministisch sortiert: Ohne Startzeit gibt der Plan keine Ordnung her (array_agg),
        // und eine Fehlermeldung, die ihre Läufe bei jedem Aufruf anders reiht, liest sich wie
        // eine andere Meldung.
        }.sortedWith(compareBy({ it.competitionIdentifier }, { it.roundName }, { it.matchName ?: "" }))
        !KIO.failOn(includesGenerated && withoutStartTime.isNotEmpty()) {
            CompetitionExecutionError.StartlistMatchesWithoutStartTime(withoutStartTime)
        }

        val fileNameDate = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss"))

        when (fileType) {
            EventStartlistFileType.CSV -> {
                // Eine große Datei: nach Startzeit über alle Wettkämpfe sortiert - die Reihenfolge,
                // in der die Wellen gefahren werden. Kopfzeile nur einmal, wie beim Runden-Export.
                val out = ByteArrayOutputStream()
                var first = true
                !filtered.flatMap { it.matches }
                    .sortedWith(compareBy(nullsLast()) { it.startTime })
                    .traverse { m ->
                        KIO.comprehension {
                            val appended = !appendMatchCsv(m.setupMatchId, out, writeHeader = first)
                            if (appended != null) first = false
                            unit
                        }
                    }

                KIO.ok(
                    ApiResponse.File(
                        name = "startLists-$fileNameDate.csv",
                        bytes = out.toByteArray(),
                    )
                )
            }

            EventStartlistFileType.ZIP -> {
                // Eine CSV je Wettkampf, Dateinamen wie beim Runden-Export. Spannt ein Wettkampf im
                // Delta mehrere Runden auf, bleibt nur die Kennung - ein Rundenname wäre gelogen.
                val zipBytes = ByteArrayOutputStream()
                val zip = ZipOutputStream(zipBytes)

                !filtered.traverse { competition ->
                    KIO.comprehension {
                        val out = ByteArrayOutputStream()
                        var first = true
                        val exportedRounds = mutableSetOf<String>()
                        !competition.matches
                            .sortedWith(compareBy(nullsLast()) { it.startTime })
                            .traverse { m ->
                                KIO.comprehension {
                                    val appended = !appendMatchCsv(m.setupMatchId, out, writeHeader = first)
                                    if (appended != null) {
                                        first = false
                                        exportedRounds += m.roundName
                                    }
                                    unit
                                }
                            }
                        // Wettkämpfe ohne exportierten Lauf (keine Runde gesetzt, alles Freilose,
                        // im Delta vollständig vorhanden) bekommen keinen leeren ZIP-Eintrag.
                        if (exportedRounds.isEmpty()) return@comprehension unit

                        val entryName = exportedRounds.singleOrNull()
                            ?.let { "startList-${competition.identifier}-$it.csv" }
                            ?: "startList-${competition.identifier}.csv"
                        zip.putNextEntry(ZipEntry(entryName))
                        zip.write(out.toByteArray())
                        zip.closeEntry()
                        unit
                    }
                }

                zip.finish()
                KIO.ok(
                    ApiResponse.File(
                        name = "startLists-$fileNameDate.zip",
                        bytes = zipBytes.toByteArray(),
                    )
                )
            }

            EventStartlistFileType.PDF -> {
                // Eine Datei für Aushang bzw. (geändertes) Meldeergebnis: die Mappen-Teile in
                // Reihenfolge - Dokumente unverändert, an der Platzhalter-Position je Lauf die
                // bekannte Einzel-Startlisten-PDF ([buildPdf], mit der zugewiesenen Vorlage), in
                // Startzeit-Reihenfolge über alle Wettkämpfe - dieselbe Reihenfolge wie die
                // große CSV. Läufe ohne Mannschaften werden wie dort kommentarlos übersprungen.
                // Bewusst NICHT "meldeergebnis" im Dateinamen: REGISTRATION_REPORT ist ein
                // eigener Dokumenttyp, der Name bliebe zweideutig.
                val merged = PDDocument()
                val merger = PDFMergerUtility()
                !parts.traverse { bundlePart ->
                    when (bundlePart) {
                        is StartlistBundlePart.Document -> KIO.comprehension {
                            // Tolerant: Ein Nicht-PDF (die Tabelle kennt keinen Content-Type)
                            // wird übersprungen statt den ganzen Export zu reißen - die
                            // Oberfläche bietet ohnehin nur .pdf-Dateien zur Mappe an und weist
                            // andere Namen im Dialog aus.
                            val partDoc = try {
                                Loader.loadPDF(bundlePart.bytes)
                            } catch (e: IOException) {
                                logger.warn {
                                    "Export-Mappe: Dokument '${bundlePart.name}' ist kein lesbares PDF und wird übersprungen."
                                }
                                null
                            }
                            if (partDoc != null) {
                                // appendDocument kopiert die Seiten in das Sammeldokument - das
                                // Teilstück kann danach zu, erst das Ganze wird gespeichert.
                                merger.appendDocument(merged, partDoc)
                                partDoc.close()
                            }
                            unit
                        }

                        StartlistBundlePart.GeneratedStartlists ->
                            filtered.flatMap { it.matches }
                                .sortedWith(compareBy(nullsLast()) { it.startTime })
                                .traverse { m ->
                                    KIO.comprehension {
                                        val record =
                                            !CompetitionMatchRepo.getForStartList(m.setupMatchId).orDie()
                                                .onNullFail { CompetitionExecutionError.MatchNotFound }
                                        if (record.teams!!.isEmpty()) return@comprehension unit

                                        val data = !CompetitionMatchData.fromPersisted(record)
                                        val part = Loader.loadPDF(
                                            buildPdf(data, startListTemplate, withBackground)
                                        )
                                        merger.appendDocument(merged, part)
                                        part.close()
                                        unit
                                    }
                                }.map { }
                    }
                }

                val out = ByteArrayOutputStream()
                merged.save(out)
                merged.close()
                KIO.ok(
                    ApiResponse.File(
                        // Mit Mappe ist die Datei mehr als Startlisten - der Name sagt das.
                        name = if (bundleParts != null) {
                            "exportBundle-$fileNameDate.pdf"
                        } else {
                            "startLists-$fileNameDate.pdf"
                        },
                        bytes = out.toByteArray(),
                    )
                )
            }
        }
    }

    /**
     * Startlisten-Sammelexport am Zeitplan-Tab: alles, was ins Zeitnahme-System importiert werden
     * muss, in einem Download - statt Wettkampf für Wettkampf über die Durchführungsseite.
     *
     * Das Holen der Feeds steht hier, der Bau in [buildEventStartlists] (Begründung dort). Im
     * Delta-Modus wird je angewähltem Rennen genau einmal geholt - dieselbe Fetch-Maschinerie wie
     * beim automatischen Abruf, samt Host-Allowlist. Ein nicht erreichbares Rennen reißt den
     * GANZEN Export mit einem strukturierten Fehler ([RaceClockerError.Unreachable]): Ein
     * Teilexport ohne Hinweis würde fehlende Wellen verschweigen, und verschwiegen fehlt am
     * Renntag genau die eine, auf die es ankommt.
     */
    suspend fun CallComprehensionScope.downloadEventStartlists(
        eventId: UUID,
        fileType: EventStartlistFileType,
        skipByes: Boolean,
        onlyMissingInRaceClocker: Boolean,
        // Nur Wettkämpfe dieses RaceClocker-Rennens (null = alle) - wirkt für Voll- UND
        // Delta-Export; im Delta wird dann auch nur noch der Feed dieses Rennens geholt.
        raceclockerRaceId: UUID? = null,
        // Schnittmenge mit dem Plan, nie mehr (Sicherheitsregel in [restrictPlanToMatches]) -
        // die Abwahl aus der Export-Vorschau. null = alles, was der Plan hergibt.
        matchIds: Set<UUID>? = null,
        // Nur für PDF: "Amtspapier mitdrucken" - false lässt das Vorlagen-Design der generierten
        // Startlisten weg (Druck auf vorgedrucktes Papier). Mappen-Dokumente bleiben unberührt.
        withBackground: Boolean = true,
        // Nur für PDF: die Export-Mappe der Veranstaltung anhängen - Dokumente und generierte
        // Startlisten in Mappen-Reihenfolge statt nur der Startlisten.
        includeBundleDocuments: Boolean = false,
        // Abgewählte Mappen-Einträge (event_export_bundle_item.id) - auch der
        // Startlisten-Platzhalter ist abwählbar. Fremde Ids treffen nichts und stören nicht.
        excludedBundleItems: Set<UUID>? = null,
    ): App<ServiceError, ApiResponse.File> {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val plan = !eventStartlistPlan(
            eventId,
            allRounds = onlyMissingInRaceClocker,
            skipByes = skipByes,
            raceclockerRaceId = raceclockerRaceId,
        )
        val restricted = restrictPlanToMatches(plan, matchIds)

        // Erst nach der Einschränkung geholt: Ein Wettkampf, dessen Läufe alle abgewählt sind,
        // braucht keinen Feed mehr - und sein nicht erreichbares Rennen soll den Export dann
        // auch nicht mehr abbrechen.
        val feeds = if (onlyMissingInRaceClocker) {
            !fetchFeedsFor(restricted)
        } else {
            null
        }

        // Nur für PDF gebraucht und deshalb nur dort geholt. Keine Zuweisung (null) ist KEIN
        // Fehler: buildPdf rendert dann die vorlagenlose Standard-Startliste - exakt das
        // Verhalten des Einzel-Lauf-Exports, der Sammelexport ist nicht strenger.
        val startListTemplate = if (fileType == EventStartlistFileType.PDF) {
            !DocumentTemplateRepo.getAssigned(DocumentType.START_LIST, eventId).orDie()
                .andThenNotNull { it.toPdfTemplate() }
        } else {
            null
        }

        // Die Mappe wird HIER aufgelöst (Bytes aus dem Dokumentenspeicher), der Bau bekommt
        // fertige Teile - dieselbe Trennung wie bei den Feeds, der Bau bleibt Fixture-prüfbar.
        val bundleParts = if (fileType == EventStartlistFileType.PDF && includeBundleDocuments) {
            !resolveBundleParts(eventId, excludedBundleItems ?: emptySet())
        } else {
            null
        }

        return buildEventStartlists(
            restricted,
            fileType,
            feeds,
            startListTemplate,
            withBackground = withBackground,
            bundleParts = bundleParts,
        )
    }

    /**
     * Löst die Export-Mappe der Veranstaltung in Bau-Teile auf: je nicht abgewähltem
     * Dokument-Eintrag die Datei-Bytes aus dem Dokumentenspeicher, an der Platzhalter-Position
     * die generierten Startlisten. Wurde die Mappe nie geöffnet (kein Platzhalter-Datensatz),
     * stehen die Startlisten am Default-Platz ganz hinten - ohne dass der Export etwas schreiben
     * müsste. Ein Dokument-Eintrag, dessen Datei fehlt, wird mit Log-Hinweis übersprungen.
     *
     * Öffentlich wie [restrictPlanToMatches]: Die Abwahl-Logik der Mappe ist damit gegen eine
     * gesäte Mappe prüfbar, ohne den HTTP-Weg zu brauchen.
     */
    fun resolveBundleParts(
        eventId: UUID,
        excludedBundleItems: Set<UUID>,
    ): App<ServiceError, List<StartlistBundlePart>> = KIO.comprehension {
        val items = !EventExportBundleItemRepo.allForEvent(eventId).orDie()
        val downloads = !EventDocumentRepo.getDownloadsByEvent(eventId).orDie()
            .map { records -> records.associateBy { it.id } }

        val parts = items
            .filter { it.id !in excludedBundleItems }
            .mapNotNull { item ->
                when (EventExportBundleItemKind.valueOf(item.kind)) {
                    EventExportBundleItemKind.GENERATED_STARTLISTS ->
                        StartlistBundlePart.GeneratedStartlists

                    EventExportBundleItemKind.DOCUMENT -> {
                        val download = downloads[item.document]
                        if (download?.data == null) {
                            logger.warn {
                                "Export-Mappe: Zu Eintrag ${item.id} fehlt die Dokumentdatei - übersprungen."
                            }
                            null
                        } else {
                            StartlistBundlePart.Document(
                                name = download.name ?: item.document.toString(),
                                bytes = download.data!!,
                            )
                        }
                    }
                }
            }

        // Kein Platzhalter-Datensatz heißt: Die Mappe wurde nie umsortiert - die Startlisten
        // stehen am Default-Platz ganz hinten. Ein VORHANDENER, aber abgewählter Platzhalter
        // fällt dagegen bewusst weg (items trägt ihn, der Filter oben hat ihn entfernt).
        val placeholderExists = items.any {
            EventExportBundleItemKind.valueOf(it.kind) == EventExportBundleItemKind.GENERATED_STARTLISTS
        }
        KIO.ok(
            if (placeholderExists) parts
            else parts + StartlistBundlePart.GeneratedStartlists
        )
    }

    /**
     * Die Vorschau zum Sammelexport: dieselben Parameter (ohne fileType - eine Datei entsteht
     * nicht), dieselbe Plan-Logik, dieselben Feeds - geliefert wird die Liste der Läufe, die der
     * Export exportieren würde, samt `missingInRaceClocker`-Flag ([buildEventStartlistPreview]).
     *
     * Die Feeds werden auch OHNE Delta-Modus geholt, sobald der (ggf. per Rennen-Filter
     * verkleinerte) Plan Wettkämpfe mit angewähltem Rennen enthält - nur so trägt das Flag auch
     * dort Information. Ein nicht erreichbares Rennen bricht die Vorschau wie den Export mit
     * [RaceClockerError.Unreachable] ab: eine Vorschau, die still so tut, als fehle alles, würde
     * denselben Schaden anrichten wie ein stiller Teilexport.
     */
    suspend fun CallComprehensionScope.previewEventStartlists(
        eventId: UUID,
        skipByes: Boolean,
        onlyMissingInRaceClocker: Boolean,
        raceclockerRaceId: UUID? = null,
    ): App<ServiceError, ApiResponse.ListDto<EventStartlistPreviewMatchDto>> {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val plan = !eventStartlistPlan(
            eventId,
            allRounds = onlyMissingInRaceClocker,
            skipByes = skipByes,
            raceclockerRaceId = raceclockerRaceId,
        )
        val feeds = !fetchFeedsFor(plan)

        return KIO.ok(
            ApiResponse.ListDto(buildEventStartlistPreview(plan, feeds, onlyMissingInRaceClocker))
        )
    }

    /**
     * Holt je angewähltem Rennen des Plans genau einmal den Feed - dieselbe Fetch-Maschinerie wie
     * der automatische Abruf, samt Host-Allowlist. Wettkämpfe ohne verbleibende Läufe werden
     * übersprungen: Für sie wird nichts verglichen, ihr Rennen muss also auch nicht erreichbar
     * sein.
     */
    private suspend fun CallComprehensionScope.fetchFeedsFor(
        plan: List<BulkStartlistCompetition>,
    ): App<ServiceError, Map<String, List<RaceClockerFeedRow>>> {
        val fetched = mutableMapOf<String, List<RaceClockerFeedRow>>()
        for (rawUrl in plan.filter { it.matches.isNotEmpty() }.mapNotNull { it.raceUrl }.distinct()) {
            val url = !RaceClockerFeed.normalizeUrl(rawUrl)
            fetched[rawUrl] = !RaceClockerFeed.fetch(RaceClockerFeed.feedUrl(url))
        }
        return KIO.ok(fetched)
    }

    /**
     * Schaltet "muss gefahren werden" an einem Freilos-Lauf um (competition_match.bye_must_race).
     *
     * Der Lauf gilt danach operativ als echtes Rennen: Startlisten-Exporte nehmen ihn mit, der
     * RaceClocker-Abruf und die Ergebniseingabe behandeln ihn normal, und Folgerunden-Automatik
     * wie Kette warten auf sein Beenden. Das Weiterkommen bleibt Freilos-Semantik - die eine
     * fahrende Mannschaft steigt unabhängig von Zeit und Platz auf. Das trägt die Auslosung
     * selbst: `createNewRound` setzt über die Plätze INNERHALB des Laufs, und in einem Lauf mit
     * genau einer fahrenden Mannschaft kann jedes Ergebnis nur Platz 1 ergeben - die gemessene
     * Zeit kann die Setzung also nicht verändern, sie läuft "außer Konkurrenz" in die Anzeige.
     *
     * Beim Einschalten wird ein bereits vergebener AUTOMATISCHER erster Platz zurückgenommen
     * (erkennbar an Platz ohne Zeit und ohne Ausscheidung): Mit gesetztem Platz wäre der Lauf für
     * Kette und Automatik schon "durch" (match_open = false), bevor er gefahren ist. Beim
     * Ausschalten wird er unter denselben Bedingungen wieder vergeben - ein Freilos der ersten
     * Runde, das durch eine Abmeldung entstand und nie einen automatischen Platz hatte, wird durch
     * das Hin- und Herschalten damit auf den Normalzustand mit automatischem Platz 1 gehoben
     * (bewusste Vereinfachung: der Unterschied ist dort nicht mehr rekonstruierbar).
     */
    fun updateByeMustRace(
        eventId: UUID,
        competitionId: UUID,
        matchId: UUID,
        userId: UUID,
        request: UpdateMatchByeMustRaceRequest,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val setupRounds = !CompetitionSetupService.getSetupRoundsWithMatches(competitionId)
        val round = setupRounds.find { r -> r.matches.any { it.competitionSetupMatch == matchId } }
            ?: return@comprehension KIO.fail(CompetitionExecutionError.MatchNotFound)
        val match = round.matches.first { it.competitionSetupMatch == matchId }

        // Nur ein Freilos kann "muss gefahren werden" - dieselbe Regel wie MatchStatusLogic.deriveBye:
        // nicht verpflichtende Runde, genau eine nicht als `out` mitgeführte Mannschaft.
        !KIO.failOn(round.required || match.teams.count { !it.out } != 1) { CompetitionExecutionError.MatchIsNoBye }

        // Ein beendeter Lauf ist entschieden - erst das Beenden zurücknehmen, dann umschalten.
        !KIO.failOn(match.finishedAt != null) { CompetitionExecutionError.MatchResultsLocked }

        val racingTeam = match.teams.single { !it.out }
        // Ein Platz ohne Zeit und ohne Ausscheidung ist der automatisch vergebene erste Platz -
        // ein gemessenes oder von Hand eingetragenes Ergebnis wird hier nie angefasst.
        val automaticPlaceOnly =
            racingTeam.timeString == null && !racingTeam.failed && racingTeam.penaltySeconds == null

        !CompetitionMatchRepo.update(matchId) {
            byeMustRace = request.mustRace
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        if (request.mustRace && racingTeam.place != null && automaticPlaceOnly) {
            !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, racingTeam.competitionRegistration) {
                place = null
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }.orDie()
        }
        if (!request.mustRace && racingTeam.place == null && automaticPlaceOnly && match.startedAt == null) {
            !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(matchId, racingTeam.competitionRegistration) {
                place = 1
                updatedBy = userId
                updatedAt = LocalDateTime.now()
            }.orDie()
        }

        // Freilos-Zustand und automatischer Platz stehen in der Freilos-Anzeige der Boards.
        EventChangeMarker.bump(eventId)

        // Für die Zeitnahme ist das keine Nuance, sondern das Erscheinen bzw. Verschwinden einer
        // ganzen Partie: TimingMatchRepo blendet Freilose aus, „muss gefahren werden" holt sie
        // zurück in die Startliste.
        TimingMatchService.broadcastMatchesChanged(eventId)

        noData
    }

    fun getCompetitionPlaceCSV(
        competitionId: UUID,
    ): App<ServiceError, File> = KIO.comprehension {

        val teamsData = !computeCompetitionPlaces(competitionId)
        val competitionData = !CompetitionRepo.getDataForCsvResultsByCompetitionId(competitionId).orDie().onNullFail { CompetitionError.CompetitionNotFound }

        val bytes = buildCompetitionPlacesCsv(teamsData, competitionData.toDto())

        val fileNameDate = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss")) + "-"

        KIO.ok(
            File(
                name = "${fileNameDate}CompetitionPlaces-${competitionData.competitionName}.csv",
                bytes = bytes,
            )
        )
    }

    fun downloadCompetitionPlacesCSV(
        eventId: UUID,
        competitionId: UUID
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        !EventService.checkIsChallengeEvent(eventId).onTrueFail { CompetitionExecutionError.IsChallengeEvent }

        val competitionPacesCSV = !getCompetitionPlaceCSV(competitionId)

        KIO.ok(
            ApiResponse.File(name = competitionPacesCSV.name, bytes = competitionPacesCSV.bytes)
        )
    }

    fun buildCompetitionPlacesCsv(
        teamsData:  List<TeamPlacement>,
        competitionData: EventDataForCompetitionResultsData
    ): ByteArray {

        val bytes = ByteArrayOutputStream().use { out ->
            CSV.write(
                out,
                teamsData.sortedWith(TeamPlacement.ordering)
            ) {

                column("Veranstaltung") { competitionData.eventName }
                competitionData.eventDateRange?.let {
                    column("Veranstaltungsstart") { competitionData.eventDateRange.first.format(DateTimeFormatter.ISO_LOCAL_DATE) }
                    column("Veranstaltungsende") { competitionData.eventDateRange.second.format(DateTimeFormatter.ISO_LOCAL_DATE) }
                }
                column("Wettkampf") { competitionData.competitionName }
                // Ohne Wertung steht der Grund statt einer Zahl (DNF, DSQ, abgemeldet) - nie der
                // rechnerische Platz, den sich sonst zwei solche Boote teilen.
                column("Platz") { unrankedLabel ?: place.toString() }
                // Die Spalte steht nur, wenn es je Lauf gewertete Plätze gibt - sonst trüge sie
                // in jeder Zeile dasselbe Nichts.
                if (teamsData.any { it.matchName != null }) {
                    column("Partie") { matchName ?: "" }
                }
                // Ohne Wertung keine Zeit: bei DNF/DSQ sähe sie aus wie ein Ergebnis. Die Zeit
                // enthält eine etwaige Zeitstrafe bereits; die Strafspalte ist der Hinweis dazu.
                column("Zeit") { if (team.failed) "" else (team.timeString ?: "") }
                column("Zeitstrafe") {
                    if (team.failed) ""
                    else (PenaltyText.format(team.penaltySeconds, team.penaltyNote) ?: "")
                }
                // Die Vereine der Besatzung in Bootsreihenfolge (Vereinskette); der meldende Verein
                // wird nirgends angezeigt (Glossar). Die Meldungsnummer steht für sich.
                column("Verein") { team.participants.clubChain() ?: team.clubName }
                column("Meldungsnr.") { team.teamNumber?.toString() ?: "" }
                column("Teammitglieder"){ team.participants.joinToString(", ") { "${it.firstName} ${it.lastName} [${it.namedParticipantName}] (${it.externalClubName?:team.clubName})" }}

            }
            out.toByteArray()
        }

        return bytes
    }

    fun buildPdf(
        data: CompetitionMatchData,
        template: PageTemplate?,
        // "Amtspapier mitdrucken": false lässt das Vorlagen-Design weg (Druck auf vorgedrucktes
        // Papier), Format und Rand der Vorlage bleiben - siehe document(pageTemplate, ...).
        withBackground: Boolean = true,
        // Query `showMaterial` an /startList (siehe getStartList) - ohne den Wunsch erscheint
        // die Boot-Spalte nur, wenn irgendein Team wirklich vom eigenen Boot abweicht.
        forceMaterial: Boolean = false,
    ): ByteArray {
        val showMaterial = startListShowsMaterial(data.teams, forceMaterial)
        val doc = document(template, withBackground) {
            page {
                block(
                    padding = Padding(bottom = 25f),
                ) {
                    text(
                        fontStyle = FontStyle.BOLD,
                        fontSize = 14f,
                    ) {
                        "Wettkampf / "
                    }
                    text(
                        fontSize = 12f,
                        newLine = false,
                    ) {
                        "Competition"
                    }

                    table(
                        padding = Padding(5f, 10f, 0f, 0f)
                    ) {
                        column(0.1f)
                        column(0.25f)
                        column(0.65f)

                        row {
                            cell {
                                text(
                                    fontSize = 12f,
                                ) { data.competition.identifier }
                            }
                            cell {
                                data.competition.shortName?.let {
                                    text(
                                        fontSize = 12f,
                                    ) { it }
                                }
                            }
                            cell {
                                text(
                                    fontSize = 12f,
                                ) { data.competition.name }
                            }
                        }
                    }

                    if (data.startTime != null) {
                        block(
                            padding = Padding(top = 10f, left = 10f),
                        ) {
                            text(
                                fontStyle = FontStyle.BOLD,
                                fontSize = 11f,
                            ) {
                                "Startzeit / "
                            }
                            text(
                                fontSize = 9f,
                                newLine = false,
                            ) {
                                "Start time"
                            }
                            text(
                                newLine = false,
                            ) { "  ${data.startTime.hr()}" }
                            if (data.startTimeOffset != null) {
                                text(
                                    newLine = false,
                                ) { " (versetzte Starts)" }
                            }
                        }
                    }

                }

                var startingIndex = 0
                data.teams.sortedBy { it.startNumber }.forEach { team ->
                    block(
                        padding = Padding(0f, 0f, 0f, 25f)
                    ) {

                        block(
                            padding = Padding(bottom = 5f),
                        ) {
                            text(
                                fontStyle = FontStyle.BOLD,
                                fontSize = 11f,
                            ) {
                                "Startnummer / "
                            }
                            text(
                                fontSize = 9f,
                                newLine = false,
                            ) {
                                "Start number"
                            }

                            text(
                                newLine = false,
                                fontStyle = FontStyle.BOLD,
                                fontSize = 12f,
                            ) { "  ${team.startNumber}" }

                            if (team.deregistered) {
                                text(
                                    newLine = false,
                                ) { "    ABGEMELDET" }
                            }

                            // Boot einmal je Team, beschriftet wie die Startnummer; eine
                            // Abweichung von der Startnummer steht ausdrücklich dabei.
                            if (showMaterial) {
                                materialLine(team, forceMaterial)?.let { line ->
                                    text(
                                        newLine = false,
                                        fontStyle = FontStyle.BOLD,
                                        fontSize = 11f,
                                    ) { "      Boot / " }
                                    text(
                                        newLine = false,
                                        fontSize = 9f,
                                    ) { "Boat" }
                                    text(
                                        newLine = false,
                                        fontStyle = FontStyle.BOLD,
                                        fontSize = 12f,
                                    ) { "  $line" }
                                }
                            }
                        }

                        block(
                            padding = Padding(left = 5f),
                        ) {
                            text(
                                fontStyle = FontStyle.BOLD
                            ) { team.actualClubName ?: team.registeringClubName }
                            block(
                                padding = Padding(left = 5f),
                            ) {
                                text(
                                    fontStyle = FontStyle.BOLD,
                                    fontSize = 8f,
                                ) {
                                    "gemeldet von / "
                                }
                                text(
                                    newLine = false,
                                    fontSize = 8f,
                                ) {
                                    "registered by" + "   ${team.registeringClubName}${if (team.teamName != null) " | ${team.teamName}" else ""}"
                                }
                            }
                            team.ratingCategory?.let {
                                text(
                                    newLine = false,
                                ) { " ${it.name}" }
                            }
                            if (data.startTimeOffset != null && !team.deregistered) {
                                if (data.startTime != null) {
                                    text {
                                        "startet ${
                                            data.startTime.plusSeconds(data.startTimeOffset * startingIndex)
                                                .hrTime()
                                        }"
                                    }
                                } else if (startingIndex != 0) {
                                    text {
                                        "startet versetzt um ${data.startTimeOffset * startingIndex} Sekunden"
                                    }
                                }
                                startingIndex += 1
                            }
                        }

                        table(
                            padding = Padding(5f, 0f, 0f, 0f),
                            withBorder = true,
                        ) {
                            column(0.15f)
                            column(0.05f)
                            column(0.2f)
                            column(0.2f)
                            column(0.1f)
                            column(0.3f)

                            team.participants
                                .sortedBy { it.role }
                                .forEachIndexed { idx, member ->
                                    row(
                                        color = if (idx % 2 == 1) Color(230, 230, 230) else null,
                                    ) {
                                        cell {
                                            text { member.role }
                                        }
                                        cell {
                                            text { member.gender.name }
                                        }
                                        cell {
                                            text { member.firstname }
                                        }
                                        cell {
                                            text { member.lastname }
                                        }
                                        cell {
                                            text { member.year.toString() }
                                        }
                                        cell {
                                            text { member.externalClubName ?: team.registeringClubName }
                                        }
                                    }
                                }
                        }
                    }
                }
            }
        }

        val bytes = ByteArrayOutputStream().use {
            doc.save(it)
            doc.close()
            it.toByteArray()
        }

        return bytes
    }

    private fun Gender.order() = when (this) {
        Gender.M -> 2
        Gender.F -> 1
        Gender.D -> 3
    }

    fun buildCsv(
        data: CompetitionMatchData,
        config: StartlistExportConfigRecord,
        /**
         * Für den Runden-Export ([downloadRoundStartlist]): Nur die erste Partie schreibt die
         * Kopfzeile, die folgenden hängen nur Zeilen an - eine Datei, ein Header.
         */
        includeHeader: Boolean = config.noHeader != true,
        // Query `showMaterial`: die Boot-Spalte selbst steht in der CSV immer (Importformat,
        // keine Wand mit knappem Platz) - forceMaterial entscheidet nur, ob auch Regelfälle
        // ohne Abweichung ihr Label bekommen statt einer leeren Zelle.
        forceMaterial: Boolean = false,
    ): ByteArray {

        val bytes = ByteArrayOutputStream().use { out ->
            CSV.write(
                out,
                data.teams.sortedBy { it.startNumber },
                writeHeader = includeHeader,
            ) {
                // Columns carrying the stable team identifier. They are the source of truth for
                // re-matching results on import, independent of the (externally editable) start number.
                // The configured header must map to a pass-through field of the timing tooling (e.g.
                // Webscorer's "Info 1", RaceClocker's "Extra info") so it survives timing into the
                // results export.
                //
                // Which of the two applies depends on that tooling: the registration id is stable across
                // rounds, the match team id is unique per team and round. Tooling that holds every round
                // of a competition in one race needs the latter to tell the rounds apart.
                optionalColumn(config.colTeamRegistrationId) { registrationId.toString() }
                optionalColumn(config.colTeamMatchId) { matchTeamId.toString() }

                optionalColumn(config.colParticipantFirstname) { participants.joinToString(",") { p -> p.firstname } }
                optionalColumn(config.colParticipantLastname) { participants.joinToString(",") { p -> p.lastname } }
                // Combined name for tooling that offers only a single name field (e.g. RaceClocker).
                optionalColumn(config.colParticipantFullname) {
                    participants.joinToString(", ") { p -> "${p.firstname} ${p.lastname}" }
                }
                optionalColumn(config.colParticipantGender) {
                    participants.map { p -> p.gender }.toSortedSet { a, b -> compareValues(a.order(), b.order()) }
                        .joinToString("/")
                }
                optionalColumn(config.colParticipantYear) { participants.joinToString(",") { p -> p.year.toString() } }
                optionalColumn(config.colParticipantRole) { participants.map { p -> p.role }.toSet().joinToString(",") }
                optionalColumn(config.colParticipantClub) {
                    participants.map {
                        it.externalClubName ?: registeringClubName
                    }.toSet().joinToString(",")
                }

                optionalColumn(config.colClubName) { registeringClubName }

                optionalColumn(config.colTeamName) { teamName ?: "" }
                optionalColumn(config.colTeamStartNumber) { startNumber.toString() }
                optionalColumn(config.colTeamRatingCategory) { ratingCategory?.name ?: "" }
                optionalColumn(config.colTeamClub) { actualClubName ?: registeringClubName }

                // Die Wellen-Name-Formatierung (Startzeit + Wettkampf + Name) MUSS mit
                // CompetitionMatchRepo.getForRaceClockerPull übereinstimmen (siehe WaveName) - sonst
                // greift dessen Fallback-Filter über den Wellen-Namen beim Ergebnis-Pull nicht mehr.
                optionalColumn(config.colMatchName) {
                    WaveName.format(
                        matchName = data.matchName,
                        startTime = data.startTime,
                        competitionIdentifier = data.competition.identifier,
                        competitionShortName = data.competition.shortName,
                    ) ?: ""
                }
                optionalColumn(config.colMatchStartTime) { idx ->
                    val offsetSeconds = idx * (data.startTimeOffset ?: 0)
                    data.startTime?.plusSeconds(offsetSeconds)
                        ?.format(DateTimeFormatter.ofPattern("HH:mm:ss"))
                        ?: ""
                }

                optionalColumn(config.colRoundName) { data.roundName }

                optionalColumn(config.colCompetitionIdentifier) { data.competition.identifier }
                optionalColumn(config.colCompetitionName) { data.competition.name }
                // Tooling that groups results by a single field (RaceClocker) cannot combine two columns
                // itself, so the rating category is folded into this one on request. Without a rating
                // category the short name stays alone, rather than trailing a separator.
                optionalColumn(config.colCompetitionShortName) {
                    val shortName = data.competition.shortName ?: ""
                    val rating = ratingCategory?.name?.takeIf { config.appendRatingToShortName == true }
                    if (rating != null && shortName.isNotBlank()) {
                        "$shortName $RATING_SEPARATOR $rating"
                    } else {
                        rating ?: shortName
                    }
                }
                optionalColumn(config.colCompetitionCategory) { data.competition.category ?: "" }

                config.colTeamDeregistered?.let {
                    overrideColumn(
                        header = it,
                        cellCondition = { deregistered },
                    ) { if (deregistered) config.valueTeamDeregistered ?: "X" else "" }
                }

                // Anders als bei buildPdf ist die Boot-Spalte hier nicht optional: die CSV ist
                // ein Importformat ohne Platznot, kein Aushang - siehe materialCell.
                column("Boot") { materialCell(this, forceMaterial) }
            }

            out.toByteArray()
        }

        return bytes
    }

    fun downloadTeamResultDocument(
        documentId: UUID,
        clubId: UUID?,
        scope: Privilege.Scope
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        val document = !CompetitionMatchTeamDocumentDataRepo.getDownload(documentId).orDie()
            .onNullFail { CompetitionExecutionError.ResultDocumentNotFound }

        !KIO.failOn(!ClubFilter.of(scope, clubId).admits(document.club)) {
            AuthError.PrivilegeMissing
        }

        KIO.ok(
            ApiResponse.File(
                name = document.name!!,
                bytes = document.data!!,
            )
        )
    }

    fun downloadTeamResultDocument(
        documentId: UUID,
        accessToken: String
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {

        val document = !CompetitionMatchTeamDocumentDataRepo.getDownload(documentId).orDie()
            .onNullFail { CompetitionExecutionError.ResultDocumentNotFound }

        val eventParticipant =
            !EventParticipantRepo.getByToken(accessToken).orDie().onNullFail { EventParticipantError.TokenNotFound }

        val participant = !ParticipantRepo.get(eventParticipant.participant).orDie().onNullDie("Referenced entity")

        // Nur Belege der eigenen Mannschaft in der Veranstaltung des Tokens - früher genügte der
        // Verein, auch über Veranstaltungen hinweg.
        val registrationId = !CompetitionRegistrationNamedParticipantRepo
            .registrationOfMatchTeam(document.competitionMatchTeamId!!).orDie()
            .onNullFail { CompetitionExecutionError.ResultDocumentNotFound }
        !CompetitionRegistrationNamedParticipantRepo.isParticipantOfRegistrationInEvent(
            participantId = participant.id,
            registrationId = registrationId,
            eventId = eventParticipant.event,
        ).orDie().onFalseFail { AuthError.PrivilegeMissing }

        KIO.ok(
            ApiResponse.File(
                name = document.name!!,
                bytes = document.data!!,
            )
        )

    }

    fun getRoundExistingForCompetition(competitionId: UUID) =
        COMPETITION_MATCH_FOR_EVENT.exists { COMPETITION_ID.eq(competitionId) }
}