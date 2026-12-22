package de.lambda9.ready2race.backend.app.eventRegistration.boundary

import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.club.control.ClubRepo
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.CompetitionRegistrationService
import de.lambda9.ready2race.backend.app.competitionDeregistration.control.CompetitionDeregistrationRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationNamedParticipantRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationOptionalFeeRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationValidation
import de.lambda9.ready2race.backend.app.competitionRegistration.entity.CompetitionRegistrationsWithoutTeamNumberDto
import de.lambda9.ready2race.backend.app.documentTemplate.control.DocumentTemplateRepo
import de.lambda9.ready2race.backend.app.documentTemplate.control.toPdfTemplate
import de.lambda9.ready2race.backend.app.documentTemplate.entity.DocumentType
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailAttachment
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplatePlaceholder
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.ready2race.backend.app.eventDocument.control.EventDocumentRepo
import de.lambda9.ready2race.backend.app.eventParticipant.control.EventParticipantRepo
import de.lambda9.ready2race.backend.app.eventRegistration.control.*
import de.lambda9.ready2race.backend.app.eventRegistration.entity.*
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.event.entity.EventAppKey
import de.lambda9.ready2race.backend.app.material.boundary.TeamNumberAlignment
import de.lambda9.ready2race.backend.app.material.entity.MaterialCapacityLevel
import de.lambda9.ready2race.backend.app.namedParticipant.entity.NamedParticipantRequirements
import de.lambda9.ready2race.backend.app.participant.control.ParticipantForEventRepo
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.ratingcategory.control.EventRatingCategoryRepo
import de.lambda9.ready2race.backend.app.ratingcategory.control.EventRatingCategoryViewRepo
import de.lambda9.ready2race.backend.app.ratingcategory.entity.AgeRestriction
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.*
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.kio.onNullDie
import de.lambda9.ready2race.backend.lexiNumberComp
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.pdf.FontStyle
import de.lambda9.ready2race.backend.pdf.Padding
import de.lambda9.ready2race.backend.pdf.PageTemplate
import de.lambda9.ready2race.backend.pdf.document
import de.lambda9.ready2race.backend.security.RandomUtilities
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.ok
import de.lambda9.tailwind.core.KIO.Companion.unit
import de.lambda9.tailwind.core.extensions.kio.*
import java.awt.Color
import java.io.ByteArrayOutputStream
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.*
import kotlin.random.Random

object EventRegistrationService {

    /**
     * [requestedOrganizer]: Kopfzeile `X-Organizer`; wie bei den öffentlichen Listen grenzt sie auf
     * einen Ausrichter ein, ohne sie gilt der einzige der Installation bzw. alle (B4b).
     */
    fun pageView(
        params: PaginationParameters<EventRegistrationViewSort>,
        requestedOrganizer: UUID? = null,
    ): App<Nothing, ApiResponse.Page<EventRegistrationViewDto, EventRegistrationViewSort>> = KIO.comprehension {
        val organizer = !OrganizerContext.forPublicList(requestedOrganizer)
        val total = !EventRegistrationRepo.countForView(params.search, organizer).orDie()
        val page = !EventRegistrationRepo.pageForView(params, organizer).orDie()

        page.traverse { it.toDto() }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    /**
     * Die Meldungen einer Veranstaltung. Mit Leserecht im Umfang OWN sieht ein Verein nur seine
     * eigene Meldung (auch in der Zählung); ein Nutzer ohne Verein hat dann nichts zu sehen und
     * bekommt den Rechtefehler - dieselbe Regel wie bei der Einzelansicht [getRegistration].
     */
    fun pageForEvent(
        eventId: UUID,
        params: PaginationParameters<EventRegistrationViewSort>,
        user: AppUserWithPrivilegesRecord,
        scope: Privilege.Scope,
    ): App<ServiceError, ApiResponse.Page<EventRegistrationViewDto, EventRegistrationViewSort>> = KIO.comprehension {
        val clubId = if (scope == Privilege.Scope.OWN) {
            !KIO.ok(user.club).onNullFail { AuthError.PrivilegeMissing }
        } else {
            null
        }
        val total = !EventRegistrationRepo.countForEvent(eventId, params.search, clubId).orDie()
        val page = !EventRegistrationRepo.pageForEvent(eventId, params, clubId).orDie()

        page.traverse { it.toDto() }.map {
            ApiResponse.Page(
                data = it, pagination = params.toPagination(total)
            )
        }
    }

    fun getEventRegistrationDocuments(
        eventId: UUID,
    ): App<ServiceError, ApiResponse.ListDto<EventRegistrationDocumentTypeDto>> =
        EventRegistrationRepo.getEventRegistrationDocuments(eventId).orDie()
            .onNullFail { EventError.NotFound }
            .map { ApiResponse.ListDto(it) }

    fun getEventRegistrationTemplate(
        eventId: UUID, clubId: UUID,
        // Das Regattabüro fragt: Dann zählt der Meldezeitraum auch in einer Testveranstaltung (ADR-0139).
        rehearsal: Boolean = false,
    ): App<ServiceError, ApiResponse.Dto<EventRegistrationTemplateDto>> = KIO.comprehension {

        val type = !EventService.getOpenForRegistrationType(eventId, rehearsal)

        val info = !EventRegistrationRepo.getEventRegistrationInfo(eventId, type).orDie()
            .onNullFail { EventRegistrationError.EventNotFound }

        val upsertableRegistration = !EventRegistrationRepo.getEventRegistrationForUpdate(eventId, clubId, type).orDie()
            .onNullFail { EventRegistrationError.EventNotFound }

        val lockedRegistration = !EventRegistrationRepo.getLockedEventRegistration(eventId, clubId, type).orDie()
            .onNullFail { EventRegistrationError.EventNotFound }

        // Die Ampel je Angebot braucht den Bedarf aller Vereine an diesem Angebot, den die
        // Wettkampf-Abfrage in EventRegistrationRepo nicht kennt - deshalb hier nachgetragen statt
        // in SQL berechnet.
        val capacityLevels = !MaterialService.capacityLevels(eventId)

        // Ohne Materialvermietung bietet der Meldeassistent kein Leihmaterial an (ADR-0125: die
        // Außenwirkung einer abgeschalteten App ruht). Bestehende Anfragen bleiben unberührt: das
        // Formular sendet nur geänderte Auswahlen.
        val materialActive = !EventRepo.get(eventId).orDie().map { event ->
            event != null && EventAppKey.material in EventAppKey.fromColumn(event.apps)
        }
        val shownInfo = info.withMaterialCapacity(capacityLevels).let { if (materialActive) it else it.withoutMaterial() }

        ok(
            EventRegistrationTemplateDto(shownInfo, upsertableRegistration, lockedRegistration)
        ).map { ApiResponse.Dto(it) }
    }

    private fun EventRegistrationInfoDto.withoutMaterial(): EventRegistrationInfoDto = copy(
        competitionsSingle = competitionsSingle.map { it.copy(materialDemands = emptyList()) },
        competitionsTeam = competitionsTeam.map { it.copy(materialDemands = emptyList()) },
    )

    private fun EventRegistrationInfoDto.withMaterialCapacity(
        levels: Map<UUID, MaterialCapacityLevel>,
    ): EventRegistrationInfoDto {
        fun EventRegistrationCompetitionDto.withCapacity() = copy(
            materialDemands = materialDemands.map { demand ->
                demand.copy(
                    offers = demand.offers.map { offer ->
                        // levels enthält jedes Angebot der Veranstaltung - fehlt es trotzdem, bleibt
                        // der Platzhalter aus EventRegistrationRepo stehen statt eines Absturzes.
                        offer.copy(capacity = levels[offer.offerId] ?: offer.capacity)
                    }
                )
            }
        )
        return copy(
            competitionsSingle = competitionsSingle.map { it.withCapacity() },
            competitionsTeam = competitionsTeam.map { it.withCapacity() },
        )
    }

    /**
     * In der Nachmeldefrist nimmt ein Wettkampf nur Meldungen an, wenn er Nachmeldungen erlaubt. Die
     * Oberfläche sperrt ihn; am Formular vorbei entstand die Nachmeldung trotzdem (Befund B-2).
     */
    private fun checkLateAllowed(
        type: OpenForRegistrationType,
        competition: EventRegistrationCompetitionDto,
    ): App<EventRegistrationError, Unit> =
        KIO.failOn(type == OpenForRegistrationType.LATE && !competition.lateRegistrationAllowed) {
            EventRegistrationError.InvalidRegistration("Late registration is not allowed in competition '${competition.name}'")
        }

    fun upsertRegistrationForEvent(
        eventId: UUID,
        registrationDto: EventRegistrationUpsertDto,
        user: AppUserWithPrivilegesRecord,
        // Der Verein, für den gemeldet wird: der eigene oder - für das Regattabüro, das die Route
        // schon mit UPDATE REGISTRATION GLOBAL geprüft hat - ein beliebiger.
        actingClub: UUID? = user.club,
        // Das Regattabüro meldet: Dann zählt der Meldezeitraum auch in einer Testveranstaltung (ADR-0139).
        rehearsal: Boolean = false,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {

        val type = !EventService.getOpenForRegistrationType(eventId, rehearsal).failIf({
            it == OpenForRegistrationType.CLOSED || actingClub == null
        }) { EventRegistrationError.RegistrationClosed }

        val clubId: UUID = actingClub!!

        if (clubId != user.club) {
            !ClubRepo.getName(clubId).orDie().onNullFail { EventRegistrationError.NotFound }
        }

        val event = !EventRepo.get(eventId).orDie().onNullDie("Existing already checked.")

        val template = !EventRegistrationRepo.getEventRegistrationInfo(eventId, type).orDie()

        val ratingCategoryAgeRestrictions = !EventRatingCategoryViewRepo.get(eventId).orDie()
            .map { list ->
                list.associate {
                    it.ratingCategory!! to AgeRestriction(
                        from = it.yearRestrictionFrom,
                        to = it.yearRestrictionTo
                    )
                }
            }

        val now = LocalDateTime.now()

        // Die Dokumente bestätigt nur der Verein selbst; meldet das Regattabüro für ihn, bleibt
        // die Bestätigung offen.
        val documentsAccepted = user.club == clubId

        val (persistedRegistrationId, isUpdate) = !EventRegistrationRepo.findByEventAndClub(eventId, clubId!!)
            .map { it?.let { it.id to true } }.orDie() ?: (!EventRegistrationRepo.create(
            EventRegistrationRecord(
                UUID.randomUUID(),
                eventId,
                clubId,
                registrationDto.message,
                now,
                user.id!!,
                now,
                user.id!!,
                eventDocumentsOfficiallyAcceptedAt = if (documentsAccepted) now else null,
                eventDocumentsOfficiallyAcceptedBy = if (documentsAccepted) user.id!! else null,
            )
        ).orDie() to false)

        var carryOver = ResaveCarryOver.NONE

        // Wer schon in der Meldung des Vereins steht, bleibt beim erneuten Speichern meldbar - auch
        // eine Person eines anderen Vereins im vereinsgemischten Boot (R-16). Vor dem Löschen lesen.
        val previouslyRegistered: Map<UUID, PersistedIdAndGender> = if (isUpdate) {
            (!ParticipantRepo.getRegisteredIn(persistedRegistrationId).orDie())
                .associate { it.id!! to PersistedIdAndGender(it.id!!, it.gender!!, it.year) }
        } else emptyMap()

        val remainingRegistrations = if (isUpdate) {
            !EventRegistrationRepo.update(persistedRegistrationId) {
                message = registrationDto.message
                updatedAt = now
                updatedBy = user.id!!
            }.orDie()

            // RB-01: Was das Formular nicht mehr nennt, verschwindet endgültig (Team entfernt,
            // Wettkampf abgewählt). Hängt daran eine Materialanfrage, gilt das als Rückzug durch
            // den Verein - mit Sperre bei geschlossener Vergabe und Rückzugs-Mail. Der Rest wird
            // mit derselben ID neu angelegt und behält seine Anfragen.
            val keptIds = registrationDto.participants
                .flatMap { p -> p.competitionsSingle?.mapNotNull { it.id } ?: emptyList() }
                .toSet() +
                registrationDto.competitionRegistrations
                    .flatMap { c -> c.teams?.mapNotNull { it.id } ?: emptyList() }
            val replacedIds = !CompetitionRegistrationRepo.idsForEventRegistrationUpdate(persistedRegistrationId, type).orDie()
            val removedIds = replacedIds.filterNot { it in keptIds }
            !MaterialService.releaseRequestsOfRemovedRegistrations(removedIds, enforceClosed = true)

            val registrationsBefore = !CompetitionRegistrationRepo.getByEventAndClub(eventId, clubId).orDie()

            !CompetitionRegistrationRepo.deleteForEventRegistrationUpdate(persistedRegistrationId, type).orDie()

            // Nur die Meldungen DIESER Veranstaltung neu durchnummerieren - früher liefen hier die
            // Meldungen des Vereins aus allen Jahren mit, und historische Mannschaftsnamen auf
            // Ergebnissen und Urkunden änderten sich bei jeder neuen Meldung.
            val clubRegistrations = !CompetitionRegistrationRepo.getByEventAndClub(eventId, clubId).orDie()

            carryOver = ResaveCarryOver.of(
                before = registrationsBefore,
                replacedIds = replacedIds.toSet(),
                remaining = clubRegistrations,
                formIds = registrationDto.participants.flatMap { p ->
                    p.competitionsSingle?.map { it.competitionId to it.id } ?: emptyList()
                } + registrationDto.competitionRegistrations.flatMap { c ->
                    c.teams?.map { c.competitionId to it.id } ?: emptyList()
                },
            )

            // Wettkämpfe, deren Meldungen dieses Speichern nicht verändert (keine neu, keine weg),
            // behalten ihre Namen - auch gesperrte Meldungen anderer Wettkämpfe werden nicht
            // umbenannt. Neu durchnummeriert wird nur, wo ein Team dazukam oder wegfiel.
            val grouped = clubRegistrations.groupBy { it.competition }
                .filterKeys { it !in carryOver.unchangedCompetitions }

            val compIdsWithNewRegistrations = registrationDto.participants.flatMap {
                it.competitionsSingle?.map { it.competitionId } ?: emptyList()
            } +
                registrationDto.competitionRegistrations.mapNotNull { if (it.teams?.isNotEmpty() == true) it.competitionId else null }
            grouped.values
                .forEach { regs ->
                    if (regs.size == 1) {
                        regs.first().let {
                            val name = if (compIdsWithNewRegistrations.contains(regs.first().competition)) "#1" else null
                            if (it.name != name) {
                                it.name = name
                                it.update()
                            }
                        }
                    } else {
                        regs.sortedWith(lexiNumberComp { it.name }).forEachIndexed { idx, rec ->
                            val name = "#${idx + 1}"
                            if (rec.name != name) {
                                rec.name = name
                                rec.update()
                            }
                        }
                    }
                }

            clubRegistrations.groupBy { it.competition }.mapValues { (_, regs) -> regs.size }
        } else {
            null
        }

        val ratingCategoryExistsForEvent = !EventRatingCategoryRepo.existsByEvent(eventId).orDie()

        val singleCompetitionMultipleCounts =
            registrationDto.participants.flatMap { it.competitionsSingle ?: emptyList() }
                .groupingBy { it.competitionId }
                .eachCount()
                .filter { (remainingRegistrations?.get(it.key) ?: 0) + it.value > 1 }
                .mapValues { remainingRegistrations?.get(it.key) ?: 0 }.toMutableMap()

        val userInfoMap = !registrationDto.participants.traverse { pDto ->

            KIO.comprehension {
                val result = !handleSingleCompetitionRegistration(
                    pDto,
                    user.id!!,
                    clubId,
                    template,
                    persistedRegistrationId,
                    now,
                    singleCompetitionMultipleCounts,
                    type,
                    ratingCategoryAgeRestrictions,
                    ratingCategoryExistsForEvent,
                    crossClubRegistration = event.crossClubRegistration == true,
                    carryOver = carryOver,
                    previouslyRegistered = previouslyRegistered.keys,
                )

                if (
                    event.challengeEvent == true &&
                    event.selfSubmission == true &&
                    pDto.email != null &&
                    (!pDto.competitionsSingle.isNullOrEmpty() || registrationDto.competitionRegistrations.flatMap {
                        it.teams ?: emptyList()
                    }.flatMap { it.namedParticipants }.flatMap { it.participantIds }.any { it == result.first })
                ) {

                    !CompetitionRegistrationService.createParticipantAccess(
                        participantId = pDto.id,
                        participantFirstName = pDto.firstname,
                        participantLastName = pDto.lastname,
                        participantEmail = pDto.email,
                        event,
                        emailLanguage = EmailLanguage.DE, // TODO: somehow get a language,
                        registrationDto.callbackUrl!!,
                    )
                }

                ok(result)
            }

        }.map { pairs ->
            // Ein Boot darf eine schon gemeldete Person tragen, auch wenn das Formular sie nicht in
            // seiner Personenliste mitschickt (fremder Verein, ältere Oberfläche).
            pairs.toMap(previouslyRegistered.toMutableMap())
        }

        !registrationDto.competitionRegistrations.traverse { competitionRegistrationDto ->
            handleTeamCompetitionRegistrations(
                template,
                competitionRegistrationDto,
                persistedRegistrationId,
                clubId,
                now,
                user.id!!,
                userInfoMap,
                type,
                remainingRegistrations,
                ratingCategoryAgeRestrictions,
                ratingCategoryExistsForEvent,
                carryOver,
            )
        }

        val clubName = !ClubRepo.getName(clubId).orDie()
        val participants = !ParticipantForEventRepo.getByClub(eventId, clubId).orDie()

        val competitions = (!EventRegistrationRepo.getCompetitionRegistrationsForEventAndClub(eventId, clubId).orDie())
            .sortedWith(lexiNumberComp { it.identifier })

        val registeredParticipantIds = competitions
            .flatMap { c -> c.teams }
            .flatMap { t -> t.participants.mapNotNull { it.participantId } }
            .toSet()

        val registeredParticipants = participants.filter { registeredParticipantIds.contains(it.id) }

        val summaryParticipants = if (registeredParticipants.isEmpty()) {
            when (EmailLanguage.fromStored(user.language)) {
                EmailLanguage.DE -> "    Es sind noch keine Teilnehmer gemeldet."
                EmailLanguage.EN -> "    No participants have been registered yet."
                EmailLanguage.DA -> "    Der er endnu ikke tilmeldt nogen deltagere."
            }
        } else registeredParticipants.joinToString("\n") { p ->
            """
                |    [${p.gender}] ${p.firstname} ${p.lastname}${p.year?.let { " ($it)" } ?: ""}${p.externalClubName?.let { " - $it" } ?: ""}
            """.trimMargin()
        }.trimMargin()

        val summaryCompetitions = if (competitions.isEmpty()) {
            when (EmailLanguage.fromStored(user.language)) {
                EmailLanguage.DE -> "    Es sind noch keine Anmeldungen für Wettkämpfe erfolgt."
                EmailLanguage.EN -> "    No competition registrations have been made yet."
                EmailLanguage.DA -> "    Der er endnu ikke foretaget nogen tilmeldinger til konkurrencer."
            }
        } else competitions.joinToString("\n") { c ->
            """
                |    ${c.identifier} ${c.name}${c.shortName?.let { " ($it)" } ?: ""}
                |        ${
                c.teams.sortedWith(lexiNumberComp { it.teamName })
                    .joinToString("\n|        ") { t ->
                        val ps = t.participants.sortedBy { it.role }
                        """
                        |->${t.teamName?.let { " $it" } ?: ""}
                        |            ${
                            ps.joinToString("\n|            ") { p ->
                                """
                                |[${p.role}] ${p.firstname} ${p.lastname}
                            """.trimMargin()
                            }
                        }
                    """.trimMargin()
                    }
            }
                |
            """.trimMargin()
        }

        val content = !EmailService.getTemplate(
            EmailTemplateKey.EVENT_REGISTRATION_CONFIRMATION,
            EmailLanguage.fromStored(user.language)
        ).map { mailTemplate ->
            mailTemplate.toContent(
                EmailTemplatePlaceholder.RECIPIENT to user.firstname + " " + user.lastname,
                EmailTemplatePlaceholder.EVENT to (event.name),
                EmailTemplatePlaceholder.CLUB to (clubName ?: ""),
                EmailTemplatePlaceholder.PARTICIPANTS to summaryParticipants,
                EmailTemplatePlaceholder.COMPETITIONS to summaryCompetitions,
            )
        }

        val attachments = !EventDocumentRepo.getDownloadsByEvent(eventId).orDie().map {
            it.map { rec ->
                EmailAttachment(
                    name = rec.name!!,
                    data = rec.data!!
                )
            }
        }

        !EmailService.enqueueForEvent(
            eventId = eventId,
            recipient = user.email!!,
            content = content,
            attachments = attachments
        )

        ok(ApiResponse.Created(persistedRegistrationId))

    }

    data class PersistedIdAndGender(
        val id: UUID,
        val gender: Gender,
        val year: Int?,
    )

    private fun handleSingleCompetitionRegistration(
        pDto: EventRegistrationParticipantUpsertDto,
        userId: UUID,
        clubId: UUID,
        template: EventRegistrationInfoDto?,
        persistedRegistrationId: UUID,
        now: LocalDateTime,
        singleCompetitionMultiCounts: MutableMap<UUID, Int>,
        type: OpenForRegistrationType,
        ratingCategoryAgeRestrictions: Map<UUID, AgeRestriction>?,
        ratingCategoryExistsForEvent: Boolean,
        crossClubRegistration: Boolean,
        carryOver: ResaveCarryOver,
        previouslyRegistered: Set<UUID>,
    ): App<EventRegistrationError, Pair<UUID, PersistedIdAndGender>> = KIO.comprehension {
        val persistedUserInfo = if (pDto.isNew == true) {
            !ParticipantRepo.create(!pDto.toRecord(userId, clubId)).orDie().map {
                PersistedIdAndGender(it, pDto.gender, pDto.year)
            }
        } else {
            // Die Vereinspruefung beim Melden (Migration V202608142000) - dieselbe Regel wie in
            // CompetitionRegistrationService: mit Schalter jede Person, ohne Schalter der eigene
            // Vereinsbestand (Stammverein ODER eingetragener Zweitverein).
            val participantExists = if (crossClubRegistration) {
                !ParticipantRepo.exists(pDto.id).orDie()
            } else if (pDto.id in previouslyRegistered) {
                true
            } else {
                !ParticipantRepo.existsByIdAndClub(pDto.id, clubId).orDie()
            }
            !KIO.failOn(!participantExists) { EventRegistrationError.UpsertParticipantNotFound(pDto.id) }

            // Stammdatenschutz. Dieser Aufruf von ParticipantRepo.update kennt keinen
            // Vereinsfilter - er hat ihn nie gebraucht, weil bis hierher nur der eigene Verein
            // kam. Sobald ein fremder Verein melden darf, ist das ein offenes Scheunentor:
            // hasChanged=true wuerde ihm die Stammdaten der fremden Person ueberschreiben.
            // Deshalb aendert nur der STAMMVEREIN. Fremde Aenderungen fallen still weg statt
            // die ganze Meldung abzuweisen - das Formular schickt hasChanged auch dann, wenn
            // nur die Auswahl angefasst wurde, und eine abgewiesene Meldung waere die haertere
            // Ueberraschung als eine nicht uebernommene Namenskorrektur.
            val isHomeClub = !ParticipantRepo.existsByIdAndHomeClub(pDto.id, clubId).orDie()

            if (pDto.hasChanged == true && isHomeClub) {
                !ParticipantRepo.update(pDto.id) {
                    firstname = pDto.firstname
                    lastname = pDto.lastname
                    gender = pDto.gender
                    year = pDto.year
                    external = pDto.external
                    externalClubName = pDto.externalClubName?.trim()?.takeIf { it.isNotBlank() }
                }.orDie()
            }

            PersistedIdAndGender(pDto.id, pDto.gender, pDto.year)
        }

        pDto.competitionsSingle?.traverse { competitionRegistrationDto ->

            KIO.comprehension {

                val competition =
                    !KIO.failOnNull(template?.competitionsSingle?.find { it.id == competitionRegistrationDto.competitionId }) {
                        EventRegistrationError.CompetitionNotFound(competitionRegistrationDto.competitionId)
                    }
                !checkLateAllowed(type, competition)

                val previous = carryOver.previous(competitionRegistrationDto.id, competitionRegistrationDto.competitionId)
                val name = if (competitionRegistrationDto.competitionId in carryOver.unchangedCompetitions) {
                    previous?.name
                } else singleCompetitionMultiCounts[competitionRegistrationDto.competitionId]
                    ?.plus(1)
                    ?.let {
                        singleCompetitionMultiCounts[competitionRegistrationDto.competitionId] = it
                        "#$it"
                    }

                val participantName = "${pDto.firstname} ${pDto.lastname}"

                !KIO.failOn(ratingCategoryExistsForEvent && competition.ratingCategoryRequired && competitionRegistrationDto.ratingCategory == null) {
                    EventRegistrationError.RatingCategoryMissing(
                        teamName = participantName,
                        competitionName = competition.name
                    )
                }

                // Validate age if rating category is provided
                competitionRegistrationDto.ratingCategory?.let { ratingCategoryId ->
                    val ageRestriction = !KIO.failOnNull(ratingCategoryAgeRestrictions?.get(ratingCategoryId)) {
                        EventRegistrationError.RatingCategoryNotFound(
                            id = ratingCategoryId,
                            competitionName = competition.name
                        )
                    }

                    val participantYear = pDto.year
                    val isValid =
                        ((ageRestriction.from != null && ageRestriction.from <= participantYear) || ageRestriction.from == null) &&
                            ((ageRestriction.to != null && ageRestriction.to >= participantYear) || ageRestriction.to == null)

                    !KIO.failOn(!isValid) {
                        EventRegistrationError.AgeRequirementNotMet(
                            participantName = participantName,
                            competitionName = competition.name,
                            teamName = null
                        )
                    }
                }

                // Client-ID übernehmen: Materialanfragen der Materialvermietung hängen an der
                // Meldung und müssten sonst bei jedem Speichern neu verknüpft werden. Zeigt die
                // ID schon auf eine bestehende (gesperrte oder fremde) Meldung, lieber ablehnen
                // als sie stillschweigend zu kapern.
                if (competitionRegistrationDto.id != null) {
                    val idTaken = !CompetitionRegistrationRepo.exists(competitionRegistrationDto.id).orDie()
                    !KIO.failOn(idTaken) { EventRegistrationError.RegistrationIdTaken(competitionRegistrationDto.id) }
                }

                val competitionRegistrationId = !CompetitionRegistrationRepo.create(
                    CompetitionRegistrationRecord(
                        competitionRegistrationDto.id ?: UUID.randomUUID(),
                        persistedRegistrationId,
                        competitionRegistrationDto.competitionId,
                        clubId,
                        name,
                        previous?.createdAt ?: now,
                        if (previous != null) previous.createdBy else userId,
                        now,
                        userId,
                        teamNumber = previous?.teamNumber,
                        isLate = type == OpenForRegistrationType.LATE,
                        ratingCategory = competitionRegistrationDto.ratingCategory
                    )
                ).orDie()

                !CompetitionRegistrationNamedParticipantRepo.create(
                    CompetitionRegistrationNamedParticipantRecord(
                        competitionRegistrationId,
                        competition.namedParticipant?.first()?.id!!,
                        persistedUserInfo.id
                    )
                ).orDie()

                competitionRegistrationDto.optionalFees?.traverse {
                    insertOptionalFee(
                        competition,
                        competitionRegistrationId,
                        it
                    )
                }?.not()

                unit
            }
        }?.not()

        ok(pDto.id to persistedUserInfo)
    }

    private fun handleTeamCompetitionRegistrations(
        template: EventRegistrationInfoDto?,
        competitionRegistrationDto: CompetitionRegistrationUpsertDto,
        persistedRegistrationId: UUID,
        clubId: UUID,
        now: LocalDateTime,
        userId: UUID,
        participantIdMap: MutableMap<UUID, PersistedIdAndGender>,
        type: OpenForRegistrationType,
        regularRegistrations: Map<UUID, Int>?,
        ratingCategoryAgeRestrictions: Map<UUID, AgeRestriction>?,
        ratingCategoryExistsForEvent: Boolean,
        carryOver: ResaveCarryOver,
    ): App<EventRegistrationError, Unit> = KIO.comprehension {

        val competition =
            !KIO.failOnNull(template?.competitionsTeam?.find { it.id == competitionRegistrationDto.competitionId }) {
                EventRegistrationError.CompetitionNotFound(
                    competitionRegistrationDto.competitionId
                )
            }

        if (!competitionRegistrationDto.teams.isNullOrEmpty()) {
            !checkLateAllowed(type, competition)
        }

        val participantIds =
            competitionRegistrationDto.teams?.flatMap { teamDto -> teamDto.namedParticipants.flatMap { np -> np.participantIds } }
                ?: emptyList()

        !KIO.failOn(participantIds.size != participantIds.toSet().size) {
            val invalidParticipants = participantIds.groupBy { it }.filter { it.value.size > 1 }.keys
            EventRegistrationError.ParticipantDuplicateInCompetition(
                participantIds = invalidParticipants,
                competitionName = competition.name,
            )
        }


        var count = competitionRegistrationDto.teams
            ?.takeIf { (regularRegistrations?.get(competitionRegistrationDto.competitionId) ?: 0) + it.size > 1 }
            ?.let { regularRegistrations?.get(competitionRegistrationDto.competitionId) ?: 0 }

        competitionRegistrationDto.teams?.traverse { teamDto ->
            KIO.comprehension {

                val previous = carryOver.previous(teamDto.id, competitionRegistrationDto.competitionId)
                val name = if (competitionRegistrationDto.competitionId in carryOver.unchangedCompetitions) {
                    previous?.name
                } else count
                    ?.plus(1)
                    ?.let {
                        count = it
                        "#$it"
                    }

                !KIO.failOn(ratingCategoryExistsForEvent && competition.ratingCategoryRequired && teamDto.ratingCategory == null) {
                    EventRegistrationError.RatingCategoryMissing(
                        teamName = name ?: "team",
                        competitionName = competition.name
                    )
                }


                // Validate age if rating category is provided
                teamDto.ratingCategory?.let { ratingCategoryId ->
                    val ageRestriction = !KIO.failOnNull(ratingCategoryAgeRestrictions?.get(ratingCategoryId)) {
                        EventRegistrationError.RatingCategoryNotFound(
                            id = ratingCategoryId,
                            competitionName = competition.name
                        )
                    }

                    val participantYears = teamDto.namedParticipants
                        .flatMap { it.participantIds }
                        .mapNotNull { participantIdMap[it]?.year }

                    participantYears.forEach { year ->
                        val isValid =
                            ((ageRestriction.from != null && ageRestriction.from <= year) || ageRestriction.from == null) &&
                                ((ageRestriction.to != null && ageRestriction.to >= year) || ageRestriction.to == null)

                        !KIO.failOn(!isValid) {
                            EventRegistrationError.AgeRequirementNotMet(
                                participantName = null,
                                teamName = name,
                                competitionName = competition.name
                            )
                        }
                    }

                }


                // Client-ID übernehmen: Materialanfragen der Materialvermietung hängen an der
                // Meldung und müssten sonst bei jedem Speichern neu verknüpft werden. Zeigt die
                // ID schon auf eine bestehende (gesperrte oder fremde) Meldung, lieber ablehnen
                // als sie stillschweigend zu kapern.
                if (teamDto.id != null) {
                    val idTaken = !CompetitionRegistrationRepo.exists(teamDto.id).orDie()
                    !KIO.failOn(idTaken) { EventRegistrationError.RegistrationIdTaken(teamDto.id) }
                }

                val competitionRegistrationId = !CompetitionRegistrationRepo.create(
                    CompetitionRegistrationRecord(
                        teamDto.id ?: UUID.randomUUID(),
                        persistedRegistrationId,
                        competitionRegistrationDto.competitionId,
                        clubId,
                        name,
                        previous?.createdAt ?: now,
                        if (previous != null) previous.createdBy else userId,
                        now,
                        userId,
                        teamNumber = previous?.teamNumber,
                        isLate = type == OpenForRegistrationType.LATE,
                        ratingCategory = teamDto.ratingCategory
                    )
                ).orDie()

                !teamDto.namedParticipants.traverse { namedParticipantDto ->
                    insertNamedParticipant(
                        namedParticipantDto,
                        participantIdMap,
                        competitionRegistrationId,
                        competition
                    )
                }

                teamDto.optionalFees?.traverse { insertOptionalFee(competition, competitionRegistrationId, it) }?.not()

                unit
            }
        }?.not()

        ok(Unit)
    }

    private fun insertNamedParticipant(
        namedParticipantDto: CompetitionRegistrationNamedParticipantUpsertDto,
        participantIdMap: MutableMap<UUID, PersistedIdAndGender>,
        competitionRegistrationId: UUID,
        competition: EventRegistrationCompetitionDto
    ): App<EventRegistrationError, Unit> = KIO.comprehension {

        val counts: MutableMap<Gender, Int> = mutableMapOf(
            Gender.M to 0,
            Gender.F to 0,
            Gender.D to 0,
        )

        !namedParticipantDto.participantIds.traverse { participantId ->
            KIO.comprehension {
                val persistedUserInfo = !KIO.failOnNull(participantIdMap[participantId]) {
                    EventRegistrationError.TeamParticipantNotFound(
                        participantId = participantId,
                        competitionName = competition.name,
                        namedParticipantId = namedParticipantDto.namedParticipantId
                    )
                }

                counts[persistedUserInfo.gender] = (counts[persistedUserInfo.gender] ?: 0) + 1

                CompetitionRegistrationNamedParticipantRepo.create(
                    CompetitionRegistrationNamedParticipantRecord(
                        competitionRegistrationId,
                        namedParticipantDto.namedParticipantId,
                        persistedUserInfo.id
                    )
                ).orDie()
            }
        }

        val requirements =
            !KIO.failOnNull(competition.namedParticipant?.find { np -> np.id == namedParticipantDto.namedParticipantId }) {
                EventRegistrationError.NamedParticipantNotFound(
                    id = namedParticipantDto.namedParticipantId,
                    competitionName = competition.name
                )
            }

        val enoughMixedSlots = checkEnoughMixedSpots(
            requirements = NamedParticipantRequirements(
                countMales = requirements.countMales,
                countFemales = requirements.countFemales,
                countNonBinary = requirements.countNonBinary,
                countMixed = requirements.countMixed,
            ),
            counts
        )

        !KIO.failOn(
            (requirements.countMixed
                + requirements.countMales
                + requirements.countFemales
                + requirements.countNonBinary
                ) != counts.values.sum()
                || !enoughMixedSlots
        ) {
            EventRegistrationError.InvalidTeamDistribution(
                namedParticipantId = namedParticipantDto.namedParticipantId,
                competitionName = competition.name
            )
        }

        unit
    }

    fun checkEnoughMixedSpots(
        requirements: NamedParticipantRequirements,
        counts: Map<Gender, Int>
    ): Boolean {
        val overflowMales = (counts[Gender.M] ?: 0) - requirements.countMales
        val overflowFemales = (counts[Gender.F] ?: 0) - requirements.countFemales
        val overflowNonBinary = (counts[Gender.D] ?: 0) - requirements.countNonBinary


        // Klammern sind nötig: `if (a) x else 0 + if (b) y else 0` liest Kotlin als
        // `if (a) x else (0 + …)` - mit einem freien Männerplatz fielen die freien Frauenplätze weg.
        val maleFemaleSlotsAvailableForNonBinary = maxOf(0, -overflowMales) + maxOf(0, -overflowFemales)

        val enoughMixedSlots = ((if (overflowMales > 0) overflowMales else 0) +
            (if (overflowFemales > 0) overflowFemales else 0) +
            (if (overflowNonBinary - maleFemaleSlotsAvailableForNonBinary > 0) (overflowNonBinary - maleFemaleSlotsAvailableForNonBinary) else 0)) <= requirements.countMixed

        return enoughMixedSlots
    }

    private fun insertOptionalFee(
        competition: EventRegistrationCompetitionDto,
        competitionRegistrationId: UUID,
        optionalFee: UUID
    ): App<EventRegistrationError, Unit> = KIO.comprehension {

        !KIO.failOn(competition.fees.find { it.id == optionalFee }?.required != false) {
            EventRegistrationError.FeeNotFound(
                id = optionalFee,
                competitionName = competition.name
            )
        }

        CompetitionRegistrationOptionalFeeRepo.create(
            CompetitionRegistrationOptionalFeeRecord(
                competitionRegistrationId,
                optionalFee
            )
        ).orDie()
    }


    fun participantSelfRegister(
        eventId: UUID,
        request: ParticipantRegisterRequest
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val competitions =
            !CompetitionRepo.getByIds(request.registerToSingleCompetitions.map { it.competitionId }).orDie()

        val openForRegistrationType = !CompetitionRegistrationValidation.validateSelfRegistration(
            eventId = eventId,
            expectedCount = request.registerToSingleCompetitions.size,
            competitions = competitions,
        )

        val event = !EventRepo.get(eventId).orDie().onNullDie("Competition should reference the event")

        // Get rating category restrictions
        val (ratingCategoryAgeRestrictions, ratingCategoryExistsForEvent) =
            !CompetitionRegistrationValidation.getRatingCategoryRestrictions(eventId)

        val now = LocalDateTime.now()

        val eventRegistration = !EventRegistrationRepo.getByEventAndClub(
            eventId = competitions.first().event!!,
            clubId = request.clubId
        ).orDie()
        val eventRegistrationId = if (eventRegistration == null) {
            !EventRegistrationRepo.create(
                EventRegistrationRecord(
                    id = UUID.randomUUID(),
                    event = eventId,
                    club = request.clubId,
                    message = null,
                    createdAt = now,
                    createdBy = null,
                    updatedAt = now,
                    updatedBy = null,
                    eventDocumentsOfficiallyAcceptedAt = null,
                    eventDocumentsOfficiallyAcceptedBy = null,
                )
            ).orDie()
        } else eventRegistration.id!!

        val participantRecord = ParticipantRecord(
            id = UUID.randomUUID(),
            club = request.clubId,
            firstname = request.firstname,
            lastname = request.lastname,
            year = request.birthYear,
            gender = request.gender,
            phone = null,
            external = false,
            externalClubName = null,
            createdAt = now,
            createdBy = null,
            updatedAt = now,
            updatedBy = null,
            email = request.email
        )
        val participantId = !ParticipantRepo.create(participantRecord).orDie()

        !request.registerToSingleCompetitions.traverse { competitionRegistration ->
            KIO.comprehension {

                val competition = competitions.first { it.id == competitionRegistration.competitionId }

                val participantName = "${request.firstname} ${request.lastname}"

                // Validate rating category required
                !CompetitionRegistrationValidation.validateRatingCategoryRequired(
                    ratingCategoryExistsForEvent = ratingCategoryExistsForEvent,
                    competitionRatingCategoryRequired = competition.ratingCategoryRequired!!,
                    providedRatingCategory = competitionRegistration.ratingCategory,
                    teamName = participantName,
                    competitionName = competition.name!!
                )

                // Validate age if rating category is provided
                competitionRegistration.ratingCategory?.let { ratingCategoryId ->
                    !CompetitionRegistrationValidation.validateAgeRestriction(
                        birthYear = request.birthYear,
                        ratingCategoryId = ratingCategoryId,
                        ratingCategoryRestrictions = ratingCategoryAgeRestrictions,
                        participantName = participantName,
                        teamName = null,
                        competitionName = competition.name!!
                    )
                }

                val existingCount =
                    !CompetitionRegistrationRepo.countForCompetitionAndClub(
                        competitionRegistration.competitionId,
                        request.clubId
                    ).orDie()
                val registrationName = when {
                    existingCount < 1 -> {
                        null
                    }

                    existingCount == 1 -> {
                        val first = !CompetitionRegistrationRepo.getByCompetitionAndClub(
                            competitionRegistration.competitionId,
                            request.clubId
                        ).orDie()
                            .map { it.singleOrNull() }.onNullDie("Count returned 1 row, select returned NOT 1 row.")
                        first.name = "#1"
                        first.update()
                        "#2"
                    }

                    else -> "#${existingCount + 1}"
                }

                // Competition registration
                val competitionRegistrationId = !CompetitionRegistrationRepo.create(
                    CompetitionRegistrationRecord(
                        id = UUID.randomUUID(),
                        eventRegistration = eventRegistrationId,
                        competition = competitionRegistration.competitionId,
                        club = request.clubId,
                        name = registrationName,
                        createdAt = now,
                        createdBy = null,
                        updatedAt = now,
                        updatedBy = null,
                        teamNumber = null,
                        isLate = openForRegistrationType == OpenForRegistrationType.LATE,
                        ratingCategory = competitionRegistration.ratingCategory
                    )
                ).orDie()

                // Named participant
                !CompetitionRegistrationNamedParticipantRepo.create(
                    CompetitionRegistrationNamedParticipantRecord(
                        competitionRegistration = competitionRegistrationId,
                        namedParticipant = competition.namedParticipants!!.first()?.id!!,
                        participant = participantId
                    )
                ).orDie()

                // Optional fees
                val optionalCompetitionFees = competition.fees!!.filter { it?.required == false }.map { it!!.id!! }
                competitionRegistration.optionalFees?.traverse { registrationFee ->
                    KIO.comprehension {
                        !CompetitionRegistrationValidation.validateOptionalFee(
                            feeId = registrationFee,
                            competitionFees = optionalCompetitionFees,
                            competitionName = competition.name!!
                        )
                        CompetitionRegistrationOptionalFeeRepo.create(
                            CompetitionRegistrationOptionalFeeRecord(
                                competitionRegistrationId,
                                registrationFee
                            )
                        ).orDie()
                    }
                }?.not()

                if (participantRecord.email != null && event.challengeEvent == true && event.selfSubmission == true) {
                    !CompetitionRegistrationService.createParticipantAccess(
                        participantId = participantRecord.id,
                        participantFirstName = participantRecord.firstname,
                        participantLastName = participantRecord.lastname,
                        participantEmail = participantRecord.email!!,
                        event = event,
                        emailLanguage = request.language,
                        callbackUrl = request.callbackUrl
                    )
                }

                unit
            }
        }

        noData
    }

    fun getRegistration(
        id: UUID,
        user: AppUserWithPrivilegesRecord,
        scope: Privilege.Scope
    ): App<ServiceError, ApiResponse.Dto<EventRegistrationViewDto>> = KIO.comprehension {

        val record = !EventRegistrationRepo.getView(id).orDie().onNullFail {
            EventRegistrationError.NotFound
        }

        !KIO.failOn(
            OwnAccess.deniesClub(user, scope, record.clubId)
        ) { AuthError.PrivilegeMissing }

        record.toDto().map { ApiResponse.Dto(it) }
    }

    fun getEventDocumentsOfficiallyAccepted(
        eventId: UUID,
        user: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.Dto<Boolean>> = KIO.comprehension {
        val clubId = !KIO.failOnNull(user.club) {
            EventRegistrationError.OnlyAvailableForClubUsers
        }
        val record = !EventRegistrationRepo.getByEventAndClub(eventId, clubId).orDie()

        ok(ApiResponse.Dto(record?.eventDocumentsOfficiallyAcceptedAt != null))
    }

    fun acceptEventDocuments(
        eventId: UUID,
        user: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val clubId = !KIO.failOnNull(user.club) {
            EventRegistrationError.OnlyAvailableForClubUsers
        }

        val eventReg = !EventRegistrationRepo.getByEventAndClub(eventId, clubId).orDie()
            .onNullFail { EventRegistrationError.NotFound }

        !KIO.failOn(eventReg.clubId != clubId) {
            EventRegistrationError.NotFound
        }
        !KIO.failOn(eventReg.eventDocumentsOfficiallyAcceptedAt != null) {
            EventRegistrationError.DocumentsAlreadyAccepted
        }

        !EventRegistrationRepo.update(eventReg.id!!) {
            eventDocumentsOfficiallyAcceptedAt = LocalDateTime.now()
            eventDocumentsOfficiallyAcceptedBy = user.id
            updatedAt = LocalDateTime.now()
            updatedBy = user.id
        }.orDie()

        noData
    }

    fun deleteRegistration(
        id: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        // Nur mit UPDATE REGISTRATION GLOBAL erreichbar (Veranstalter/Admin): löschen bleibt
        // erlaubt, auch bei geschlossener Vergabe - aber bestätigte Anbieter erfahren es per Mail.
        val registrationIds = !CompetitionRegistrationRepo.idsForEventRegistration(id).orDie()

        // Dieselbe Bedingung wie beim Löschen einer einzelnen Meldung: Steht ein Boot dieser
        // Vereinsmeldung schon in einem Lauf, bleibt sie (früher scheiterte das Löschen dann am
        // Fremdschlüssel mit einem 500er). Einzelne Boote werden abgemeldet.
        val inRound = !CompetitionRegistrationRepo.anyInMatch(registrationIds).orDie()
        !KIO.failOn(inRound) { EventRegistrationError.RoundAlreadyExisting }

        !MaterialService.releaseRequestsOfRemovedRegistrations(registrationIds, enforceClosed = false)

        val deleted = !EventRegistrationRepo.delete(id).orDie()

        if (deleted < 1) {
            KIO.fail(EventRegistrationError.NotFound)
        } else {
            noData
        }
    }

    fun getRegistrationsWithoutTeamNumber(
        eventId: UUID
    ): App<EventError, ApiResponse.ListDto<CompetitionRegistrationsWithoutTeamNumberDto>> = KIO.comprehension {

        !EventService.checkEventExisting(eventId)

        val eventRegistrationResult = !EventRegistrationRepo.getRegistrationResult(eventId).orDie()

        val result = mutableListOf<CompetitionRegistrationsWithoutTeamNumberDto>()

        eventRegistrationResult?.competitions?.forEach { competition ->
            competition?.teams?.forEach { registrationTeam ->
                if (registrationTeam?.teamNumber == null) {
                    result.add(
                        CompetitionRegistrationsWithoutTeamNumberDto(
                            competitionId = competition.id!!,
                            competitionIdentifier = competition.identifier!!,
                            competitionName = competition.name!!,
                            registrationId = registrationTeam?.id!!,
                            registrationClub = registrationTeam.clubName!!,
                            registrationName = registrationTeam.teamName,
                        )
                    )
                }
            }
        }

        ok(
            ApiResponse.ListDto(result)
        )
    }

    fun finalizeRegistrations(
        userId: UUID,
        eventId: UUID,
        keepNumbers: Boolean,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val event = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }
        // Es gilt die Regel der Veranstaltung aus dem Abschnitt Meldungen (ADR-0119); die Fixierung wendet sie an.
        val align = event.teamNumbersAsStartNumbers == true

        val registrations = !CompetitionRegistrationRepo.allForEvent(eventId).orDie()

        // Nur geladen, wenn wirklich gebraucht - sonst unnötiger Join über Materialanfragen.
        val boatNumbers = if (align) {
            !MaterialService.boatNumbersForRegistrations(eventId)
        } else {
            emptyMap()
        }
        // Meldungen mit Grundzuteilung behalten die Nummer ihres Boots (RB-04).
        val assignedNumbers = if (align) {
            !MaterialService.baseAssignmentNumbers(eventId)
        } else {
            emptyMap()
        }

        // Meldungen, die schon in mindestens einem Lauf stehen, behalten ihre Meldungsnummer - mit
        // und ohne "behalten" (RS-03). Ihre Läufe tragen die Nummer womöglich schon als Startnummer
        // (ADR-0111), und die nächste Runde übernähme eine neue: Das Boot wechselte zwischen Vorlauf
        // und Finale die Zahl. Neu vergeben werden nur Meldungen ohne Lauf, kollisionsfrei gegen die
        // festen Nummern.
        val inMatches = (!CompetitionMatchTeamRepo.getByCompetitionRegistrations(registrations.map { it.id!! }).orDie())
            .mapNotNull { it.competitionRegistration }
            .toSet()

        registrations.groupBy { it.competition }.values.forEach { registrationsForSameComp ->
            val keep = registrationsForSameComp.filter {
                it.teamNumber != null && (keepNumbers || it.id in inMatches)
            }
            val taken = keep.mapNotNull { it.teamNumber }.toSet()
            val toNumber = registrationsForSameComp.filterNot { it in keep }

            fun assign(record: CompetitionRegistrationRecord, number: Int) {
                record.teamNumber = number
                record.updatedBy = userId
                record.updatedAt = LocalDateTime.now()
                record.update()
            }

            if (align) {
                // Spec Abschnitt 8: Startnummer soll der Bootsnummer des Mietboots entsprechen.
                // TeamNumberAlignment bekommt die tatsächliche Menge fester Nummern statt nur des
                // höchsten Werts - es muss jede einzelne belegte Nummer meiden können.
                val rented = toNumber.mapNotNull { r -> boatNumbers[r.id]?.let { r.id to it } }.toMap()
                val fixed = toNumber.mapNotNull { r -> assignedNumbers[r.id]?.let { r.id to it } }.toMap()
                val own = toNumber.map { it.id }.filterNot { it in rented || it in fixed }

                val byRegistration = toNumber.associateBy { it.id }
                TeamNumberAlignment.align(rented, own, taken, Random, fixed).forEach { (registrationId, number) ->
                    assign(byRegistration.getValue(registrationId), number)
                }
            } else if (keepNumbers) {
                // Neue Nummern oberhalb der höchsten - wie bisher.
                val highestNumber = taken.maxOrNull() ?: 0
                toNumber.shuffled().forEachIndexed { idx, record -> assign(record, highestNumber + idx + 1) }
            } else {
                // Alles neu, bis auf die Meldungen in Läufen: die kleinsten freien Zahlen ab 1 (ohne
                // Läufe also wie bisher 1..n in zufälliger Reihenfolge).
                var next = 0
                toNumber.shuffled().forEach { record ->
                    do next++ while (next in taken)
                    assign(record, next)
                }
            }
        }

        !EventRegistrationReportRepo.delete(eventId).orDie()

        !generateResultDocument(eventId)

        // Die Meldungsnummern stehen auf den Anzeigen (Team ohne Namen); mit "Startnummern nach
        // Bootsnummern" ändert sich außerdem, welche Mietboote zur Nummer passen.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Das Meldeergebnis wird bei jedem Abruf neu gebaut (R-20): Ummeldungen, Abmeldungen und
     * Nachmeldungen nach der Fixierung gehören hinein, und das Dokument nennt seinen Stand. Die
     * bei der Fixierung abgelegte Fassung bleibt als Nachweis liegen (WebDAV-Export) und sagt
     * hier nur noch, dass und wann fixiert wurde.
     */
    fun downloadResult(
        eventId: UUID,
    ): App<ServiceError, ApiResponse.File> = KIO.comprehension {
        !EventService.checkEventExisting(eventId)

        val report = !EventRegistrationReportRepo.get(eventId).orDie()
            .onNullFail { EventRegistrationError.RegistrationsNotFinalized }

        val (name, bytes) = !buildResultDocument(eventId, finalizedAt = report.createdAt)
        ok(ApiResponse.File(name = name, bytes = bytes))
    }

    /**
     * Daten und PDF des Meldeergebnisses im aktuellen Stand: alle Meldungen mit Meldungsnummer,
     * Nachmeldungen gekennzeichnet (die Fixierung nummeriert sie mit, und der Hinweis der
     * Oberfläche verweist für die Nummern auf dieses Dokument), Abmeldungen gekennzeichnet statt
     * weggelassen (die Nummer bleibt belegt).
     */
    private fun buildResultDocument(
        eventId: UUID,
        finalizedAt: LocalDateTime?,
    ): App<EventRegistrationError, Pair<String, ByteArray>> = KIO.comprehension {
        val result = !EventRegistrationRepo.getRegistrationResult(eventId).orDie()
            .onNullFail { EventRegistrationError.EventNotFound }

        val teamIds = result.competitions!!.flatMap { c -> c!!.teams!!.mapNotNull { it?.id } }
        val deregistered = (!CompetitionDeregistrationRepo.getByRegistrations(teamIds).orDie())
            .mapNotNull { it.competitionRegistration }
            .toSet()

        val pdfTemplate = !DocumentTemplateRepo.getAssigned(DocumentType.REGISTRATION_REPORT, eventId).orDie()
            .andThenNotNull { it.toPdfTemplate() }

        val now = LocalDateTime.now()
        val filename = "registration_result_${result.eventName!!.replace(" ", "-")}_${
            now.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
        }.pdf"

        val bytes = buildPdf(
            data = EventRegistrationResultData.fromPersisted(
                result,
                deregisteredIds = deregistered,
                asOf = now,
                finalizedAt = finalizedAt ?: now,
            ),
            template = pdfTemplate,
        )
        ok(filename to bytes)
    }

    private fun generateResultDocument(
        eventId: UUID,
    ): App<EventRegistrationError, Pair<String, ByteArray>> = KIO.comprehension {

        val (filename, bytes) = !buildResultDocument(eventId, finalizedAt = null)

        val documentRecord = EventRegistrationReportRecord(
            event = eventId,
            name = filename,
            createdAt = LocalDateTime.now(),
        )
        val id = !EventRegistrationReportRepo.create(documentRecord).orDie()
        val dataRecord = EventRegistrationReportDataRecord(
            resultDocument = id,
            data = bytes,
        )
        !EventRegistrationReportDataRepo.create(dataRecord).orDie()

        ok(filename to bytes)
    }

    private val resultTimeFormat: DateTimeFormatter = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm")

    /** „Stand / As of …“ samt Zeitpunkt der Fixierung; `null` ohne Zeitangaben (Vorlagenvorschau). */
    fun resultStandLine(data: EventRegistrationResultData): String? {
        val asOf = data.asOf ?: return null
        val finalized = data.finalizedAt?.let {
            " · fixiert / finalized ${it.format(resultTimeFormat)}"
        } ?: ""
        return "Stand / As of ${asOf.format(resultTimeFormat)}$finalized"
    }

    /** Kennzeichen eines Boots im Meldeergebnis: Nachmeldung, Abmeldung (zweisprachig). */
    fun resultTeamMarks(team: EventRegistrationResultData.TeamRegistrationData): String? =
        listOfNotNull(
            "Nachmeldung / late entry".takeIf { team.isLate },
            "ABGEMELDET / WITHDRAWN".takeIf { team.deregistered },
        ).takeIf { it.isNotEmpty() }?.joinToString(" · ")

    fun buildPdf(
        data: EventRegistrationResultData,
        template: PageTemplate?,
    ): ByteArray {
        val doc = document(template) {
            // TODO: Instead don't allow this action
            if (data.competitionRegistrations.isEmpty()) {
                page {
                    text { "keine Wettkämpfe in dieser Veranstaltung" }
                }
            }
            data.competitionRegistrations.sortedWith(lexiNumberComp { it.identifier }).forEach { competition ->
                page {
                    block(
                        padding = Padding(0f, 0f, 0f, 20f)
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
                                    ) { competition.identifier }
                                }
                                cell {
                                    competition.shortName?.let {
                                        text(
                                            fontSize = 12f,
                                        ) { it }
                                    }
                                }
                                cell {
                                    text(
                                        fontSize = 12f,
                                    ) { competition.name }
                                }
                            }
                        }
                        // Stand des Dokuments (R-20): ohne ihn ist ein Ausdruck vom Vortag nicht
                        // von einem nach der letzten Ummeldung zu unterscheiden.
                        resultStandLine(data)?.let { stand ->
                            text(
                                fontSize = 8f,
                            ) { stand }
                        }
                    }

                    if (competition.teams.isEmpty()) {
                        text(
                            fontStyle = FontStyle.BOLD,
                            fontSize = 11f,
                        ) { "Wettkampf entfällt / " }
                        text(
                            newLine = false,
                        ) { "Competition cancelled" }
                    } else {
                        val categories = competition.teams.groupBy { it.ratingCategory?.id }
                        categories.toList().sortedBy { it.second.first().ratingCategory?.name }
                            .forEach { (_, categoryTeams) ->
                                val category = categoryTeams.first().ratingCategory

                                block(
                                    padding = Padding(bottom = 20f)
                                ) {

                                    block(
                                        padding = Padding(bottom = 10f),
                                    ) {
                                        text(
                                            fontStyle = FontStyle.BOLD,
                                            newLine = false,
                                            ) { category?.name ?: "Unkategorisiert / " }
                                        if (category?.name == null) {
                                            text(
                                                newLine = false,
                                            ) { "uncategorized" }
                                        }
                                    }

                                    // In der Reihenfolge der Meldungsnummern (R-20); ohne Nummer wie
                                    // bisher je meldendem Verein nach Teamname.
                                    categoryTeams.sortedWith(
                                        compareBy<EventRegistrationResultData.TeamRegistrationData> { it.teamNumber ?: Int.MAX_VALUE }
                                            .thenBy { it.clubName }
                                            .then(lexiNumberComp { it.name })
                                    ).forEach { team ->
                                            block(
                                                padding = Padding(0f, 0f, 0f, 7.5f)
                                            ) {

                                                team.teamNumber?.let { number ->
                                                    text(
                                                        fontStyle = FontStyle.BOLD,
                                                    ) { "Meldungsnr. $number / " }
                                                    text(
                                                        newLine = false,
                                                    ) { "Entry no. $number   " }
                                                }
                                                text(
                                                    fontStyle = FontStyle.BOLD,
                                                    newLine = team.teamNumber == null,
                                                ) { team.actualClubName?: team.clubName }
                                                resultTeamMarks(team)?.let { marks ->
                                                    text(
                                                        fontStyle = FontStyle.BOLD,
                                                        fontSize = 9f,
                                                    ) { marks }
                                                }
                                                block (
                                                    padding = Padding(left = 5f)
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
                                                    ) { "registered by" + "   ${team.clubName}" }
                                                    team.name?.let {
                                                        text(
                                                            newLine = false,
                                                            fontSize = 8f,
                                                        ) { " | $it" }
                                                    }
                                                }

                                                table(
                                                    padding = Padding(5f, 0f, 0f, 0f),
                                                    withBorder = true,
                                                ) {
                                                    column(0.2f)
                                                    column(0.05f)
                                                    column(0.18f)
                                                    column(0.18f)
                                                    column(0.09f)
                                                    column(0.3f)

                                                    team.participants
                                                        .sortedBy { it.role }
                                                        .forEachIndexed { idx, member ->
                                                            row(
                                                                color = if (idx % 2 == 1) Color(
                                                                    230,
                                                                    230,
                                                                    230
                                                                ) else null,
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
                                                                    text { member.clubWorn ?: team.clubName }
                                                                }
                                                            }
                                                        }
                                                }
                                            }
                                    }

                                }
                            }
                    }
                }
            }
        }

        val out = ByteArrayOutputStream()
        doc.save(out)
        doc.close()

        val bytes = out.toByteArray()
        out.close()

        return bytes
    }
}