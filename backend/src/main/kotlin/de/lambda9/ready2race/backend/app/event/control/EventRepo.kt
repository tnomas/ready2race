package de.lambda9.ready2race.backend.app.event.control

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.event.entity.ChainProgressionMode
import de.lambda9.ready2race.backend.app.event.entity.EventNoticeDto
import de.lambda9.ready2race.backend.app.event.entity.EventPublicViewSort
import de.lambda9.ready2race.backend.app.event.entity.PublicResultsVisibility
import de.lambda9.ready2race.backend.app.event.entity.EventViewSort
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.EventPublicView
import de.lambda9.ready2race.backend.database.generated.tables.EventView
import de.lambda9.ready2race.backend.database.generated.tables.records.EventPublicViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.*
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.Condition
import org.jooq.impl.DSL
import java.time.LocalDateTime
import java.util.*

object EventRepo {

    /**
     * Setzt den Schalter "Rechnungen erzeugt" atomar, aber nur, wenn er noch nicht gesetzt ist.
     * Liefert die Zahl der geänderten Zeilen: 0 heißt, ein anderer Aufruf war schneller (oder
     * die Veranstaltung gibt es nicht). Die Zeilensperre des Updates serialisiert gleichzeitige
     * Aufrufe; der zweite sieht nach dem Warten den gesetzten Schalter.
     */
    fun markInvoicesProduced(eventId: UUID, late: Boolean, at: LocalDateTime): JIO<Int> = Jooq.query {
        val column = if (late) EVENT.LATE_INVOICES_PRODUCED else EVENT.INVOICES_PRODUCED
        update(EVENT)
            .set(column, at)
            .where(EVENT.ID.eq(eventId))
            .and(column.isNull)
            .execute()
    }

    /** Nie null: die Spalte ist not-null mit Default, ein fehlendes Event fällt sicher auf DEAKTIVIERT zurück. */
    fun getChainProgressionMode(eventId: UUID) = Jooq.query {
        select(EVENT.CHAIN_PROGRESSION_MODE)
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne(EVENT.CHAIN_PROGRESSION_MODE)
            ?.let { ChainProgressionMode.valueOf(it) } ?: ChainProgressionMode.DEAKTIVIERT
    }

    /** Nie null: die Spalte ist not-null mit Default, ein fehlendes Event fällt sicher auf "aus" zurück. */
    fun getAutoCreateFollowingRounds(eventId: UUID) = Jooq.query {
        select(EVENT.AUTO_CREATE_FOLLOWING_ROUNDS)
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne(EVENT.AUTO_CREATE_FOLLOWING_ROUNDS) ?: false
    }

    /** Nie null: die Spalte ist not-null mit Default, ein fehlendes Event fällt auf die sichere Stufe zurück. */
    fun getPublicResultsVisibility(eventId: UUID) = Jooq.query {
        select(EVENT.PUBLIC_RESULTS_VISIBILITY)
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne(EVENT.PUBLIC_RESULTS_VISIBILITY)
            ?.let { PublicResultsVisibility.valueOf(it) } ?: PublicResultsVisibility.FINISHED_ONLY
    }

    fun getShowBreaksOnPublicBoards(eventId: UUID) = Jooq.query {
        select(EVENT.SHOW_BREAKS_ON_PUBLIC_BOARDS)
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne(EVENT.SHOW_BREAKS_ON_PUBLIC_BOARDS) ?: false
    }

    /**
     * Der veranstaltungsweite Hinweis, fertig als Antwort-Objekt - null heißt "kein Banner"
     * (beide Spalten leer oder Veranstaltung unbekannt). Der gemeinsame Lese-Punkt für alle
     * gepollten Antworten, die den Hinweis einbetten.
     */
    fun getNotice(eventId: UUID) = Jooq.query {
        select(EVENT.NOTICE_TEXT, EVENT.NOTICE_SEVERITY)
            .from(EVENT)
            .where(EVENT.ID.eq(eventId))
            .fetchOne()
            ?.let { EventNoticeDto.fromColumns(it.value1(), it.value2()) }
    }


    private fun EventView.searchFields() =
        listOf(NAME, REGISTRATION_AVAILABLE_FROM, REGISTRATION_AVAILABLE_TO, DESCRIPTION)

    private fun EventPublicView.searchFields() = listOf(NAME, DESCRIPTION)

    fun create(record: EventRecord) = EVENT.insertReturning(record) { ID }

    fun exists(id: UUID) = EVENT.exists { ID.eq(id) }

    fun get(id: UUID) = EVENT.selectOne { ID.eq(id) }

    fun getPublished(id: UUID) = EVENT.selectOne({ PUBLISHED }) { ID.eq(id) }

    /** Testveranstaltung (ADR-0135)? Eine unbekannte Veranstaltung ist keine. */
    fun isTest(id: UUID): JIO<Boolean> = Jooq.query {
        select(EVENT.TEST).from(EVENT).where(EVENT.ID.eq(id)).fetchOne(EVENT.TEST) ?: false
    }

    fun firstDay(id: UUID): JIO<java.time.LocalDate?> = Jooq.query {
        select(DSL.min(EVENT_DAY.DATE)).from(EVENT_DAY).where(EVENT_DAY.EVENT.eq(id)).fetchOne()?.value1()
    }

    fun hasRegistrations(id: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(EVENT_REGISTRATION, EVENT_REGISTRATION.EVENT.eq(id))
    }

    fun update(record: EventRecord, f: EventRecord.() -> Unit) = EVENT.update(record, f)

    fun delete(id: UUID) = EVENT.delete { ID.eq(id) }

    fun getEvents(ids: List<UUID>) = EVENT.select { ID.`in`(ids) }

    fun count(
        search: String?,
        filter: EventListFilter,
    ): JIO<Int> = Jooq.query {
        with(EVENT_VIEW) {
            fetchCount(
                this,
                DSL.and(
                    filter.condition(),
                    search.metaSearch(searchFields())
                )

            )
        }
    }

    fun page(
        params: PaginationParameters<EventViewSort>,
        filter: EventListFilter,
    ): JIO<List<EventViewRecord>> = Jooq.query {
        with(EVENT_VIEW) {
            selectFrom(this)
                .page(params, searchFields()) {
                    filter.condition()
                }
                .fetch()
        }
    }

    fun countForPublicView(
        search: String?,
        organizer: UUID?,
    ): JIO<Int> = Jooq.query {
        with(EVENT_PUBLIC_VIEW) {
            fetchCount(
                this,
                DSL.and(organizer?.let { ORGANIZER.eq(it) } ?: DSL.trueCondition(), search.metaSearch(searchFields()))
            )
        }
    }

    fun pageForPublicView(
        params: PaginationParameters<EventPublicViewSort>,
        organizer: UUID?,
    ): JIO<List<EventPublicViewRecord>> = Jooq.query {
        with(EVENT_PUBLIC_VIEW) {
            selectFrom(this)
                .page(params, searchFields()) { organizer?.let { ORGANIZER.eq(it) } ?: DSL.trueCondition() }
                .fetch()
        }
    }

    fun getAllPublic(): JIO<List<EventPublicViewRecord>> = EVENT_PUBLIC_VIEW.select()


    fun getScoped(
        id: UUID,
        scope: Privilege.Scope?,
    ): JIO<EventViewRecord?> = Jooq.query {
        with(EVENT_VIEW) {
            selectFrom(this)
                .where(ID.eq(id)).and(filterScopeView(scope))
                .fetchOne()
        }
    }

    fun getName(
        id: UUID,
    ): JIO<String?> = EVENT.selectOne({ NAME }) { ID.eq(id) }

    /**
     * Veröffentlicht - oder, mit [rehearsal], eine Testveranstaltung: Sie ist nie veröffentlicht
     * (ADR-0135), und doch soll das Regattabüro in ihr das Melden proben können (ADR-0139).
     */
    private fun reachable(rehearsal: Boolean) =
        if (rehearsal) EVENT.PUBLISHED.isTrue.or(EVENT.TEST.isTrue) else EVENT.PUBLISHED.isTrue

    fun isOpenForRegistration(id: UUID, at: LocalDateTime, rehearsal: Boolean = false): JIO<Boolean> = Jooq.query {
        with(EVENT) {
            fetchExists(
                this.where(
                    ID.eq(id)
                        .and(REGISTRATION_AVAILABLE_FROM.le(at))
                        .and(
                            DSL.or(
                                REGISTRATION_AVAILABLE_TO.isNull,
                                REGISTRATION_AVAILABLE_TO.ge(at)
                            )
                        )
                        .and(reachable(rehearsal))
                )
            )
        }
    }

    fun isOpenForLateRegistration(id: UUID, at: LocalDateTime, rehearsal: Boolean = false) = EVENT.exists {
        DSL.and(
            ID.eq(id),
            REGISTRATION_AVAILABLE_TO.le(at),
            LATE_REGISTRATION_AVAILABLE_TO.ge(at),
            reachable(rehearsal)
        )
    }

    /**
     * Sperrt die Zeile der Veranstaltung bis zum Ende der Transaktion. Eine Meldung, die im selben
     * Moment entsteht, wartet an ihrem Fremdschlüssel auf diese Sperre (Löschen, ADR-0135).
     */
    fun lock(id: UUID): JIO<Boolean> = Jooq.query {
        select(EVENT.ID).from(EVENT).where(EVENT.ID.eq(id)).forUpdate().fetchOne() != null
    }

    fun isChallengeEvent(id: UUID) = EVENT.selectOne({ CHALLENGE_EVENT }) { ID.eq(id) }

    /**
     * Welche Veranstaltungen eine Liste zeigt (B4a, ADR-0123): mit vollem Lesrecht im Kontext alle
     * des geprüften Ausrichters, sonst die veröffentlichten (aller Ausrichter oder des genannten);
     * dazu immer die, an denen das Konto selbst eine Zuweisung hat.
     */
    data class EventListFilter(val scope: Privilege.Scope?, val organizer: UUID?, val ownEvents: Set<UUID>) {
        fun condition(): Condition {
            val visible = if (scope == Privilege.Scope.GLOBAL) DSL.trueCondition() else EVENT_VIEW.PUBLISHED.eq(true)
            val ofOrganizer = organizer?.let { EVENT_VIEW.ORGANIZER.eq(it) } ?: DSL.trueCondition()
            val own = if (ownEvents.isEmpty()) DSL.falseCondition() else EVENT_VIEW.ID.`in`(ownEvents)
            return DSL.or(DSL.and(visible, ofOrganizer), own)
        }
    }

    private fun filterScopeView(
        scope: Privilege.Scope?,
    ): Condition = if (scope != Privilege.Scope.GLOBAL) EVENT_VIEW.PUBLISHED.eq(true) else DSL.trueCondition()

    fun getAsJson(eventId: UUID) = EVENT.selectAsJson { ID.eq(eventId) }

    fun insertJsonData(data: String) = EVENT.insertJsonData(data)

    fun getEventsForExport(organizer: UUID) = EVENT_FOR_EXPORT.select { ORGANIZER.eq(organizer) }

    fun getEventsForExportByIds(ids: List<UUID>) = EVENT_FOR_EXPORT.select { ID.`in`(ids) }

    fun getEventTimespan(eventId: UUID) = Jooq.query {
        select(
            DSL.min(EVENT_DAY.DATE),
            DSL.max(EVENT_DAY.DATE)
        )
            .from(EVENT_DAY)
            .where(EVENT_DAY.EVENT.eq(eventId))
            .fetchOne { (min, max) ->
                if (min != null) {
                    min to max!!
                } else {
                    null
                }
            }
    }
}