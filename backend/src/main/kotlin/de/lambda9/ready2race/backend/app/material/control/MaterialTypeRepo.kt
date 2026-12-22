package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeSort
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.tables.MaterialType
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialTypeRecord
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferOrigin
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferStatus
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_TEMPLATE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_ITEM
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_OFFER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_TYPE
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.page
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.UUID

object MaterialTypeRepo {

    private fun MaterialType.searchFields() = listOf(NAME)

    fun create(record: MaterialTypeRecord) = MATERIAL_TYPE.insertReturning(record) { ID }

    fun get(id: UUID) = MATERIAL_TYPE.selectOne { ID.eq(id) }

    fun update(id: UUID, f: MaterialTypeRecord.() -> Unit) = MATERIAL_TYPE.update(f) { ID.eq(id) }

    fun delete(id: UUID) = MATERIAL_TYPE.delete { ID.eq(id) }

    fun page(params: PaginationParameters<MaterialTypeSort>) =
        MATERIAL_TYPE.page(params, { searchFields() })

    /**
     * Gleicher Name ohne Rücksicht auf Groß- und Kleinschreibung und Randleerzeichen: „c4x+“ ist
     * dieselbe Art wie „C4x+“ - ein Katalog für alle soll keine Dubletten sammeln.
     */
    fun existsByName(name: String, excludingId: UUID? = null) = MATERIAL_TYPE.exists {
        DSL.lower(DSL.trim(NAME)).eq(name.trim().lowercase()).let { cond ->
            excludingId?.let { cond.and(ID.ne(it)) } ?: cond
        }
    }

    /** Namen der Besitzer (Anbieter bzw. Ausrichter) zu einer Seite von Arten. */
    fun ownerNames(types: List<MaterialTypeRecord>): JIO<Map<UUID, String>> = Jooq.query {
        val providers = types.mapNotNull { it.ownerProvider }.distinct()
        val organizers = types.mapNotNull { it.ownerOrganizer }.distinct()
        val result = mutableMapOf<UUID, String>()
        if (providers.isNotEmpty()) {
            select(MATERIAL_PROVIDER.ID, MATERIAL_PROVIDER.NAME).from(MATERIAL_PROVIDER)
                .where(MATERIAL_PROVIDER.ID.`in`(providers))
                .forEach { result[it.value1()!!] = it.value2()!! }
        }
        if (organizers.isNotEmpty()) {
            select(ORGANIZER.ID, ORGANIZER.NAME).from(ORGANIZER)
                .where(ORGANIZER.ID.`in`(organizers))
                .forEach { result[it.value1()!!] = it.value2()!! }
        }
        result
    }

    /**
     * Die Arten aus [ids], die außer dem Anbieter [providerId] noch jemand nutzt: ein Stück oder Angebot
     * eines anderen Anbieters oder ein Bedarf an einem Wettkampf (der gehört immer einem Ausrichter).
     */
    fun usedBeyondProvider(ids: List<UUID>, providerId: UUID): JIO<Set<UUID>> = Jooq.query {
        if (ids.isEmpty()) return@query emptySet()
        val items = select(MATERIAL_ITEM.MATERIAL_TYPE).from(MATERIAL_ITEM)
            .where(MATERIAL_ITEM.MATERIAL_TYPE.`in`(ids)).and(MATERIAL_ITEM.MATERIAL_PROVIDER.ne(providerId))
        val offers = select(MATERIAL_OFFER.MATERIAL_TYPE).from(MATERIAL_OFFER)
            .where(MATERIAL_OFFER.MATERIAL_TYPE.`in`(ids)).and(MATERIAL_OFFER.MATERIAL_PROVIDER.ne(providerId))
        val demands = select(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.MATERIAL_TYPE).from(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE)
            .where(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.MATERIAL_TYPE.`in`(ids))
        items.union(offers).union(demands).fetchSet { it.value1()!! }
    }

    /**
     * Die Arten aus [ids], die außer dem Ausrichter [organizerId] noch jemand nutzt: ein Stück (Stücke
     * gehören Anbietern), ein Angebot an einer fremden Veranstaltung, ein Angebot, das ein Anbieter
     * selbst angelegt oder zugesagt hat, oder ein Bedarf an einem Wettkampf bzw. einer Vorlage eines
     * anderen Ausrichters. Der eigene, noch nicht zugesagte Bedarf zählt nicht.
     */
    fun usedBeyondOrganizer(ids: List<UUID>, organizerId: UUID): JIO<Set<UUID>> = Jooq.query {
        if (ids.isEmpty()) return@query emptySet()
        val items = select(MATERIAL_ITEM.MATERIAL_TYPE).from(MATERIAL_ITEM)
            .where(MATERIAL_ITEM.MATERIAL_TYPE.`in`(ids))
        val offers = select(MATERIAL_OFFER.MATERIAL_TYPE).from(MATERIAL_OFFER)
            .join(EVENT).on(EVENT.ID.eq(MATERIAL_OFFER.EVENT))
            .where(MATERIAL_OFFER.MATERIAL_TYPE.`in`(ids))
            .and(
                EVENT.ORGANIZER.ne(organizerId)
                    .or(MATERIAL_OFFER.ORIGIN.eq(MaterialOfferOrigin.PROVIDER.name))
                    .or(MATERIAL_OFFER.STATUS.eq(MaterialOfferStatus.ACTIVE.name))
            )
        val demands = select(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.MATERIAL_TYPE)
            .from(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE)
            .join(COMPETITION_PROPERTIES).on(COMPETITION_PROPERTIES.ID.eq(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.COMPETITION_PROPERTIES))
            .leftJoin(COMPETITION).on(COMPETITION.ID.eq(COMPETITION_PROPERTIES.COMPETITION))
            .leftJoin(EVENT).on(EVENT.ID.eq(COMPETITION.EVENT))
            .leftJoin(COMPETITION_TEMPLATE).on(COMPETITION_TEMPLATE.ID.eq(COMPETITION_PROPERTIES.COMPETITION_TEMPLATE))
            .where(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.MATERIAL_TYPE.`in`(ids))
            .and(DSL.coalesce(EVENT.ORGANIZER, COMPETITION_TEMPLATE.ORGANIZER).ne(organizerId))
        items.union(offers).union(demands).fetchSet { it.value1()!! }
    }

    // Für die Existenzprüfung des Bedarfs am Wettkampf - dasselbe Muster wie FeeRepo.getIfExist.
    fun getIfExist(ids: List<UUID>): JIO<List<MaterialTypeRecord>> = Jooq.query {
        with(MATERIAL_TYPE) {
            selectFrom(this)
                .where(DSL.or(ids.map { ID.eq(it) }))
                .fetch()
        }
    }

    /** Materialart mit Stücken im Bestand eines beliebigen Anbieters kann nicht gelöscht werden. */
    fun hasItems(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(MATERIAL_ITEM, MATERIAL_ITEM.MATERIAL_TYPE.eq(id))
    }

    /** Materialart, die als Bedarf an einem Wettkampf oder einer Vorlage hängt. */
    fun hasCompetitionDemand(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE, COMPETITION_PROPERTIES_HAS_MATERIAL_TYPE.MATERIAL_TYPE.eq(id))
    }

    /** Materialart, die in einem Angebot eines Anbieters für eine Veranstaltung steht. */
    fun hasOffers(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(MATERIAL_OFFER, MATERIAL_OFFER.MATERIAL_TYPE.eq(id))
    }
}
