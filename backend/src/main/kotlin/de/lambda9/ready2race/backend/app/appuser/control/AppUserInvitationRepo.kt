package de.lambda9.ready2race.backend.app.appuser.control

import org.jooq.impl.DSL
import org.jooq.Condition
import de.lambda9.ready2race.backend.afterNow
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserInvitationWithRolesSort
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.generated.tables.AppUserInvitationWithRoles
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserInvitationRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserInvitationWithRolesRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_INVITATION
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_INVITATION_WITH_ROLES
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_INVITATION_HAS_ROLE
import de.lambda9.ready2race.backend.database.insertReturning
import de.lambda9.ready2race.backend.database.metaSearch
import de.lambda9.ready2race.backend.database.page
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID
import kotlin.time.Duration

object AppUserInvitationRepo {

    private fun AppUserInvitationWithRoles.searchFields() = listOf(FIRSTNAME, LASTNAME, EMAIL)


    fun create(record: AppUserInvitationRecord) = APP_USER_INVITATION.insertReturning(record) { ID }

    fun delete(id: UUID) = APP_USER_INVITATION.delete { ID.eq(id) }

    fun deleteExpired() = APP_USER_INVITATION.delete { EXPIRES_AT.le(LocalDateTime.now()) }

    /**
     * Gibt der Einladung einen neuen Token und eine volle Laufzeit. Der zuvor verschickte
     * Link wird dadurch ungueltig. Liefert den aktualisierten Datensatz oder null, wenn es
     * die Einladung nicht (mehr) gibt.
     */
    fun refreshToken(
        id: UUID,
        newToken: String,
        lifeTime: Duration,
    ): JIO<AppUserInvitationRecord?> = APP_USER_INVITATION.update({
        token = newToken
        expiresAt = lifeTime.afterNow()
    }) { ID.eq(id) }

    /** Wie bei Konten (B4a): verborgen sind nur Einladungen, deren Rollen alle bei anderen Ausrichtern liegen. */
    private fun visibleTo(organizer: UUID?): Condition =
        if (organizer == null) DSL.trueCondition() else DSL.condition(
            """{0} not in (select ir.app_user_invitation
                          from app_user_invitation_has_role ir
                                   left join event e on e.id = ir.event
                          where coalesce(ir.organizer, e.organizer) is not null
                          group by ir.app_user_invitation
                          having bool_and(coalesce(ir.organizer, e.organizer) <> {1}))""",
            APP_USER_INVITATION_WITH_ROLES.ID, DSL.value(organizer),
        )

    fun countWithRoles(
        organizer: UUID?,
        search: String?,
    ): JIO<Int> = Jooq.query {
        with(APP_USER_INVITATION_WITH_ROLES) {
            fetchCount(this, search.metaSearch(searchFields()).and(visibleTo(organizer)))
        }
    }

    fun pageWithRoles(
        organizer: UUID?,
        params: PaginationParameters<AppUserInvitationWithRolesSort>,
    ): JIO<List<AppUserInvitationWithRolesRecord>> = Jooq.query {
        with(APP_USER_INVITATION_WITH_ROLES) {
            selectFrom(this)
                .page(params, searchFields()) { visibleTo(organizer) }
                .fetch()
        }
    }

    /**
     * Einladungen mit Rollen in genau diesem Kontext (Team, ADR-0115): an der Veranstaltung [event]
     * bzw. beim Ausrichter [organizer] ohne Veranstaltung. Eine Einladung hat genau einen Kontext
     * (`AppUserService.invite`); eine ohne Kontext gehört keinem Team.
     */
    private fun inContext(id: org.jooq.Field<UUID?>, event: UUID?, organizer: UUID?): Condition =
        DSL.exists(
            DSL.selectOne().from(APP_USER_INVITATION_HAS_ROLE)
                .where(APP_USER_INVITATION_HAS_ROLE.APP_USER_INVITATION.eq(id))
                .and(
                    if (event != null) APP_USER_INVITATION_HAS_ROLE.EVENT.eq(event)
                    else APP_USER_INVITATION_HAS_ROLE.EVENT.isNull
                        .and(APP_USER_INVITATION_HAS_ROLE.ORGANIZER.eq(organizer))
                )
        )

    fun getInContext(event: UUID?, organizer: UUID?): JIO<List<AppUserInvitationWithRolesRecord>> = Jooq.query {
        with(APP_USER_INVITATION_WITH_ROLES) {
            selectFrom(this)
                .where(inContext(ID, event, organizer))
                .orderBy(CREATED_AT.desc())
                .fetch()
        }
    }

    fun existsInContext(invitationId: UUID, event: UUID?, organizer: UUID?): JIO<Boolean> = Jooq.query {
        fetchExists(
            APP_USER_INVITATION,
            APP_USER_INVITATION.ID.eq(invitationId).and(inContext(APP_USER_INVITATION.ID, event, organizer)),
        )
    }

    fun consumeWithRoles(
        token: String,
    ): JIO<AppUserInvitationWithRolesRecord?> = Jooq.query {
        val result = with(APP_USER_INVITATION_WITH_ROLES) {
            selectFrom(this)
                .where(TOKEN.eq(token))
                .and(EXPIRES_AT.gt(LocalDateTime.now()))
                .fetchOne()
        }

        with(APP_USER_INVITATION) {
            deleteFrom(this)
                .where(TOKEN.eq(token))
                .execute()
        }

        result
    }

}