package de.lambda9.ready2race.backend.app.competitionCategory.control

import java.util.UUID
import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.app.competitionCategory.entity.CompetitionCategorySort
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.CompetitionCategory
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionCategoryRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_CATEGORY
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.*


object CompetitionCategoryRepo {

    private fun CompetitionCategory.searchFields() = listOf(NAME)

    fun create(record: CompetitionCategoryRecord) = COMPETITION_CATEGORY.insertReturning(record) { ID }


    fun getOverlapIds(ids: List<UUID>) = COMPETITION_CATEGORY.select({ ID }) { ID.`in`(ids) }

    fun exists(id: UUID) = COMPETITION_CATEGORY.exists { ID.eq(id) }

    fun update(id: UUID, f: CompetitionCategoryRecord.() -> Unit) = COMPETITION_CATEGORY.update(f) { ID.eq(id) }

    fun delete(id: UUID) = COMPETITION_CATEGORY.delete { ID.eq(id) }

    fun all() = COMPETITION_CATEGORY.select()

    fun count(
        organizer: UUID,
        search: String?
    ): JIO<Int> = Jooq.query {
        with(COMPETITION_CATEGORY) {
            fetchCount(this, DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields())))
        }
    }

    fun page(
        organizer: UUID,
        params: PaginationParameters<CompetitionCategorySort>
    ): JIO<List<CompetitionCategoryRecord>> = Jooq.query {
        with(COMPETITION_CATEGORY) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = COMPETITION_CATEGORY.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = COMPETITION_CATEGORY.insertJsonData(data)
}