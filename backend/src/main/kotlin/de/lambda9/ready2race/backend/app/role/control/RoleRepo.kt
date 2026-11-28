package de.lambda9.ready2race.backend.app.role.control

import org.jooq.Condition
import de.lambda9.ready2race.backend.app.role.entity.RoleWithPrivilegesSort
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.EveryRoleWithPrivileges
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserHasRoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EveryRoleWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.BANK_ACCOUNT
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVERY_ROLE_WITH_PRIVILEGES
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.UUID

object RoleRepo {

    private fun EveryRoleWithPrivileges.searchFields() = listOf(NAME)

    fun exists(id: UUID) = ROLE.exists { ID.eq(id) }

    fun create(record: RoleRecord) = ROLE.insertReturning(record) { ID }

    fun update(record: RoleRecord, f: RoleRecord.() -> Unit) = ROLE.update(record, f)

    fun getAllIdsExceptStatic() = ROLE.select({ ID }) { STATIC.isFalse }

    /** WebDAV-Export: eigene Rollen des Ausrichters [organizer]; `null` = alle (Aufträge vor B4b). */
    fun getAllExceptStaticAsJson(organizer: java.util.UUID?) =
        ROLE.selectAsJson { STATIC.isFalse.and(organizer?.let { ORGANIZER.eq(it) } ?: org.jooq.impl.DSL.trueCondition()) }

    fun existsExceptStatic() = ROLE.exists { STATIC.isFalse }

    fun get(
        id: UUID,
    ): JIO<RoleRecord?> = Jooq.query {
        with(ROLE) {
            selectFrom(this)
                .where(ID.eq(id))
                .fetchOne()
        }
    }

    fun getIfExist(
        ids: List<UUID>
    ): JIO<List<RoleRecord>> = Jooq.query {
        with(ROLE) {
            selectFrom(this)
                .where(DSL.or(ids.map { ID.eq(it) }))
                .fetch()
        }
    }

    /** Jobs (ohne Ausrichter) sieht jeder, eigene Rollen nur ihr Ausrichter (B4a). */
    private fun visibleTo(organizer: UUID): Condition =
        EVERY_ROLE_WITH_PRIVILEGES.ID.`in`(
            DSL.select(ROLE.ID).from(ROLE).where(ROLE.ORGANIZER.isNull.or(ROLE.ORGANIZER.eq(organizer)))
        )

    fun countWithPrivileges(
        organizer: UUID,
        search: String?
    ): JIO<Int> = Jooq.query {
        with(EVERY_ROLE_WITH_PRIVILEGES) {
            fetchCount(this, DSL.and(visibleTo(organizer), search.metaSearch(searchFields())))
        }
    }

    fun pageWithPrivileges(
        organizer: UUID,
        params: PaginationParameters<RoleWithPrivilegesSort>
    ): JIO<List<EveryRoleWithPrivilegesRecord>> = Jooq.query {
        with(EVERY_ROLE_WITH_PRIVILEGES) {
            selectFrom(this)
                .page(params, searchFields()) { visibleTo(organizer) }
                .fetch()
        }
    }

    fun getOverlapIds(ids: List<UUID>) = ROLE.select({ ID }) { ID.`in`(ids) }

    fun getByJob(job: String): JIO<List<RoleRecord>> = Jooq.query {
        with(ROLE) {
            selectFrom(this)
                .where(JOB.eq(job))
                .fetch()
        }
    }

    fun insertJsonData(data: String) = ROLE.insertJsonData(data)
}