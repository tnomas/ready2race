package de.lambda9.ready2race.backend.app.competitionTemplate.control

import java.util.UUID
import de.lambda9.ready2race.backend.app.competitionTemplate.entity.CompetitionTemplateWithPropertiesSort
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.CompetitionTemplateView
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionTemplateRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionTemplateViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.*
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.*

object CompetitionTemplateRepo {

    private fun CompetitionTemplateView.searchFields() =
        listOf(ID, NAME, SHORT_NAME, IDENTIFIER, CATEGORY_NAME)

    fun create(record: CompetitionTemplateRecord) = COMPETITION_TEMPLATE.insertReturning(record) { ID }


    fun exists(id: UUID) = COMPETITION_TEMPLATE.exists { ID.eq(id) }

    fun update(id: UUID, f: CompetitionTemplateRecord.() -> Unit) = COMPETITION_TEMPLATE.update(f) { ID.eq(id) }

    fun delete(id: UUID) = COMPETITION_TEMPLATE.delete { ID.eq(id) }

    fun allIds() = COMPETITION_TEMPLATE.select({ ID }) { DSL.trueCondition() }

    fun countWithProperties(
        organizer: UUID,
        search: String?
    ): JIO<Int> = Jooq.query {
        with(COMPETITION_TEMPLATE_VIEW) {
            fetchCount(this, DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields())))
        }
    }

    fun pageWithProperties(
        organizer: UUID,
        params: PaginationParameters<CompetitionTemplateWithPropertiesSort>
    ): JIO<List<CompetitionTemplateViewRecord>> = Jooq.query {
        with(COMPETITION_TEMPLATE_VIEW) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    fun getWithProperties(
        templateId: UUID
    ): JIO<CompetitionTemplateViewRecord?> = Jooq.query {
        with(COMPETITION_TEMPLATE_VIEW) {
            selectFrom(this)
                .where(ID.eq(templateId))
                .fetchOne()
        }
    }

    fun getOverlapIds(ids: List<UUID>) = COMPETITION_TEMPLATE.select({ ID }) { ID.`in`(ids) }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = COMPETITION_TEMPLATE.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = COMPETITION_TEMPLATE.insertJsonData(data)
}