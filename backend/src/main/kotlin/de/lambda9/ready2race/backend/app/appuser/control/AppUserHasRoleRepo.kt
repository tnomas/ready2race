package de.lambda9.ready2race.backend.app.appuser.control

import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserHasRoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE_HAS_PRIVILEGE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.*

object AppUserHasRoleRepo {

    fun create(record: AppUserHasRoleRecord) = APP_USER_HAS_ROLE.insert(record)
    fun create(records: Collection<AppUserHasRoleRecord>) = APP_USER_HAS_ROLE.insert(records)

    fun exists(userId: UUID, roleId: UUID) = APP_USER_HAS_ROLE.exists {
        DSL.and(
            APP_USER.eq(userId),
            ROLE.eq(roleId)
        )
    }

    fun delete(userId: UUID, roleId: UUID) = APP_USER_HAS_ROLE.delete {
        DSL.and(
            APP_USER.eq(userId),
            ROLE.eq(roleId)
        )
    }

    /**
     * Entfernt alle Rollen, die die Rollenverwaltung vergibt. Die Rollen aus
     * [ROLES_MANAGED_ELSEWHERE] bleiben: USER trägt jedes Konto, CLUB_REPRESENTATIVE vergibt die
     * Vereinsfreigabe, MATERIAL_PROVIDER folgt der Anbieter-Zuordnung.
     */
    fun deleteManaged(userId: UUID) = APP_USER_HAS_ROLE.delete {
        DSL.and(
            APP_USER.eq(userId),
            ROLE.notIn(ROLES_MANAGED_ELSEWHERE)
        )
    }

    fun getRoleIds(userId: UUID): JIO<List<UUID>> = Jooq.query {
        with(APP_USER_HAS_ROLE) {
            select(ROLE).from(this).where(APP_USER.eq(userId)).fetch { it.value1() }
        }
    }

    fun get(id: UUID): JIO<AppUserHasRoleRecord?> = Jooq.query {
        selectFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.ID.eq(id)).fetchOne()
    }

    fun deleteById(id: UUID): JIO<Int> = Jooq.query {
        deleteFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.ID.eq(id)).execute()
    }

    /** Alle Zuweisungen eines Kontos mit Kontext (ADR-0115). */
    fun getByUser(userId: UUID): JIO<List<AppUserHasRoleRecord>> = Jooq.query {
        selectFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.APP_USER.eq(userId)).fetch()
    }

    fun getByUsers(userIds: Collection<UUID>): JIO<List<AppUserHasRoleRecord>> = Jooq.query {
        selectFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.APP_USER.`in`(userIds)).fetch()
    }

    fun getByEvent(eventId: UUID): JIO<List<AppUserHasRoleRecord>> = Jooq.query {
        selectFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.EVENT.eq(eventId)).fetch()
    }

    fun getByOrganizer(organizerId: UUID): JIO<List<AppUserHasRoleRecord>> = Jooq.query {
        selectFrom(APP_USER_HAS_ROLE).where(APP_USER_HAS_ROLE.ORGANIZER.eq(organizerId)).fetch()
    }

    /**
     * Legt eine Zuweisung im Kontext an; gibt es sie schon, bleibt sie und ihre Kennung kommt zurück.
     */
    fun assign(userId: UUID, roleId: UUID, organizer: UUID?, event: UUID?): JIO<UUID> = Jooq.query {
        val existing = with(APP_USER_HAS_ROLE) {
            select(ID).from(this)
                .where(APP_USER.eq(userId), ROLE.eq(roleId), ORGANIZER.isNotDistinctFrom(organizer), EVENT.isNotDistinctFrom(event))
                .fetchOne { it.value1() }
        }
        existing ?: insertInto(APP_USER_HAS_ROLE)
            .set(APP_USER_HAS_ROLE.APP_USER, userId)
            .set(APP_USER_HAS_ROLE.ROLE, roleId)
            .set(APP_USER_HAS_ROLE.ORGANIZER, organizer)
            .set(APP_USER_HAS_ROLE.EVENT, event)
            .returning(APP_USER_HAS_ROLE.ID)
            .fetchOne()!!.id!!
    }

    /**
     * Die Zuweisungen, die der Konto-Dialog (PUT /user/{id}, Feld `roles`) verwaltet: ohne Kontext und
     * beim Ausrichter [organizer]; Zuweisungen an Veranstaltungen und bei anderen Ausrichtern bleiben
     * unberührt.
     */
    fun getDialogManaged(userId: UUID, organizer: UUID?): JIO<List<AppUserHasRoleRecord>> = Jooq.query {
        with(APP_USER_HAS_ROLE) {
            selectFrom(this)
                .where(APP_USER.eq(userId))
                .and(ROLE.notIn(ROLES_MANAGED_ELSEWHERE))
                .and(EVENT.isNull)
                .and(if (organizer == null) ORGANIZER.isNull else ORGANIZER.isNull.or(ORGANIZER.eq(organizer)))
                .fetch()
        }
    }

    fun getByUsersAsJson(userIds: List<UUID>) = APP_USER_HAS_ROLE.selectAsJson { APP_USER.`in`(userIds) }

    fun insertJsonData(data: String) = APP_USER_HAS_ROLE.insertJsonData(data)
}