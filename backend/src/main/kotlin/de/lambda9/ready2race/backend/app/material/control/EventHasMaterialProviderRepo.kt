package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER_CLAIM
import java.time.LocalDateTime
import de.lambda9.ready2race.backend.app.material.entity.EventMaterialProviderDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderEventDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageStatus
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.findOneBy
import de.lambda9.ready2race.backend.database.generated.tables.records.EventHasMaterialProviderRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DAY
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_HAS_MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_ASSIGNMENT
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_DAMAGE
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_ITEM
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_OFFER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_REQUEST
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.database.update
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.time.LocalDate
import java.util.UUID

object EventHasMaterialProviderRepo {

    fun create(record: EventHasMaterialProviderRecord) = EVENT_HAS_MATERIAL_PROVIDER.insert(record)

    fun exists(eventId: UUID, providerId: UUID) = EVENT_HAS_MATERIAL_PROVIDER.exists {
        EVENT.eq(eventId).and(MATERIAL_PROVIDER.eq(providerId))
    }

    fun get(eventId: UUID, providerId: UUID) = EVENT_HAS_MATERIAL_PROVIDER.findOneBy {
        EVENT.eq(eventId).and(MATERIAL_PROVIDER.eq(providerId))
    }

    fun update(eventId: UUID, providerId: UUID, f: EventHasMaterialProviderRecord.() -> Unit) =
        EVENT_HAS_MATERIAL_PROVIDER.update(f) { EVENT.eq(eventId).and(MATERIAL_PROVIDER.eq(providerId)) }

    fun delete(eventId: UUID, providerId: UUID) = EVENT_HAS_MATERIAL_PROVIDER.delete {
        EVENT.eq(eventId).and(MATERIAL_PROVIDER.eq(providerId))
    }

    /** Hat der Anbieter die Einladung angenommen? Voraussetzung für Angebote, Entscheidung und Zuteilung. */
    fun isAccepted(eventId: UUID, providerId: UUID) = EVENT_HAS_MATERIAL_PROVIDER.exists {
        EVENT.eq(eventId).and(MATERIAL_PROVIDER.eq(providerId)).and(STATUS.eq(MaterialInvitationStatus.ACCEPTED.name))
    }

    /** Die Veranstaltungen, zu denen dieser Anbieter eingeladen ist - für den Änderungsmarker. */
    fun eventIdsForProvider(providerId: UUID): JIO<List<UUID>> = Jooq.query {
        select(EVENT_HAS_MATERIAL_PROVIDER.EVENT)
            .from(EVENT_HAS_MATERIAL_PROVIDER)
            .where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(providerId))
            .fetch { it.value1()!! }
    }

    /**
     * Anfragen, die an Angeboten dieses Anbieters für diese Veranstaltung hängen - verhindert das
     * Ausladen, obwohl die Fremdschlüsselkette selbst kaskadiert löschen würde (Anfragen sind
     * fachliche Daten, kein reiner Verweis).
     */
    fun hasRequests(eventId: UUID, providerId: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(
            MATERIAL_REQUEST.join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER)),
            MATERIAL_OFFER.EVENT.eq(eventId).and(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(providerId))
        )
    }

    /** Vertritt der Ausrichter der Veranstaltung den Anbieter (von ihm angelegt, noch nicht übernommen)? */
    private fun managed(createdBy: UUID?, confirmedAt: LocalDateTime?, organizer: UUID?): Boolean =
        createdBy != null && confirmedAt == null && createdBy == organizer

    /** Eingeladene Anbieter einer Veranstaltung mit den Zählern für die Veranstalter-Übersicht. */
    fun listForEvent(eventId: UUID): JIO<List<EventMaterialProviderDto>> = Jooq.query {
        val openRequests = DSL.field(
            DSL.select(DSL.count())
                .from(MATERIAL_REQUEST)
                .join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER))
                // Nur Anfragen mit existierender Meldung - dieselbe Menge, die das Dashboard des
                // Anbieters zeigt (material_request_view joint die Meldung).
                .join(COMPETITION_REGISTRATION).on(COMPETITION_REGISTRATION.ID.eq(MATERIAL_REQUEST.COMPETITION_REGISTRATION))
                .where(
                    MATERIAL_OFFER.EVENT.eq(eventId)
                        .and(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(MATERIAL_PROVIDER.ID))
                        .and(MATERIAL_REQUEST.STATUS.eq(MaterialRequestStatus.REQUESTED.name))
                )
        ).`as`("open_requests")

        val openDamages = DSL.field(
            DSL.select(DSL.count())
                .from(MATERIAL_DAMAGE)
                .join(MATERIAL_ITEM).on(MATERIAL_ITEM.ID.eq(MATERIAL_DAMAGE.MATERIAL_ITEM))
                .where(
                    MATERIAL_ITEM.MATERIAL_PROVIDER.eq(MATERIAL_PROVIDER.ID)
                        .and(MATERIAL_DAMAGE.STATUS.eq(MaterialDamageStatus.REPORTED.name))
                        // Nur Schäden mit Bezug zu dieser Veranstaltung: verursacht von einer ihrer
                        // Meldungen oder an einem Stück, das hier zugeteilt ist. Die offenen Schäden der
                        // ganzen Flotte stehen in der Akte des Anbieters, nicht an der Veranstaltung.
                        .and(
                            DSL.exists(
                                DSL.selectOne()
                                    .from(COMPETITION_REGISTRATION)
                                    .join(COMPETITION).on(COMPETITION.ID.eq(COMPETITION_REGISTRATION.COMPETITION))
                                    .where(COMPETITION_REGISTRATION.ID.eq(MATERIAL_DAMAGE.CAUSED_BY_REGISTRATION))
                                    .and(COMPETITION.EVENT.eq(eventId))
                            ).or(
                                DSL.exists(
                                    DSL.selectOne()
                                        .from(MATERIAL_ASSIGNMENT)
                                        .join(MATERIAL_REQUEST).on(MATERIAL_REQUEST.ID.eq(MATERIAL_ASSIGNMENT.MATERIAL_REQUEST))
                                        .join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER))
                                        .where(MATERIAL_ASSIGNMENT.MATERIAL_ITEM.eq(MATERIAL_DAMAGE.MATERIAL_ITEM))
                                        .and(MATERIAL_OFFER.EVENT.eq(eventId))
                                )
                            )
                        )
                )
        ).`as`("open_damages")

        val openDemands = DSL.field(
            DSL.select(DSL.count())
                .from(MATERIAL_OFFER)
                .where(
                    MATERIAL_OFFER.EVENT.eq(eventId)
                        .and(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(MATERIAL_PROVIDER.ID))
                        .and(MATERIAL_OFFER.STATUS.eq(MaterialOfferStatus.PROPOSED.name))
                )
        ).`as`("open_demands")

        select(
            MATERIAL_PROVIDER.ID, MATERIAL_PROVIDER.NAME, EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED, openRequests, openDamages, openDemands,
            EVENT_HAS_MATERIAL_PROVIDER.STATUS, EVENT_HAS_MATERIAL_PROVIDER.CREATED_AT, EVENT_HAS_MATERIAL_PROVIDER.MESSAGE,
            EVENT_HAS_MATERIAL_PROVIDER.RESPONDED_AT, EVENT_HAS_MATERIAL_PROVIDER.RESPONSE_NOTE,
            MATERIAL_PROVIDER.CREATED_BY_ORGANIZER, MATERIAL_PROVIDER.CONFIRMED_AT, MATERIAL_PROVIDER.CONTACT_EMAIL,
            EVENT.ORGANIZER, MATERIAL_PROVIDER_CLAIM.EXPIRES_AT,
        )
            .from(EVENT_HAS_MATERIAL_PROVIDER)
            .join(MATERIAL_PROVIDER).on(MATERIAL_PROVIDER.ID.eq(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER))
            .join(EVENT).on(EVENT.ID.eq(EVENT_HAS_MATERIAL_PROVIDER.EVENT))
            .leftJoin(MATERIAL_PROVIDER_CLAIM).on(MATERIAL_PROVIDER_CLAIM.MATERIAL_PROVIDER.eq(MATERIAL_PROVIDER.ID))
            .where(EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(eventId))
            .orderBy(MATERIAL_PROVIDER.NAME)
            .fetch { r ->
                EventMaterialProviderDto(
                    materialProvider = r[MATERIAL_PROVIDER.ID]!!,
                    name = r[MATERIAL_PROVIDER.NAME]!!,
                    requestsClosed = r[EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED]!!,
                    openRequests = r[openRequests] ?: 0,
                    openDamages = r[openDamages] ?: 0,
                    openDemands = r[openDemands] ?: 0,
                    status = MaterialInvitationStatus.valueOf(r[EVENT_HAS_MATERIAL_PROVIDER.STATUS]!!),
                    invitedAt = r[EVENT_HAS_MATERIAL_PROVIDER.CREATED_AT]!!,
                    message = r[EVENT_HAS_MATERIAL_PROVIDER.MESSAGE],
                    respondedAt = r[EVENT_HAS_MATERIAL_PROVIDER.RESPONDED_AT],
                    responseNote = r[EVENT_HAS_MATERIAL_PROVIDER.RESPONSE_NOTE],
                    managedByOrganizer = managed(r[MATERIAL_PROVIDER.CREATED_BY_ORGANIZER], r[MATERIAL_PROVIDER.CONFIRMED_AT], r[EVENT.ORGANIZER]),
                    claimEmail = r[MATERIAL_PROVIDER.CONTACT_EMAIL]
                        .takeIf { managed(r[MATERIAL_PROVIDER.CREATED_BY_ORGANIZER], r[MATERIAL_PROVIDER.CONFIRMED_AT], r[EVENT.ORGANIZER]) },
                    claimExpiresAt = r[MATERIAL_PROVIDER_CLAIM.EXPIRES_AT]?.takeIf { it.isAfter(LocalDateTime.now()) },
                )
            }
    }

    /**
     * Veranstaltungen, zu denen ein Anbieter eingeladen ist - seine Veranstaltungswahl, mit Datum und
     * offener Arbeit je Veranstaltung. Die nächste zuerst: kommende und laufende aufsteigend nach dem
     * ersten Tag, danach die vergangenen (jüngste zuerst), ohne Tage zuletzt. Eine abgelehnte Einladung
     * steht nicht in der Liste: Dort wirkt der Anbieter nicht mehr (`Access.applies`).
     */
    fun listForProvider(providerId: UUID, today: LocalDate): JIO<List<MaterialProviderEventDto>> = Jooq.query {
        val dateFrom = DSL.field(
            DSL.select(DSL.min(EVENT_DAY.DATE)).from(EVENT_DAY).where(EVENT_DAY.EVENT.eq(EVENT.ID))
        ).`as`("date_from")
        val dateTo = DSL.field(
            DSL.select(DSL.max(EVENT_DAY.DATE)).from(EVENT_DAY).where(EVENT_DAY.EVENT.eq(EVENT.ID))
        ).`as`("date_to")
        val openRequests = DSL.field(
            DSL.select(DSL.count())
                .from(MATERIAL_REQUEST)
                .join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER))
                .join(COMPETITION_REGISTRATION).on(COMPETITION_REGISTRATION.ID.eq(MATERIAL_REQUEST.COMPETITION_REGISTRATION))
                .where(
                    MATERIAL_OFFER.EVENT.eq(EVENT.ID)
                        .and(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(providerId))
                        .and(MATERIAL_REQUEST.STATUS.eq(MaterialRequestStatus.REQUESTED.name))
                )
        ).`as`("open_requests")

        val openDemands = DSL.field(
            DSL.select(DSL.count())
                .from(MATERIAL_OFFER)
                .where(
                    MATERIAL_OFFER.EVENT.eq(EVENT.ID)
                        .and(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(providerId))
                        .and(MATERIAL_OFFER.STATUS.eq(MaterialOfferStatus.PROPOSED.name))
                )
        ).`as`("open_demands")

        select(
            EVENT.ID, EVENT.NAME, EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED, dateFrom, dateTo, openRequests, openDemands,
            EVENT_HAS_MATERIAL_PROVIDER.STATUS, EVENT_HAS_MATERIAL_PROVIDER.CREATED_AT, EVENT_HAS_MATERIAL_PROVIDER.MESSAGE,
            ORGANIZER.NAME,
        )
            .from(EVENT_HAS_MATERIAL_PROVIDER)
            .join(EVENT).on(EVENT.ID.eq(EVENT_HAS_MATERIAL_PROVIDER.EVENT))
            .leftJoin(ORGANIZER).on(ORGANIZER.ID.eq(EVENT.ORGANIZER))
            .where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(providerId))
            .and(EVENT_HAS_MATERIAL_PROVIDER.STATUS.`in`(MaterialInvitationStatus.OPEN))
            .fetch { r ->
                MaterialProviderEventDto(
                    event = r[EVENT.ID]!!,
                    eventName = r[EVENT.NAME]!!,
                    requestsClosed = r[EVENT_HAS_MATERIAL_PROVIDER.REQUESTS_CLOSED]!!,
                    dateFrom = r[dateFrom],
                    dateTo = r[dateTo],
                    openRequests = r[openRequests] ?: 0,
                    openDemands = r[openDemands] ?: 0,
                    invitationStatus = MaterialInvitationStatus.valueOf(r[EVENT_HAS_MATERIAL_PROVIDER.STATUS]!!),
                    invitedAt = r[EVENT_HAS_MATERIAL_PROVIDER.CREATED_AT]!!,
                    message = r[EVENT_HAS_MATERIAL_PROVIDER.MESSAGE],
                    organizerName = r[ORGANIZER.NAME],
                )
            }
            .sortedWith(providerEventOrder(today))
    }

    /** Reihenfolge der Veranstaltungsliste des Anbieters, siehe [listForProvider]. */
    fun providerEventOrder(today: LocalDate): Comparator<MaterialProviderEventDto> =
        compareBy<MaterialProviderEventDto> {
            val end = it.dateTo
            when {
                end == null -> 2
                end.isBefore(today) -> 1
                else -> 0
            }
        }.thenComparing { a, b ->
            val (x, y) = a.dateFrom to b.dateFrom
            when {
                x == null || y == null -> 0
                a.dateTo!!.isBefore(today) -> y.compareTo(x)
                else -> x.compareTo(y)
            }
        }.thenBy { it.eventName }
}
