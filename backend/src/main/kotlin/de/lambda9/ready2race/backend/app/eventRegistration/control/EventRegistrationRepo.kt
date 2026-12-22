package de.lambda9.ready2race.backend.app.eventRegistration.control

import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo.competitionRgistrationReferenced
import de.lambda9.ready2race.backend.app.eventRegistration.entity.*
import de.lambda9.ready2race.backend.app.invoice.entity.RegistrationInvoiceType
import de.lambda9.ready2race.backend.app.material.entity.MaterialCapacityLevel
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.EventRegistrationsView
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRegistrationRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRegistrationsViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.*
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.Condition
import org.jooq.Field
import org.jooq.Record
import org.jooq.impl.DSL
import java.util.*

object EventRegistrationRepo {

    private fun EventRegistrationsView.searchFields() = listOf(EVENT_NAME)

    fun get(id: UUID) = EVENT_REGISTRATION.selectOne { ID.eq(id) }

    fun getView(id: UUID) = EVENT_REGISTRATIONS_VIEW.selectOne { ID.eq(id) }

    fun getClub(id: UUID) = EVENT_REGISTRATION.selectOne({ CLUB }) { ID.eq(id) }

    fun create(record: EventRegistrationRecord) = EVENT_REGISTRATION.insertReturning(record) { ID }

    fun delete(id: UUID) = EVENT_REGISTRATION.delete { ID.eq(id) }

    fun getByEventAndClub(eventId: UUID, clubId: UUID) =
        EVENT_REGISTRATIONS_VIEW.selectOne { CLUB_ID.eq(clubId).and(EVENT_ID.eq(eventId)) }

    fun getIdsForInvoicing(eventId: UUID, type: RegistrationInvoiceType) = EVENT_REGISTRATION.select({ ID }) {
        DSL.and(
            EVENT.eq(eventId),
            DSL.exists(
                DSL.selectFrom(COMPETITION_REGISTRATION)
                    .where(COMPETITION_REGISTRATION.EVENT_REGISTRATION.eq(ID))
                    .and(
                        when (type) {
                            RegistrationInvoiceType.REGULAR -> COMPETITION_REGISTRATION.IS_LATE.isFalse
                            RegistrationInvoiceType.LATE -> COMPETITION_REGISTRATION.IS_LATE.isTrue
                        }
                    )
            )
        )
    }

    fun update(id: UUID, f: EventRegistrationRecord.() -> Unit) =
        EVENT_REGISTRATION.update(f) {
            EVENT_REGISTRATION.ID.eq(id)
        }

    /** Nur Meldungen zu Veranstaltungen des Ausrichters [organizer]; `null` = alle (B4b). */
    private fun ofOrganizer(organizer: UUID?): Condition =
        organizer?.let {
            EVENT_REGISTRATIONS_VIEW.EVENT_ID.`in`(
                DSL.select(EVENT.ID).from(EVENT).where(EVENT.ORGANIZER.eq(it))
            )
        } ?: DSL.trueCondition()

    fun countForView(
        search: String?,
        organizer: UUID?,
    ): JIO<Int> = Jooq.query {
        with(EVENT_REGISTRATIONS_VIEW) {
            fetchCount(
                this,
                DSL.and(ofOrganizer(organizer), search.metaSearch(searchFields()))
            )
        }
    }

    fun pageForView(
        params: PaginationParameters<EventRegistrationViewSort>,
        organizer: UUID?,
    ): JIO<List<EventRegistrationsViewRecord>> = Jooq.query {
        with(EVENT_REGISTRATIONS_VIEW) {
            selectFrom(this)
                .page(params, searchFields()) { ofOrganizer(organizer) }
                .fetch()
        }
    }

    /**
     * [clubId] gesetzt: nur die Meldung(en) dieses Vereins (Leserecht im Umfang OWN); null: alle.
     */
    fun countForEvent(
        eventId: UUID,
        search: String?,
        clubId: UUID? = null,
    ): JIO<Int> = Jooq.query {
        with(EVENT_REGISTRATIONS_VIEW) {
            fetchCount(
                this,
                DSL.and(
                    search.metaSearch(searchFields()),
                    EVENT_ID.eq(eventId),
                    clubId?.let { CLUB_ID.eq(it) } ?: DSL.trueCondition(),
                )
            )
        }
    }

    /** Filter wie [countForEvent]. */
    fun pageForEvent(
        eventId: UUID,
        params: PaginationParameters<EventRegistrationViewSort>,
        clubId: UUID? = null,
    ): JIO<List<EventRegistrationsViewRecord>> = Jooq.query {
        with(EVENT_REGISTRATIONS_VIEW) {
            selectFrom(this)
                .page(params, searchFields()) {
                    EVENT_ID.eq(eventId).and(clubId?.let { CLUB_ID.eq(it) } ?: DSL.trueCondition())
                }
                .fetch()
        }
    }

    fun findByEventAndClub(eventId: UUID, clubId: UUID) =
        EVENT_REGISTRATION.findOneBy { EVENT_REGISTRATION.EVENT.eq(eventId).and(EVENT_REGISTRATION.CLUB.eq(clubId)) }

    fun getRegistrationResult(eventId: UUID) = EVENT_REGISTRATION_RESULT_VIEW.selectOne { ID.eq(eventId) }

    fun getCompetitionRegistrationsForEventAndClub(
        eventId: UUID,
        clubId: UUID,
    ): JIO<List<EventRegistrationCompetitionSummaryData>> = Jooq.query {

        val teams = DSL.multiset(
            DSL.select(
                REGISTERED_COMPETITION_TEAM.TEAM_NAME,
                DSL.multiset(
                    DSL.selectFrom(REGISTERED_COMPETITION_TEAM_PARTICIPANT)
                        .where(REGISTERED_COMPETITION_TEAM_PARTICIPANT.TEAM_ID.eq(REGISTERED_COMPETITION_TEAM.ID))
                ).convertFrom { it.toList() }
            )
                .from(REGISTERED_COMPETITION_TEAM)
                .where(REGISTERED_COMPETITION_TEAM.COMPETITION.eq(COMPETITION_VIEW.ID))
                .and(REGISTERED_COMPETITION_TEAM.CLUB_ID.eq(clubId))
        ).convertFrom { result ->
            result.map {
                EventRegistrationCompetitionSummaryData.Team(
                    teamName = it.value1(),
                    participants = it.value2(),
                )
            }
        }

        select(
            COMPETITION_VIEW.IDENTIFIER,
            COMPETITION_VIEW.NAME,
            COMPETITION_VIEW.SHORT_NAME,
            teams,
        )
            .from(COMPETITION_VIEW)
            .where(COMPETITION_VIEW.EVENT.eq(eventId))
            .and(
                DSL.exists(
                    DSL.selectFrom(REGISTERED_COMPETITION_TEAM)
                        .where(REGISTERED_COMPETITION_TEAM.COMPETITION.eq(COMPETITION_VIEW.ID))
                        .and(REGISTERED_COMPETITION_TEAM.CLUB_ID.eq(clubId))
                )
            )
            .fetch {
                EventRegistrationCompetitionSummaryData(
                    identifier = it[COMPETITION_VIEW.IDENTIFIER]!!,
                    name = it[COMPETITION_VIEW.NAME]!!,
                    shortName = it[COMPETITION_VIEW.SHORT_NAME],
                    teams = it[teams],
                )
            }
    }

    fun getEventRegistrationDocuments(eventId: UUID): JIO<List<EventRegistrationDocumentTypeDto>?> = Jooq.query {

        val documents = selectDocumentsForEventRegistrationInfo()

        val documentTypes = selectDocumentTypesForEventRegistrationInfo(documents)

        select(
            documentTypes
        )
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne { it[documentTypes] }
    }

    fun getEventRegistrationInfo(eventId: UUID, type: OpenForRegistrationType): JIO<EventRegistrationInfoDto?> =
        Jooq.query {

            val eventDays = selectEventDaysForEventRegistrationInfo()

            val competitionDays = selectCompetitionDaysForEventRegistrationInfo()

            val fees = selectFeesForEventRegistrationInfo()

            val namedParticipants = selectNamedParticipantsForEventRegistrationInfo()

            val documents = selectDocumentsForEventRegistrationInfo()

            val documentTypes = selectDocumentTypesForEventRegistrationInfo(documents)

            val competitionsSingle = selectCompetitionsForEventRegistrationInfo(
                namedParticipants,
                competitionDays,
                fees,
                COMPETITION_VIEW.TOTAL_COUNT.eq(1),
                "competitionsSingle"
            )

            val competitionsTeam = selectCompetitionsForEventRegistrationInfo(
                namedParticipants,
                competitionDays,
                fees,
                COMPETITION_VIEW.TOTAL_COUNT.greaterThan(1),
                "competitionTeam"
            )

            select(
                EVENT.NAME,
                EVENT.DESCRIPTION,
                EVENT.LOCATION,
                eventDays,
                documentTypes,
                competitionsSingle,
                competitionsTeam
            )
                .from(EVENT)
                .where(EVENT.ID.eq(eventId))
                .fetch {
                    EventRegistrationInfoDto(
                        type,
                        it[EVENT.NAME]!!,
                        it[EVENT.DESCRIPTION],
                        it[EVENT.LOCATION],
                        it[eventDays],
                        it[documentTypes],
                        it[competitionsSingle],
                        it[competitionsTeam],
                    )
                }.firstOrNull()

        }

    enum class RegistrationFilter {
        REGULAR,
        LATE,
        ALL,
    }

    fun getLockedEventRegistration(eventId: UUID, clubId: UUID, type: OpenForRegistrationType) = Jooq.query {

        val filter = when (type) {
            OpenForRegistrationType.REGULAR -> RegistrationFilter.LATE
            OpenForRegistrationType.LATE -> RegistrationFilter.REGULAR
            OpenForRegistrationType.CLOSED -> RegistrationFilter.ALL
        }

        val fees = selectFeesForEventRegistration()
        // Nur zum Weiterreichen - die gesperrte Ansicht zeigt materialRequests nicht an, aber die
        // select-Funktionen brauchen dieselbe Field-Instanz wie fees/namedParticipants.
        val materialRequests = selectMaterialRequestsForRegistration()

        val singleCompetitions = selectSingleCompetitionsForEventRegistration(
            fees,
            materialRequests,
            condition = when (filter) {
                RegistrationFilter.REGULAR -> COMPETITION_REGISTRATION.IS_LATE.isFalse
                RegistrationFilter.LATE -> COMPETITION_REGISTRATION.IS_LATE.isTrue
                RegistrationFilter.ALL -> DSL.trueCondition()
            }.or(competitionRgistrationReferenced())
        ) {
            CompetitionRegistrationSingleLockedDto(
                it[COMPETITION_VIEW.ID]!!,
                it[fees],
                it[COMPETITION_REGISTRATION.IS_LATE]!!,
                it[COMPETITION_REGISTRATION.RATING_CATEGORY],
            )
        }

        val namedParticipants = selectNamedParticipantsForEventRegistration {
            CompetitionRegistrationNamedParticipantLockedDto(
                it[COMPETITION_REGISTRATION_NAMED_PARTICIPANT.NAMED_PARTICIPANT]!!,
                it[DSL.arrayAgg(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)].filterNotNull()
            )
        }

        val teams = selectTeamsForEventRegistration(
            fees,
            namedParticipants,
            materialRequests,
            clubId,
            condition = when (filter) {
                RegistrationFilter.REGULAR -> COMPETITION_REGISTRATION.IS_LATE.isFalse
                RegistrationFilter.LATE -> COMPETITION_REGISTRATION.IS_LATE.isTrue
                RegistrationFilter.ALL -> DSL.trueCondition()
            }.or(competitionRgistrationReferenced())
        ) {
            CompetitionRegistrationTeamLockedDto(
                it[COMPETITION_REGISTRATION.ID]!!,
                it[fees],
                it[namedParticipants],
                it[COMPETITION_REGISTRATION.IS_LATE]!!,
                it[COMPETITION_REGISTRATION.RATING_CATEGORY],
            )
        }

        val teamCompetitions = selectTeamCompetitionsForEventRegistration(teams) {
            CompetitionRegistrationLockedDto(
                it[COMPETITION_VIEW.ID]!!,
                it[teams],
            )
        }

        val participants = selectParticipantsForEventRegistration(singleCompetitions, clubId) {
            EventRegistrationParticipantLockedDto(
                id = it[PARTICIPANT.ID]!!,
                competitionsSingle = it[singleCompetitions],
            )
        }

        select(
            participants,
            teamCompetitions,
            EVENT_REGISTRATION.MESSAGE
        )
            .from(EVENT)
            .leftJoin(EVENT_REGISTRATION)
            .on(EVENT_REGISTRATION.EVENT.eq(EVENT.ID).and(EVENT_REGISTRATION.CLUB.eq(clubId)))
            .where(EVENT.ID.eq(eventId))
            .fetchOne {
                EventRegistrationLockedDto(
                    it[participants],
                    it[teamCompetitions]
                )
            }
    }

    fun getEventRegistrationForUpdate(eventId: UUID, clubId: UUID, type: OpenForRegistrationType) = Jooq.query {

        val filter = when (type) {
            OpenForRegistrationType.REGULAR -> RegistrationFilter.REGULAR
            OpenForRegistrationType.LATE -> RegistrationFilter.LATE
            OpenForRegistrationType.CLOSED -> null
        }

        if (filter == null) {
            EventRegistrationUpsertDto(emptyList(), emptyList(), null)
        } else {

            val fees = selectFeesForEventRegistration()
            val materialRequests = selectMaterialRequestsForRegistration()

            val singleCompetitions =
                selectSingleCompetitionsForEventRegistration(
                    fees,
                    materialRequests,
                    condition = when (filter) {
                        RegistrationFilter.REGULAR -> COMPETITION_REGISTRATION.IS_LATE.isFalse
                        RegistrationFilter.LATE -> COMPETITION_REGISTRATION.IS_LATE.isTrue
                        RegistrationFilter.ALL -> DSL.trueCondition()
                    }.and(competitionRgistrationReferenced().not())
                ) {
                    CompetitionRegistrationSingleUpsertDto(
                        it[COMPETITION_VIEW.ID]!!,
                        it[fees],
                        it[COMPETITION_REGISTRATION.RATING_CATEGORY],
                        it[COMPETITION_REGISTRATION.ID],
                        it[materialRequests],
                    )
                }

            val namedParticipants = selectNamedParticipantsForEventRegistration {
                CompetitionRegistrationNamedParticipantUpsertDto(
                    it[COMPETITION_REGISTRATION_NAMED_PARTICIPANT.NAMED_PARTICIPANT]!!,
                    it[DSL.arrayAgg(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)].filterNotNull()
                        .toList()
                )
            }

            val teams = selectTeamsForEventRegistration(
                fees,
                namedParticipants,
                materialRequests,
                clubId,
                condition = when (filter) {
                    RegistrationFilter.REGULAR -> COMPETITION_REGISTRATION.IS_LATE.isFalse
                    RegistrationFilter.LATE -> COMPETITION_REGISTRATION.IS_LATE.isTrue
                    RegistrationFilter.ALL -> DSL.trueCondition()
                }.and(competitionRgistrationReferenced().not())
            ) {
                CompetitionRegistrationTeamUpsertDto(
                    it[COMPETITION_REGISTRATION.ID]!!,
                    null,
                    it[fees],
                    it[namedParticipants],
                    it[COMPETITION_REGISTRATION.RATING_CATEGORY],
                    materialRequests = it[materialRequests],
                )
            }

            val teamCompetitions = selectTeamCompetitionsForEventRegistration(teams) {
                CompetitionRegistrationUpsertDto(
                    it[COMPETITION_VIEW.ID]!!,
                    it[teams],
                )
            }

            val participants = selectParticipantsForEventRegistration(singleCompetitions, clubId) {
                EventRegistrationParticipantUpsertDto(
                    id = it[PARTICIPANT.ID]!!,
                    isNew = false,
                    hasChanged = false,
                    firstname = it[PARTICIPANT.FIRSTNAME]!!,
                    lastname = it[PARTICIPANT.LASTNAME]!!,
                    year = it[PARTICIPANT.YEAR]!!,
                    gender = it[PARTICIPANT.GENDER]!!,
                    email = it[PARTICIPANT.EMAIL],
                    external = it[PARTICIPANT.EXTERNAL],
                    externalClubName = it[PARTICIPANT.EXTERNAL_CLUB_NAME],
                    competitionsSingle = it[singleCompetitions],
                    foreignClubName = it.get("foreign_club_name", String::class.java),
                )
            }

            select(
                participants,
                teamCompetitions,
                EVENT_REGISTRATION.MESSAGE
            )
                .from(EVENT)
                .leftJoin(EVENT_REGISTRATION)
                .on(EVENT_REGISTRATION.EVENT.eq(EVENT.ID).and(EVENT_REGISTRATION.CLUB.eq(clubId)))
                .where(EVENT.ID.eq(eventId))
                .fetchOne {
                    EventRegistrationUpsertDto(
                        it[participants],
                        it[teamCompetitions],
                        it[EVENT_REGISTRATION.MESSAGE]
                    )
                }
        }
    }

    private fun selectDocumentTypesForEventRegistrationInfo(
        documents: Field<MutableList<EventRegistrationDocumentFileDto>>,
    ) = DSL.select(
        EVENT_DOCUMENT_TYPE.ID,
        EVENT_DOCUMENT_TYPE.NAME,
        EVENT_DOCUMENT_TYPE.DESCRIPTION,
        EVENT_DOCUMENT_TYPE.CONFIRMATION_REQUIRED,
        documents
    ).from(EVENT_DOCUMENT_TYPE)
        .join(EVENT_DOCUMENT).on(EVENT_DOCUMENT.EVENT_DOCUMENT_TYPE.eq(EVENT_DOCUMENT_TYPE.ID))
        .where(EVENT_DOCUMENT.EVENT.eq(EVENT.ID))
        .groupBy(EVENT_DOCUMENT_TYPE.ID, EVENT_DOCUMENT_TYPE.NAME, EVENT_DOCUMENT_TYPE.CONFIRMATION_REQUIRED)
        .orderBy(EVENT_DOCUMENT_TYPE.CONFIRMATION_REQUIRED.desc(), EVENT_DOCUMENT_TYPE.NAME)
        .asMultiset("documentTypes")
        .convertFrom {
            it.map {
                EventRegistrationDocumentTypeDto(
                    it[EVENT_DOCUMENT_TYPE.ID]!!,
                    it[EVENT_DOCUMENT_TYPE.NAME]!!,
                    it[EVENT_DOCUMENT_TYPE.DESCRIPTION],
                    it[EVENT_DOCUMENT_TYPE.CONFIRMATION_REQUIRED]!!,
                    it[documents]
                )
            }
        }

    private fun selectDocumentsForEventRegistrationInfo() = DSL.select(
        EVENT_DOCUMENT.ID,
        EVENT_DOCUMENT.NAME,
        EVENT_DOCUMENT_TYPE.CONFIRMATION_REQUIRED
    ).from(EVENT_DOCUMENT)
        .where(EVENT_DOCUMENT.EVENT_DOCUMENT_TYPE.eq(EVENT_DOCUMENT_TYPE.ID))
        .and(EVENT_DOCUMENT.EVENT.eq(EVENT.ID))
        .asMultiset("documents")
        .convertFrom {
            it.map {
                EventRegistrationDocumentFileDto(
                    it[EVENT_DOCUMENT.ID]!!,
                    it[EVENT_DOCUMENT.NAME]!!,
                )
            }
        }

    private fun selectCompetitionsForEventRegistrationInfo(
        namedParticipants: Field<MutableList<EventRegistrationNamedParticipantDto>>,
        competitionDays: Field<MutableList<UUID>>,
        fees: Field<MutableList<EventRegistrationFeeDto>>,
        condition: Condition,
        alias: String
    ) = run {
        val materialDemands = selectMaterialDemandsForEventRegistrationInfo()

        DSL.select(
            COMPETITION_VIEW.ID,
            COMPETITION_VIEW.IDENTIFIER,
            COMPETITION_VIEW.NAME,
            COMPETITION_VIEW.SHORT_NAME,
            COMPETITION_VIEW.DESCRIPTION,
            COMPETITION_VIEW.CATEGORY_NAME,
            COMPETITION_VIEW.LATE_REGISTRATION_ALLOWED,
            COMPETITION_VIEW.RATING_CATEGORY_REQUIRED,
            namedParticipants,
            fees,
            competitionDays,
            materialDemands,
        )
            .from(COMPETITION_VIEW)
            .where(COMPETITION_VIEW.EVENT.eq(EVENT.ID))
            .and(condition)
            .orderBy(COMPETITION_VIEW.NAME)
            .asMultiset(alias)
            .convertFrom {
                it.map {
                    EventRegistrationCompetitionDto(
                        it[COMPETITION_VIEW.ID]!!,
                        it[COMPETITION_VIEW.IDENTIFIER]!!,
                        it[COMPETITION_VIEW.NAME]!!,
                        it[COMPETITION_VIEW.SHORT_NAME],
                        it[COMPETITION_VIEW.DESCRIPTION],
                        it[COMPETITION_VIEW.CATEGORY_NAME],
                        it[namedParticipants],
                        it[fees],
                        it[competitionDays],
                        it[COMPETITION_VIEW.LATE_REGISTRATION_ALLOWED]!!,
                        it[COMPETITION_VIEW.RATING_CATEGORY_REQUIRED]!!,
                        it[materialDemands],
                    )
                }
            }
    }

    /**
     * Bedarf am Wettkampf mit den Angeboten der eingeladenen Anbieter dazu - verschachteltes
     * Multiset wie bei `teams`/`participants` in [getCompetitionRegistrationsForEventAndClub].
     * `capacity` ist ein Platzhalter, siehe [EventRegistrationMaterialOfferDto].
     */
    private fun selectMaterialDemandsForEventRegistrationInfo() = run {
        val offers = DSL.select(
            MATERIAL_OFFER.ID,
            MATERIAL_OFFER.MATERIAL_PROVIDER,
            MATERIAL_PROVIDER.NAME,
            MATERIAL_OFFER.PRICE_TEXT,
            EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED,
        )
            .from(MATERIAL_OFFER)
            .join(MATERIAL_PROVIDER).on(MATERIAL_PROVIDER.ID.eq(MATERIAL_OFFER.MATERIAL_PROVIDER))
            .join(EVENT_HAS_MATERIAL_PROVIDER).on(
                EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(MATERIAL_OFFER.EVENT)
                    .and(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(MATERIAL_OFFER.MATERIAL_PROVIDER))
            )
            .where(MATERIAL_OFFER.EVENT.eq(EVENT.ID))
            // Nur zugesagte Angebote: Ein Bedarf des Ausrichters, der noch wartet oder abgelehnt ist,
            // ist für Vereine kein Angebot (ADR-0142).
            .and(MATERIAL_OFFER.STATUS.eq(MaterialOfferStatus.ACTIVE.name))
            // ... und nur von Anbietern, die die Einladung angenommen haben.
            .and(EVENT_HAS_MATERIAL_PROVIDER.STATUS.eq(MaterialInvitationStatus.ACCEPTED.name))
            .and(MATERIAL_OFFER.MATERIAL_TYPE.eq(MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.MATERIAL_TYPE))
            .orderBy(MATERIAL_PROVIDER.NAME)
            .asMultiset("offers")
            .convertFrom {
                it!!.map {
                    EventRegistrationMaterialOfferDto(
                        offerId = it[MATERIAL_OFFER.ID]!!,
                        providerId = it[MATERIAL_OFFER.MATERIAL_PROVIDER]!!,
                        providerName = it[MATERIAL_PROVIDER.NAME]!!,
                        priceText = it[MATERIAL_OFFER.PRICE_TEXT],
                        // Platzhalter - siehe KDoc oben.
                        capacity = MaterialCapacityLevel.GREEN,
                        requestsClosed = it[EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED]!!,
                    )
                }
            }

        DSL.select(
            MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.MATERIAL_TYPE,
            MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.NAME,
            MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.CATEGORY,
            MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.COUNT,
            offers,
        )
            .from(MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES)
            .where(MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.COMPETITION_PROPERTIES.eq(COMPETITION_VIEW.PROPERTIES_ID))
            .orderBy(MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.NAME)
            .asMultiset("materialDemands")
            .convertFrom {
                it!!.map {
                    EventRegistrationMaterialDemandDto(
                        materialType = it[MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.MATERIAL_TYPE]!!,
                        name = it[MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.NAME]!!,
                        category = MaterialCategory.valueOf(it[MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.CATEGORY]!!),
                        count = it[MATERIAL_DEMAND_FOR_COMPETITION_PROPERTIES.COUNT]!!,
                        offers = it[offers],
                    )
                }
            }
    }

    private fun selectNamedParticipantsForEventRegistrationInfo() = DSL.select(
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.ID,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.NAME,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.DESCRIPTION,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_MALES,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_FEMALES,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_NON_BINARY,
        NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_MIXED
    )
        .from(NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES)
        .where(NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COMPETITION_ID.eq(COMPETITION_VIEW.ID))
        .orderBy(NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.NAME)
        .asMultiset("namedParticipants")
        .convertFrom {
            it!!.map {
                EventRegistrationNamedParticipantDto(
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.ID]!!,
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.NAME]!!,
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.DESCRIPTION],
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_MALES]!!,
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_FEMALES]!!,
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_NON_BINARY]!!,
                    it[NAMED_PARTICIPANT_FOR_COMPETITION_PROPERTIES.COUNT_MIXED]!!,
                )
            }
        }

    private fun selectFeesForEventRegistrationInfo() = DSL.select(
        FEE_FOR_COMPETITION.ID,
        FEE_FOR_COMPETITION.NAME,
        FEE_FOR_COMPETITION.DESCRIPTION,
        FEE_FOR_COMPETITION.REQUIRED,
        FEE_FOR_COMPETITION.AMOUNT,
        FEE_FOR_COMPETITION.LATE_AMOUNT,
    )
        .from(FEE_FOR_COMPETITION)
        .where(COMPETITION_VIEW.ID.eq(FEE_FOR_COMPETITION.COMPETITION_ID))
        .orderBy(FEE_FOR_COMPETITION.REQUIRED, FEE_FOR_COMPETITION.NAME)
        .asMultiset("fees")
        .convertFrom {
            it!!.map {
                EventRegistrationFeeDto(
                    it[FEE_FOR_COMPETITION.ID]!!,
                    it[FEE_FOR_COMPETITION.NAME]!!,
                    it[FEE_FOR_COMPETITION.DESCRIPTION],
                    it[FEE_FOR_COMPETITION.REQUIRED]!!,
                    it[FEE_FOR_COMPETITION.AMOUNT]!!,
                    it[FEE_FOR_COMPETITION.LATE_AMOUNT]
                )
            }
        }

    private fun selectCompetitionDaysForEventRegistrationInfo() = DSL.select(
        EVENT_DAY_HAS_COMPETITION.EVENT_DAY,
    )
        .from(EVENT_DAY_HAS_COMPETITION)
        .where(EVENT_DAY_HAS_COMPETITION.COMPETITION.eq(COMPETITION_VIEW.ID))
        .asMultiset("competitionDays")
        .convertFrom { it.map { it[EVENT_DAY_HAS_COMPETITION.EVENT_DAY]!! } }

    private fun selectEventDaysForEventRegistrationInfo() = DSL.select(
        EVENT_DAY.ID,
        EVENT_DAY.NAME,
        EVENT_DAY.DATE,
        EVENT_DAY.DESCRIPTION
    )
        .from(EVENT_DAY)
        .where(EVENT_DAY.EVENT.eq(EVENT.ID))
        .asMultiset("eventDays")
        .convertFrom {
            it.map {
                EventRegistrationDayDto(
                    it[EVENT_DAY.ID]!!,
                    it[EVENT_DAY.DATE]!!,
                    it[EVENT_DAY.NAME],
                    it[EVENT_DAY.DESCRIPTION],
                )
            }
        }


    /** Personen, die der Verein an der Veranstaltung der äußeren Abfrage ([EVENT]) gemeldet hat. */
    private fun registeredByClubAtEvent(clubId: UUID): Condition = PARTICIPANT.ID.`in`(
        DSL.select(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)
            .from(COMPETITION_REGISTRATION_NAMED_PARTICIPANT)
            .join(COMPETITION_REGISTRATION)
            .on(COMPETITION_REGISTRATION.ID.eq(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION))
            .join(EVENT_REGISTRATION).on(EVENT_REGISTRATION.ID.eq(COMPETITION_REGISTRATION.EVENT_REGISTRATION))
            .where(EVENT_REGISTRATION.EVENT.eq(EVENT.ID))
            .and(EVENT_REGISTRATION.CLUB.eq(clubId))
    )

    /** Verein der Person, wenn sie nicht zum meldenden Verein gehört (sonst `null`). */
    fun foreignClubName(clubId: UUID): Field<String?> = DSL.`when`(
        ParticipantRepo.belongsToClubCondition(clubId).not(),
        DSL.select(CLUB.NAME).from(CLUB).where(CLUB.ID.eq(PARTICIPANT.CLUB)).asField<String>(),
    ).`as`("foreign_club_name")

    private fun <A, SC> selectParticipantsForEventRegistration(
        singleCompetitions: Field<MutableList<SC>>,
        clubId: UUID,
        convert: (Record) -> A,
    ) = DSL.select(
        PARTICIPANT.ID,
        PARTICIPANT.FIRSTNAME,
        PARTICIPANT.LASTNAME,
        PARTICIPANT.YEAR,
        PARTICIPANT.GENDER,
        PARTICIPANT.EXTERNAL,
        PARTICIPANT.EXTERNAL_CLUB_NAME,
        PARTICIPANT.EMAIL,
        foreignClubName(clubId),
        singleCompetitions
    )
        .from(PARTICIPANT)
        // Der volle Vereinsbestand, nicht nur die eigenen Mitglieder (Migration V202608142000).
        // Das Meldeformular ist ein Vollersatz: Wer beim Wiederoeffnen nicht mehr in dieser Liste
        // steht, verschwindet beim naechsten Speichern aus der Meldung. Eine ueber den
        // Zweitverein gemeldete Person wuerde also stillschweigend wieder herausfallen.
        // Dazu jede Person eines anderen Vereins, die der Verein an dieser Veranstaltung schon
        // gemeldet hat (Schalter „Personen anderer Vereine melden"): Sonst zeigt das Formular
        // ein vereinsgemischtes Boot ohne sie, und das erneute Speichern scheitert (R-16).
        .where(ParticipantRepo.belongsToClubCondition(clubId).or(registeredByClubAtEvent(clubId)))
        .orderBy(PARTICIPANT.FIRSTNAME, PARTICIPANT.LASTNAME)
        .asMultiset("participants")
        .convertFrom {
            it!!.map { convert(it) }
        }

    private fun <A, T> selectTeamCompetitionsForEventRegistration(
        teams: Field<MutableList<T>>,
        convert: (Record) -> A
    ) =
        DSL.select(
            COMPETITION_VIEW.ID,
            teams
        ).from(COMPETITION_VIEW)
            .where(COMPETITION_VIEW.TOTAL_COUNT.greaterThan(1))
            .and(COMPETITION_VIEW.EVENT.eq(EVENT.ID))
            .orderBy(COMPETITION_VIEW.NAME)
            .asMultiset("teamCompetitions")
            .convertFrom {
                it!!.map { convert(it) }
            }


    // materialRequests wird vom Aufrufer übergeben (wie fees/namedParticipants) statt hier selbst
    // gebaut - nur so kann der convert-Callback des Aufrufers dieselbe Field-Instanz zum Auslesen
    // aus dem Record verwenden.
    private fun <A, NP> selectTeamsForEventRegistration(
        fees: Field<MutableList<UUID>>,
        namedParticipants: Field<MutableList<NP>>,
        materialRequests: Field<MutableList<MaterialRequestDto>>,
        clubId: UUID,
        condition: Condition,
        convert: (Record) -> A
    ) = DSL.select(
        COMPETITION_REGISTRATION.ID,
        COMPETITION_REGISTRATION.IS_LATE,
        COMPETITION_REGISTRATION.RATING_CATEGORY,
        fees,
        namedParticipants,
        materialRequests,
    )
        .from(COMPETITION_REGISTRATION)
        .where(COMPETITION_REGISTRATION.COMPETITION.eq(COMPETITION_VIEW.ID))
        .and(COMPETITION_REGISTRATION.CLUB.eq(clubId))
        .and(condition)
        .asMultiset("teams")
        .convertFrom {
            it!!.map { convert(it) }
        }

    /**
     * Materialanfragen einer Meldung, mit aufgelöstem Namen und Anbieter - nur zum Lesen im
     * Anmelde-Template ([CompetitionRegistrationTeamUpsertDto], [CompetitionRegistrationSingleUpsertDto]).
     * `material_request.competition_registration` hat bewusst keinen Fremdschlüssel (Task 1.1/3.0),
     * der Gleichheitsvergleich hier funktioniert trotzdem wie ein normaler Join.
     */
    private fun selectMaterialRequestsForRegistration() = DSL.select(
        MATERIAL_REQUEST.ID,
        MATERIAL_REQUEST.COMPETITION_REGISTRATION,
        MATERIAL_REQUEST.MATERIAL_OFFER,
        MATERIAL_OFFER.MATERIAL_TYPE,
        MATERIAL_TYPE.NAME,
        MATERIAL_TYPE.CATEGORY,
        MATERIAL_OFFER.MATERIAL_PROVIDER,
        MATERIAL_PROVIDER.NAME,
        MATERIAL_REQUEST.COUNT,
        MATERIAL_REQUEST.STATUS,
        MATERIAL_REQUEST.DECISION_NOTE,
        MATERIAL_REQUEST.REQUESTED_AT,
        MATERIAL_REQUEST.DECIDED_AT,
    )
        .from(MATERIAL_REQUEST)
        .join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER))
        .join(MATERIAL_TYPE).on(MATERIAL_TYPE.ID.eq(MATERIAL_OFFER.MATERIAL_TYPE))
        .join(MATERIAL_PROVIDER).on(MATERIAL_PROVIDER.ID.eq(MATERIAL_OFFER.MATERIAL_PROVIDER))
        .where(MATERIAL_REQUEST.COMPETITION_REGISTRATION.eq(COMPETITION_REGISTRATION.ID))
        .asMultiset("materialRequests")
        .convertFrom {
            it!!.map {
                MaterialRequestDto(
                    id = it[MATERIAL_REQUEST.ID]!!,
                    competitionRegistration = it[MATERIAL_REQUEST.COMPETITION_REGISTRATION]!!,
                    materialOffer = it[MATERIAL_REQUEST.MATERIAL_OFFER]!!,
                    materialType = it[MATERIAL_OFFER.MATERIAL_TYPE]!!,
                    materialTypeName = it[MATERIAL_TYPE.NAME]!!,
                    category = MaterialCategory.valueOf(it[MATERIAL_TYPE.CATEGORY]!!),
                    providerId = it[MATERIAL_OFFER.MATERIAL_PROVIDER]!!,
                    providerName = it[MATERIAL_PROVIDER.NAME]!!,
                    count = it[MATERIAL_REQUEST.COUNT]!!,
                    status = MaterialRequestStatus.valueOf(it[MATERIAL_REQUEST.STATUS]!!),
                    decisionNote = it[MATERIAL_REQUEST.DECISION_NOTE],
                    requestedAt = it[MATERIAL_REQUEST.REQUESTED_AT]!!,
                    decidedAt = it[MATERIAL_REQUEST.DECIDED_AT],
                )
            }
        }

    private fun <A> selectNamedParticipantsForEventRegistration(
        convert: (Record) -> A
    ) = DSL.select(
        COMPETITION_REGISTRATION_NAMED_PARTICIPANT.NAMED_PARTICIPANT,
        DSL.arrayAgg(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT)
    )
        .from(COMPETITION_REGISTRATION_NAMED_PARTICIPANT)
        .join(NAMED_PARTICIPANT)
        .on(NAMED_PARTICIPANT.ID.eq(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.NAMED_PARTICIPANT))
        .where(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION.eq(COMPETITION_REGISTRATION.ID))
        .groupBy(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.NAMED_PARTICIPANT, NAMED_PARTICIPANT.NAME)
        .orderBy(NAMED_PARTICIPANT.NAME)
        .asMultiset("namedParticipants")
        .convertFrom {
            it!!.map { convert(it) }
        }

    private fun <A> selectSingleCompetitionsForEventRegistration(
        fees: Field<MutableList<UUID>>,
        materialRequests: Field<MutableList<MaterialRequestDto>>,
        condition: Condition,
        convert: (Record) -> A,
    ) = DSL.select(
        COMPETITION_VIEW.ID,
        COMPETITION_REGISTRATION.ID,
        COMPETITION_REGISTRATION.IS_LATE,
        COMPETITION_REGISTRATION.RATING_CATEGORY,
        fees,
        materialRequests,
    ).from(COMPETITION_VIEW)
        .join(COMPETITION_REGISTRATION).on(COMPETITION_REGISTRATION.COMPETITION.eq(COMPETITION_VIEW.ID))
        .join(COMPETITION_REGISTRATION_NAMED_PARTICIPANT).on(
            COMPETITION_REGISTRATION_NAMED_PARTICIPANT.COMPETITION_REGISTRATION.eq(
                COMPETITION_REGISTRATION.ID
            )
        )
        .where(COMPETITION_VIEW.TOTAL_COUNT.eq(1))
        .and(COMPETITION_REGISTRATION_NAMED_PARTICIPANT.PARTICIPANT.eq(PARTICIPANT.ID))
        .and(COMPETITION_VIEW.EVENT.eq(EVENT.ID))
        .and(condition)
        .asMultiset("singleCompetitions")
        .convertFrom {
            it!!.map { convert(it) }
        }

    private fun selectFeesForEventRegistration() = DSL.select(
        COMPETITION_REGISTRATION_OPTIONAL_FEE.FEE
    ).from(COMPETITION_REGISTRATION_OPTIONAL_FEE)
        .where(COMPETITION_REGISTRATION_OPTIONAL_FEE.COMPETITION_REGISTRATION.eq(COMPETITION_REGISTRATION.ID))
        .asMultiset("fees")
        .convertFrom { it.map { it[COMPETITION_REGISTRATION_OPTIONAL_FEE.FEE] } }

}