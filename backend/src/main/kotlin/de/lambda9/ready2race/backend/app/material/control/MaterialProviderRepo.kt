package de.lambda9.ready2race.backend.app.material.control

import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_OFFER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_REQUEST
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_TYPE
import org.jooq.Condition
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderCandidateDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderSort
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.tables.MaterialProvider
import de.lambda9.ready2race.backend.database.generated.tables.records.MaterialProviderRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_HAS_MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_ITEM
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.page
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.UUID

object MaterialProviderRepo {

    private fun MaterialProvider.searchFields() = listOf(NAME)

    fun create(record: MaterialProviderRecord) = MATERIAL_PROVIDER.insertReturning(record) { ID }

    fun get(id: UUID) = MATERIAL_PROVIDER.selectOne { ID.eq(id) }

    fun update(id: UUID, f: MaterialProviderRecord.() -> Unit) = MATERIAL_PROVIDER.update(f) { ID.eq(id) }

    fun delete(id: UUID) = MATERIAL_PROVIDER.delete { ID.eq(id) }

    fun page(params: PaginationParameters<MaterialProviderSort>) =
        MATERIAL_PROVIDER.page(params, { searchFields() })

    // Vorprüfung des Unique-Index auf dem Namen, damit ein Doppelname als Domänenfehler auftaucht
    // statt als roher Constraint-Defekt - dasselbe Muster wie bei den Bezugsgrößen.
    //
    // Geprüft wird unter den Anbietern, die [organizer] sieht (ADR-0142): alle, die jeder sieht, und die
    // eigenen noch nicht übernommenen. Ohne Ausrichter (Betreiber) nur die für alle sichtbaren - das ist
    // die Menge, die der Unique-Index schützt.
    fun existsByName(name: String, excludingId: UUID? = null, organizer: UUID? = null) = MATERIAL_PROVIDER.exists {
        DSL.lower(DSL.trim(NAME)).eq(name.trim().lowercase()).and(visibleTo(organizer)).let { cond ->
            excludingId?.let { cond.and(ID.ne(it)) } ?: cond
        }
    }

    /**
     * Wer einen Anbieter sieht (ADR-0142, Stufe 4): Einen Anbieter, den ein Ausrichter angelegt hat, sehen bis
     * zur Übernahme durch den Kontakt nur dieser Ausrichter und die Betreiber. Alle anderen sieht jeder.
     */
    fun visibleTo(organizer: UUID?): Condition =
        MATERIAL_PROVIDER.CREATED_BY_ORGANIZER.isNull
            .or(MATERIAL_PROVIDER.CONFIRMED_AT.isNotNull)
            .let { open -> if (organizer == null) open else open.or(MATERIAL_PROVIDER.CREATED_BY_ORGANIZER.eq(organizer)) }

    /** Vom Ausrichter [organizer] angelegt und noch nicht übernommen: Er vertritt den Anbieter. */
    fun managedBy(id: UUID, organizer: UUID?): JIO<Boolean> = Jooq.query {
        organizer != null && fetchExists(
            MATERIAL_PROVIDER,
            MATERIAL_PROVIDER.ID.eq(id)
                .and(MATERIAL_PROVIDER.CREATED_BY_ORGANIZER.eq(organizer))
                .and(MATERIAL_PROVIDER.CONFIRMED_AT.isNull),
        )
    }

    /** Der Ausrichter der Veranstaltung - wem ein dort angelegter Anbieter gehört. */
    fun organizerOfEvent(eventId: UUID): JIO<UUID?> = Jooq.query {
        select(EVENT.ORGANIZER).from(EVENT).where(EVENT.ID.eq(eventId)).fetchOne()?.value1()
    }

    /**
     * Anbieter für die Einladen-Auswahl einer Veranstaltung, nach Name; `invited` je Veranstaltung. Ein noch
     * nicht übernommener Anbieter eines anderen Ausrichters steht nicht in der Liste.
     */
    fun candidatesForEvent(eventId: UUID, organizer: UUID?): JIO<List<MaterialProviderCandidateDto>> = Jooq.query {
        val invited = DSL.exists(
            DSL.selectOne().from(EVENT_HAS_MATERIAL_PROVIDER)
                .where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(MATERIAL_PROVIDER.ID))
                .and(EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(eventId))
        )
        select(MATERIAL_PROVIDER.ID, MATERIAL_PROVIDER.NAME, invited)
            .from(MATERIAL_PROVIDER)
            .where(visibleTo(organizer))
            .orderBy(MATERIAL_PROVIDER.NAME)
            .fetch { MaterialProviderCandidateDto(it.value1()!!, it.value2()!!, it.value3()) }
    }

    /** Verhindert das Löschen eines Anbieters, der noch Stücke im Bestand hat. */
    fun hasItems(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(MATERIAL_ITEM, MATERIAL_ITEM.MATERIAL_PROVIDER.eq(id))
    }

    /**
     * Verhindert das Löschen eines Anbieters, dem noch Konten zugeordnet sind - `on delete set
     * null` ließe an ihnen die Materialanbieter-Rolle ohne Anbieter stehen.
     */
    fun hasUsers(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(APP_USER, APP_USER.MATERIAL_PROVIDER.eq(id))
    }

    // -------------------------------------------------------------------
    // Zusammenführen (Betreiber): alles, was am Anbieter hängt, wandert zum Ziel.
    // -------------------------------------------------------------------

    /** Sperrt beide Zeilen in fester Reihenfolge, damit zwei Betreiber nicht gleichzeitig über Kreuz zusammenführen. */
    fun lockForMerge(source: UUID, target: UUID): JIO<Unit> = Jooq.query {
        select(MATERIAL_PROVIDER.ID).from(MATERIAL_PROVIDER)
            .where(MATERIAL_PROVIDER.ID.`in`(source, target))
            .orderBy(MATERIAL_PROVIDER.ID)
            .forUpdate()
            .fetch()
        Unit
    }

    /** Veranstaltungen, zu denen beide eingeladen sind - dort ließe sich nicht entscheiden, wessen Stand gilt. */
    fun sharedEvents(source: UUID, target: UUID): JIO<List<String>> = Jooq.query {
        val other = EVENT_HAS_MATERIAL_PROVIDER.`as`("other")
        select(EVENT.NAME)
            .from(EVENT_HAS_MATERIAL_PROVIDER)
            .join(other).on(other.EVENT.eq(EVENT_HAS_MATERIAL_PROVIDER.EVENT))
            .join(EVENT).on(EVENT.ID.eq(EVENT_HAS_MATERIAL_PROVIDER.EVENT))
            .where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(source).and(other.MATERIAL_PROVIDER.eq(target)))
            .orderBy(EVENT.NAME)
            .fetch { it.value1()!! }
    }

    /** Stücke gleicher Art und Nummer bei beiden: Die Nummer ist je Anbieter und Art eindeutig. */
    fun clashingItems(source: UUID, target: UUID): JIO<List<String>> = Jooq.query {
        val other = MATERIAL_ITEM.`as`("other")
        select(MATERIAL_TYPE.NAME, MATERIAL_ITEM.NUMBER)
            .from(MATERIAL_ITEM)
            .join(other).on(other.MATERIAL_TYPE.eq(MATERIAL_ITEM.MATERIAL_TYPE).and(other.NUMBER.eq(MATERIAL_ITEM.NUMBER)))
            .join(MATERIAL_TYPE).on(MATERIAL_TYPE.ID.eq(MATERIAL_ITEM.MATERIAL_TYPE))
            .where(MATERIAL_ITEM.MATERIAL_PROVIDER.eq(source).and(other.MATERIAL_PROVIDER.eq(target)))
            .orderBy(MATERIAL_TYPE.NAME, MATERIAL_ITEM.NUMBER)
            .fetch { "${it.value1()} Nr. ${it.value2()}" }
    }

    data class MergeCounts(val items: Int, val accounts: Int, val events: Int, val offers: Int, val requests: Int, val materialTypes: Int)

    /** Wie viel mit [source] wandert - für die Rückfrage vor dem Zusammenführen. */
    fun mergeCounts(source: UUID): JIO<MergeCounts> = Jooq.query {
        MergeCounts(
            items = fetchCount(MATERIAL_ITEM, MATERIAL_ITEM.MATERIAL_PROVIDER.eq(source)),
            accounts = fetchCount(APP_USER, APP_USER.MATERIAL_PROVIDER.eq(source)),
            events = fetchCount(EVENT_HAS_MATERIAL_PROVIDER, EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(source)),
            offers = fetchCount(MATERIAL_OFFER, MATERIAL_OFFER.MATERIAL_PROVIDER.eq(source)),
            requests = fetchCount(
                MATERIAL_REQUEST.join(MATERIAL_OFFER).on(MATERIAL_OFFER.ID.eq(MATERIAL_REQUEST.MATERIAL_OFFER)),
                MATERIAL_OFFER.MATERIAL_PROVIDER.eq(source),
            ),
            materialTypes = fetchCount(MATERIAL_TYPE, MATERIAL_TYPE.OWNER_PROVIDER.eq(source)),
        )
    }

    /**
     * Hängt Stücke, Konten, Einladungen samt Angeboten und eigene Materialarten von [source] an [target].
     * Die Angebote hängen mit einem zusammengesetzten Fremdschlüssel an der Einladung: erst die Einladung
     * für das Ziel anlegen, dann die Angebote umhängen, dann die alte Einladung löschen.
     */
    fun moveEverything(source: UUID, target: UUID): JIO<Unit> = Jooq.query {
        update(MATERIAL_ITEM).set(MATERIAL_ITEM.MATERIAL_PROVIDER, target).where(MATERIAL_ITEM.MATERIAL_PROVIDER.eq(source)).execute()
        update(APP_USER).set(APP_USER.MATERIAL_PROVIDER, target).where(APP_USER.MATERIAL_PROVIDER.eq(source)).execute()
        update(MATERIAL_TYPE).set(MATERIAL_TYPE.OWNER_PROVIDER, target).where(MATERIAL_TYPE.OWNER_PROVIDER.eq(source)).execute()
        selectFrom(EVENT_HAS_MATERIAL_PROVIDER).where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(source)).fetch().forEach { invitation ->
            val copy = invitation.copy()
            copy.event = invitation.event
            copy.materialProvider = target
            insertInto(EVENT_HAS_MATERIAL_PROVIDER).set(copy).execute()
        }
        update(MATERIAL_OFFER).set(MATERIAL_OFFER.MATERIAL_PROVIDER, target).where(MATERIAL_OFFER.MATERIAL_PROVIDER.eq(source)).execute()
        deleteFrom(EVENT_HAS_MATERIAL_PROVIDER).where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(source)).execute()
        Unit
    }

    /** Verhindert das Löschen eines Anbieters, der noch zu einer Veranstaltung eingeladen ist. */
    fun hasEventInvitations(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(EVENT_HAS_MATERIAL_PROVIDER, EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(id))
    }
}
