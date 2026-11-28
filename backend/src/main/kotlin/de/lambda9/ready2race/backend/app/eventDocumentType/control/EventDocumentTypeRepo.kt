package de.lambda9.ready2race.backend.app.eventDocumentType.control

import java.util.UUID
import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.app.eventDocumentType.entity.EventDocumentTypeSort
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.EventDocumentType
import de.lambda9.ready2race.backend.database.generated.tables.records.EventDocumentTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DOCUMENT_TYPE
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.*

object EventDocumentTypeRepo {

    private fun EventDocumentType.searchFields() = listOf(NAME)

    fun exists(id: UUID) = EVENT_DOCUMENT_TYPE.exists { ID.eq(id) }

    fun create(record: EventDocumentTypeRecord) = EVENT_DOCUMENT_TYPE.insertReturning(record) { ID }


    fun getOverlapIds(ids: List<UUID>) = EVENT_DOCUMENT_TYPE.select({ ID }) { ID.`in`(ids) }

    fun update(id: UUID, f: EventDocumentTypeRecord.() -> Unit) = EVENT_DOCUMENT_TYPE.update(f) { ID.eq(id) }

    fun delete(id: UUID) = EVENT_DOCUMENT_TYPE.delete { ID.eq(id) }

    fun count(
        organizer: UUID,
        search: String?,
    ): JIO<Int> = Jooq.query {
        with(EVENT_DOCUMENT_TYPE) {
            fetchCount(this, DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields())))
        }
    }

    fun page(
        organizer: UUID,
        params: PaginationParameters<EventDocumentTypeSort>,
    ): JIO<List<EventDocumentTypeRecord>> = Jooq.query {
        with(EVENT_DOCUMENT_TYPE) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = EVENT_DOCUMENT_TYPE.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = EVENT_DOCUMENT_TYPE.insertJsonData(data)
}