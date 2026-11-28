package de.lambda9.ready2race.backend.app.workType.control

import java.util.UUID
import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.app.workType.entity.WorkTypeSort
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.records.WorkTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.WORK_TYPE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.*

object WorkTypeRepo {

    private fun searchFields() = listOf(WORK_TYPE.NAME)

    fun create(record: WorkTypeRecord) = WORK_TYPE.insertReturning(record) { ID }


    fun getOverlapIds(ids: List<UUID>) = WORK_TYPE.select({ ID }) { ID.`in`(ids) }

    fun update(id: UUID, f: WorkTypeRecord.() -> Unit) =
        WORK_TYPE.update(f) { ID.eq(id) }

    fun delete(id: UUID) = WORK_TYPE.delete { ID.eq(id) }

    fun all() = WORK_TYPE.select()

    fun countByEvent(
        organizer: UUID,
        search: String?
    ): JIO<Int> = Jooq.query {
        with(WORK_TYPE) {
            fetchCount(
                this,
                DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields()))

            )
        }
    }

    fun pageByEvent(
        organizer: UUID,
        params: PaginationParameters<WorkTypeSort>,
    ): JIO<List<WorkTypeRecord>> = Jooq.query {
        with(WORK_TYPE) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = WORK_TYPE.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = WORK_TYPE.insertJsonData(data)
}