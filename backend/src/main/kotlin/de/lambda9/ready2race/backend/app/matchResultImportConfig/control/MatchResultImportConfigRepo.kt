package de.lambda9.ready2race.backend.app.matchResultImportConfig.control

import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.app.matchResultImportConfig.entity.MatchResultImportConfigSort
import de.lambda9.ready2race.backend.app.startListConfig.entity.StartListConfigSort
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.generated.tables.MatchResultImportConfig
import de.lambda9.ready2race.backend.database.generated.tables.StartlistExportConfig
import de.lambda9.ready2race.backend.database.generated.tables.records.MatchResultImportConfigRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.StartlistExportConfigRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.MATCH_RESULT_IMPORT_CONFIG
import de.lambda9.ready2race.backend.database.generated.tables.references.STARTLIST_EXPORT_CONFIG
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.metaSearch
import de.lambda9.ready2race.backend.database.page
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.database.select
import de.lambda9.ready2race.backend.database.selectAsJson
import de.lambda9.ready2race.backend.database.insertJsonData
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID

object MatchResultImportConfigRepo {

    private fun MatchResultImportConfig.searchFields() = listOf(NAME)

    fun get(id: UUID) = MATCH_RESULT_IMPORT_CONFIG.selectOne { ID.eq(id) }

    fun count(
        organizer: UUID,
        search: String?,
    ): JIO<Int> = Jooq.query {
        with(MATCH_RESULT_IMPORT_CONFIG) {
            fetchCount(
                this,
                DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields()))
            )
        }
    }

    fun page(
        organizer: UUID,
        params: PaginationParameters<MatchResultImportConfigSort>,
    ): JIO<List<MatchResultImportConfigRecord>> = Jooq.query {
        with(MATCH_RESULT_IMPORT_CONFIG) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    fun create(record: MatchResultImportConfigRecord) = MATCH_RESULT_IMPORT_CONFIG.insertReturning(record) { ID }


    fun getOverlapIds(ids: List<UUID>) = MATCH_RESULT_IMPORT_CONFIG.select({ ID }) { ID.`in`(ids) }

    fun update(id: UUID, f: MatchResultImportConfigRecord.() -> Unit) = MATCH_RESULT_IMPORT_CONFIG.update(f) { ID.eq(id) }

    fun delete(id: UUID) = MATCH_RESULT_IMPORT_CONFIG.delete { ID.eq(id) }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = MATCH_RESULT_IMPORT_CONFIG.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = MATCH_RESULT_IMPORT_CONFIG.insertJsonData(data)
}