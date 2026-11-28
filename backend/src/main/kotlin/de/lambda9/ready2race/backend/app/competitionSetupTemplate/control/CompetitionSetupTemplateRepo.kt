package de.lambda9.ready2race.backend.app.competitionSetupTemplate.control

import java.util.UUID
import de.lambda9.ready2race.backend.app.competitionSetupTemplate.entity.CompetitionSetupTemplateSort
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.CompetitionSetupTemplate
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionSetupTemplateRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_CATEGORY
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_TEMPLATE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.*

object CompetitionSetupTemplateRepo {

    private fun CompetitionSetupTemplate.searchFields() =
        listOf(NAME, DESCRIPTION)

    fun create(record: CompetitionSetupTemplateRecord) = COMPETITION_SETUP_TEMPLATE.insertReturning(record) { ID }

    fun update(id: UUID, f: CompetitionSetupTemplateRecord.() -> Unit) =
        COMPETITION_SETUP_TEMPLATE.update(f) { ID.eq(id) }

    fun delete(id: UUID) = COMPETITION_SETUP_TEMPLATE.delete { ID.eq(id) }

    fun exists(id: UUID) = COMPETITION_SETUP_TEMPLATE.exists { ID.eq(id) }

    fun count(
        organizer: UUID,
        search: String?
    ): JIO<Int> = Jooq.query {
        with(COMPETITION_SETUP_TEMPLATE) {
            fetchCount(this, DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields())))
        }
    }

    fun page(
        organizer: UUID,
        params: PaginationParameters<CompetitionSetupTemplateSort>
    ): JIO<List<CompetitionSetupTemplateRecord>> = Jooq.query {
        with(COMPETITION_SETUP_TEMPLATE) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    fun get(
        id: UUID
    ): JIO<CompetitionSetupTemplateRecord?> = Jooq.query {
        with(COMPETITION_SETUP_TEMPLATE) {
            selectFrom(this)
                .where(ID.eq(id))
                .fetchOne()
        }
    }

    fun allOf(organizer: UUID): JIO<List<CompetitionSetupTemplateRecord>> = Jooq.query {
        with(COMPETITION_SETUP_TEMPLATE) {
            selectFrom(this)
                .where(ORGANIZER.eq(organizer))
                .fetch()
        }
    }

    fun allIds() = COMPETITION_SETUP_TEMPLATE.select({ ID }) { DSL.trueCondition() }


    fun getOverlapIds(ids: List<UUID>) = COMPETITION_SETUP_TEMPLATE.select({ ID }) { ID.`in`(ids) }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = COMPETITION_SETUP_TEMPLATE.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = COMPETITION_SETUP_TEMPLATE.insertJsonData(data)
}