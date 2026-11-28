package de.lambda9.ready2race.backend.app.participantRequirement.control

import java.util.UUID
import org.jooq.impl.DSL
import de.lambda9.ready2race.backend.app.participantRequirement.entity.ParticipantRequirementSort
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.ParticipantRequirement
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantRequirementRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT_REQUIREMENT
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.*

object ParticipantRequirementRepo {

    private fun ParticipantRequirement.searchFields() = listOf(NAME)

    fun create(record: ParticipantRequirementRecord) =
        PARTICIPANT_REQUIREMENT.insertReturning(record) { PARTICIPANT_REQUIREMENT.ID }


    fun getOverlapIds(ids: List<UUID>) = PARTICIPANT_REQUIREMENT.select({ ID }) { ID.`in`(ids) }

    fun update(id: UUID, f: ParticipantRequirementRecord.() -> Unit) = PARTICIPANT_REQUIREMENT.update(f) { ID.eq(id) }

    fun delete(
        id: UUID,
    ) = PARTICIPANT_REQUIREMENT.delete {
        ID.eq(id)
    }

    fun count(
        organizer: UUID,
        search: String?,
    ): JIO<Int> = Jooq.query {
        with(PARTICIPANT_REQUIREMENT) {
            fetchCount(
                this, DSL.and(ORGANIZER.eq(organizer), search.metaSearch(searchFields()))
            )
        }
    }

    fun page(
        organizer: UUID,
        params: PaginationParameters<ParticipantRequirementSort>,
    ): JIO<List<ParticipantRequirementRecord>> = Jooq.query {
        with(PARTICIPANT_REQUIREMENT) {
            selectFrom(this)
                .page(params, searchFields()) { ORGANIZER.eq(organizer) }
                .fetch()
        }
    }

    fun get(id: UUID) = PARTICIPANT_REQUIREMENT.selectOne { ID.eq(id) }

    /** WebDAV-Export: die Zeilen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun allAsJson(organizer: java.util.UUID?) = PARTICIPANT_REQUIREMENT.selectAsJson { organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition() }

    fun insertJsonData(data: String) = PARTICIPANT_REQUIREMENT.insertJsonData(data)

}